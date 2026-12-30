import {
  OrderStatus,
  NotificationType,
  PaymentMethod,
  PaymentStatus,
  ShopStatus,
  UserRole,
} from '../../generated/prisma/index.js';
import { getPrisma } from '../../lib/db.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../lib/errors.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { emitNotificationEvent } from '../notifications/notification.service.js';

async function requirePaymentShopAccess(user: AuthenticatedUser, shopId: string) {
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

export async function confirmCashPayment(user: AuthenticatedUser, shopId: string, orderId: string) {
  const shop = await requirePaymentShopAccess(user, shopId);
  if (shop.status !== ShopStatus.APPROVED) {
    throw new ForbiddenError('Only approved shops can confirm payment');
  }

  const prisma = getPrisma();

  const result = await prisma.$transaction(async (tx) => {
    const order = await tx.customerOrder.findFirst({
      where: { id: orderId, shopId },
      select: { id: true, shopId: true, customerId: true, status: true, total: true },
    });
    if (!order) throw new NotFoundError('Order not found in this shop');
    if (order.status !== OrderStatus.READY_FOR_PICKUP) {
      if (order.status === OrderStatus.COMPLETED) {
        throw new ConflictError('Payment has already been confirmed');
      }
      throw new ConflictError('Payment can only be confirmed for a ready-for-pickup order');
    }

    const consumedQr = await tx.qRPickup.findFirst({
      where: {
        orderId,
        isActive: false,
        consumedAt: { not: null },
        revokedAt: null,
      },
      select: { id: true, consumedAt: true },
      orderBy: { consumedAt: 'desc' },
    });
    if (!consumedQr) {
      throw new ConflictError('A consumed QR verification is required before payment confirmation');
    }

    const existingPayment = await tx.payment.findUnique({
      where: { orderId },
      select: { id: true },
    });
    if (existingPayment) {
      throw new ConflictError('Payment has already been confirmed');
    }

    const confirmedAt = new Date();
    const completedUpdate = await tx.customerOrder.updateMany({
      where: {
        id: orderId,
        shopId,
        status: OrderStatus.READY_FOR_PICKUP,
      },
      data: {
        status: OrderStatus.COMPLETED,
        completedAt: confirmedAt,
      },
    });
    if (completedUpdate.count !== 1) {
      throw new ConflictError('The order is no longer eligible for payment confirmation');
    }

    const payment = await tx.payment.create({
      data: {
        orderId,
        confirmedById: user.id,
        amount: order.total,
        method: PaymentMethod.CASH,
        status: PaymentStatus.CONFIRMED,
        confirmedAt,
      },
      include: {
        confirmedBy: { select: { id: true, name: true, role: true } },
      },
    });

    return {
      customerId: order.customerId,
      response: {
        payment,
        order: {
          id: order.id,
          status: OrderStatus.COMPLETED,
          completedAt: confirmedAt,
        },
      },
    };
  });

  void emitNotificationEvent({
    orderId,
    type: NotificationType.PAYMENT_CONFIRMED,
    title: 'Payment confirmed',
    message: 'Your cash payment was confirmed and the order is completed.',
    recipientUserIds: [result.customerId],
    emailRecipientIds: [result.customerId],
  });
  void emitNotificationEvent({
    orderId,
    type: NotificationType.ORDER_COMPLETED,
    title: 'Order completed',
    message: 'Your order pickup is complete.',
    recipientUserIds: [result.customerId],
  });

  return result.response;
}
