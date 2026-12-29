import { createHash, randomBytes } from 'node:crypto';
import QRCode from 'qrcode';
import { OrderStatus, ShopStatus, UserRole } from '../../generated/prisma/index.js';
import type { Prisma } from '../../generated/prisma/index.js';
import { getPrisma } from '../../lib/db.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../lib/errors.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import type { VerifyPickupInput } from './qr-pickup.schemas.js';

export const QR_PICKUP_VALIDITY_MS = 60 * 60 * 1000;

function createOpaqueToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashOpaqueToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export interface IssuedQrPickup {
  token: string;
  qrCodeDataUrl: string;
  issuedAt: Date;
  expiresAt: Date;
  id: string;
}

export async function issueQrPickup(
  tx: Prisma.TransactionClient,
  orderId: string,
  now = new Date(),
): Promise<IssuedQrPickup> {
  const token = createOpaqueToken();
  const issuedAt = now;
  const expiresAt = new Date(issuedAt.getTime() + QR_PICKUP_VALIDITY_MS);
  const qrPickup = await tx.qRPickup.create({
    data: {
      orderId,
      tokenHash: hashOpaqueToken(token),
      issuedAt,
      expiresAt,
      isActive: true,
    },
  });

  return {
    id: qrPickup.id,
    token,
    qrCodeDataUrl: await QRCode.toDataURL(token),
    issuedAt,
    expiresAt,
  };
}

async function requireQrShopAccess(user: AuthenticatedUser, shopId: string) {
  const prisma = getPrisma();

  if (user.role === UserRole.SHOP_OWNER) {
    const shop = await prisma.shop.findUnique({
      where: { id: shopId },
      select: { id: true, ownerId: true, status: true },
    });
    if (!shop) throw new NotFoundError('Shop not found');
    if (shop.ownerId !== user.id) {
      throw new ForbiddenError('You do not own this shop');
    }
    return shop;
  }

  if (user.role === UserRole.SHOP_STAFF) {
    const membership = await prisma.shopStaff.findUnique({
      where: { userId: user.id },
      select: { shopId: true },
    });
    if (membership?.shopId !== shopId) {
      throw new ForbiddenError('You do not have staff access to this shop');
    }
    const shop = await prisma.shop.findUnique({
      where: { id: shopId },
      select: { id: true, ownerId: true, status: true },
    });
    if (!shop) throw new NotFoundError('Shop not found');
    return shop;
  }

  throw new ForbiddenError('Shop role required');
}

function assertApprovedShop(shop: { status: ShopStatus }) {
  if (shop.status !== ShopStatus.APPROVED) {
    throw new ForbiddenError('Only approved shops can manage pickup');
  }
}

export async function getCustomerQrPickup(customerId: string, orderId: string) {
  const prisma = getPrisma();
  const order = await prisma.customerOrder.findFirst({
    where: { id: orderId, customerId },
    select: { id: true, status: true },
  });
  if (!order) throw new NotFoundError('Order not found');

  const qrPickup = await prisma.qRPickup.findFirst({
    where: { orderId },
    select: {
      id: true,
      issuedAt: true,
      expiresAt: true,
      consumedAt: true,
      revokedAt: true,
      isActive: true,
    },
    orderBy: { issuedAt: 'desc' },
  });
  const consumedQr = await prisma.qRPickup.findFirst({
    where: { orderId, consumedAt: { not: null } },
    select: { id: true },
  });
  return {
    qrPickup,
    canReplace: order.status === OrderStatus.READY_FOR_PICKUP && consumedQr === null,
  };
}

export async function replaceCustomerQrPickup(customerId: string, orderId: string) {
  const prisma = getPrisma();
  return prisma.$transaction(async (tx) => {
    const order = await tx.customerOrder.findFirst({
      where: { id: orderId, customerId },
      select: { id: true, status: true },
    });
    if (!order) throw new NotFoundError('Order not found');
    if (order.status !== OrderStatus.READY_FOR_PICKUP) {
      throw new ConflictError('QR pickup can only be replaced for ready orders');
    }

    const consumedQr = await tx.qRPickup.findFirst({
      where: { orderId, consumedAt: { not: null } },
      select: { id: true },
    });
    if (consumedQr) {
      throw new ConflictError('QR pickup cannot be replaced after verification');
    }

    const activeQr = await tx.qRPickup.findFirst({
      where: { orderId, isActive: true, consumedAt: null, revokedAt: null },
      orderBy: { issuedAt: 'desc' },
    });
    if (activeQr) {
      const revoked = await tx.qRPickup.updateMany({
        where: {
          id: activeQr.id,
          isActive: true,
          consumedAt: null,
          revokedAt: null,
        },
        data: { isActive: false, revokedAt: new Date() },
      });
      if (revoked.count !== 1) {
        throw new ConflictError('QR pickup is no longer replaceable');
      }
    }

    const issued = await issueQrPickup(tx, orderId);
    return {
      qrPickup: {
        id: issued.id,
        issuedAt: issued.issuedAt,
        expiresAt: issued.expiresAt,
        replacedPrevious: activeQr !== null,
      },
      token: issued.token,
      qrCodeDataUrl: issued.qrCodeDataUrl,
    };
  });
}

export async function replaceQrPickup(user: AuthenticatedUser, shopId: string, orderId: string) {
  const shop = await requireQrShopAccess(user, shopId);
  assertApprovedShop(shop);
  const prisma = getPrisma();

  return prisma.$transaction(async (tx) => {
    const order = await tx.customerOrder.findFirst({
      where: { id: orderId, shopId },
      select: { id: true, status: true },
    });
    if (!order) throw new NotFoundError('Order not found in this shop');
    if (order.status !== OrderStatus.READY_FOR_PICKUP) {
      throw new ConflictError('QR pickup can only be replaced for ready orders');
    }

    const consumedQr = await tx.qRPickup.findFirst({
      where: { orderId, consumedAt: { not: null } },
      select: { id: true },
    });
    if (consumedQr) throw new ConflictError('QR pickup cannot be replaced after verification');

    const activeQr = await tx.qRPickup.findFirst({
      where: { orderId, isActive: true, consumedAt: null, revokedAt: null },
      orderBy: { issuedAt: 'desc' },
    });
    if (!activeQr) throw new ConflictError('There is no active QR pickup to replace');

    const now = new Date();
    const revoked = await tx.qRPickup.updateMany({
      where: {
        id: activeQr.id,
        isActive: true,
        consumedAt: null,
        revokedAt: null,
      },
      data: { isActive: false, revokedAt: now },
    });
    if (revoked.count !== 1) throw new ConflictError('QR pickup is no longer replaceable');
    const issued = await issueQrPickup(tx, orderId, now);

    return {
      qrPickup: {
        id: issued.id,
        issuedAt: issued.issuedAt,
        expiresAt: issued.expiresAt,
        replacedPrevious: true,
      },
      token: issued.token,
      qrCodeDataUrl: issued.qrCodeDataUrl,
    };
  });
}

export async function verifyQrPickup(
  user: AuthenticatedUser,
  shopId: string,
  input: VerifyPickupInput,
) {
  const shop = await requireQrShopAccess(user, shopId);
  assertApprovedShop(shop);
  const prisma = getPrisma();

  return prisma.$transaction(async (tx) => {
    const now = new Date();
    let qrPickup = null;

    if (input.token !== undefined) {
      qrPickup = await tx.qRPickup.findUnique({
        where: { tokenHash: hashOpaqueToken(input.token) },
        include: { order: true },
      });
    } else if (input.orderId !== undefined) {
      qrPickup = await tx.qRPickup.findFirst({
        where: { orderId: input.orderId },
        include: { order: true },
        orderBy: [{ isActive: 'desc' }, { issuedAt: 'desc' }],
      });
    }

    if (!qrPickup) throw new NotFoundError('QR pickup not found');
    if (qrPickup.order.shopId !== shopId) {
      throw new ForbiddenError('This QR pickup belongs to another shop');
    }
    if (qrPickup.order.status !== OrderStatus.READY_FOR_PICKUP) {
      throw new ConflictError('Order is not ready for pickup');
    }
    if (!qrPickup.isActive) throw new ConflictError('QR pickup has been revoked or consumed');
    if (qrPickup.revokedAt !== null) throw new ConflictError('QR pickup has been revoked');
    if (qrPickup.consumedAt !== null) throw new ConflictError('QR pickup has already been used');
    if (qrPickup.expiresAt <= now) throw new ConflictError('QR pickup has expired');

    const consumed = await tx.qRPickup.updateMany({
      where: {
        id: qrPickup.id,
        isActive: true,
        revokedAt: null,
        consumedAt: null,
        expiresAt: { gt: now },
        orderId: qrPickup.orderId,
      },
      data: {
        isActive: false,
        consumedAt: now,
        consumedById: user.id,
      },
    });
    if (consumed.count !== 1) {
      throw new ConflictError('QR pickup has already been used or is no longer valid');
    }

    return {
      verified: true,
      orderId: qrPickup.orderId,
      orderTotal: qrPickup.order.total.toString(),
      verifiedAt: now,
      paymentConfirmed: false,
    };
  });
}
