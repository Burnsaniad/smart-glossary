import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OrderStatus, ShopStatus, UserRole, UserStatus } from '../../generated/prisma/index.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../lib/errors.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import {
  getCustomerQrPickup,
  hashOpaqueToken,
  replaceCustomerQrPickup,
  replaceQrPickup,
  verifyQrPickup,
} from './qr-pickup.service.js';

const mocks = vi.hoisted(() => ({
  shopFindUnique: vi.fn(),
  staffFindUnique: vi.fn(),
  orderFindFirst: vi.fn(),
  qrFindFirst: vi.fn(),
  qrFindUnique: vi.fn(),
  qrCreate: vi.fn(),
  qrUpdate: vi.fn(),
  qrUpdateMany: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock('../../lib/db.js', () => ({
  getPrisma: () => ({
    shop: { findUnique: mocks.shopFindUnique },
    shopStaff: { findUnique: mocks.staffFindUnique },
    customerOrder: { findFirst: mocks.orderFindFirst },
    qRPickup: {
      findFirst: mocks.qrFindFirst,
      findUnique: mocks.qrFindUnique,
      create: mocks.qrCreate,
      update: mocks.qrUpdate,
      updateMany: mocks.qrUpdateMany,
    },
    $transaction: mocks.transaction,
  }),
}));

vi.mock('qrcode', () => ({
  default: { toDataURL: vi.fn().mockResolvedValue('data:image/png;base64,test') },
}));

const owner = {
  id: 'owner-1',
  name: 'Owner',
  email: 'owner@example.com',
  role: UserRole.SHOP_OWNER,
  status: UserStatus.ACTIVE,
} satisfies AuthenticatedUser;

const staff = {
  id: 'staff-1',
  name: 'Staff',
  email: 'staff@example.com',
  role: UserRole.SHOP_STAFF,
  status: UserStatus.ACTIVE,
} satisfies AuthenticatedUser;

describe('QR pickup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.transaction.mockImplementation((callback: (tx: unknown) => unknown) => {
      const tx = {
        customerOrder: { findFirst: mocks.orderFindFirst },
        qRPickup: {
          findFirst: mocks.qrFindFirst,
          findUnique: mocks.qrFindUnique,
          create: mocks.qrCreate,
          update: mocks.qrUpdate,
          updateMany: mocks.qrUpdateMany,
        },
      };
      return callback(tx);
    });
  });

  it('hashes opaque tokens rather than retaining raw tokens', () => {
    expect(hashOpaqueToken('opaque-token')).toMatch(/^[a-f0-9]{64}$/);
  });

  it('replaces an active QR and revokes the previous token', async () => {
    mocks.shopFindUnique.mockResolvedValue({
      id: 'shop-1',
      ownerId: 'owner-1',
      status: ShopStatus.APPROVED,
    });
    mocks.orderFindFirst.mockResolvedValue({
      id: 'order-1',
      status: OrderStatus.READY_FOR_PICKUP,
    });
    mocks.qrFindFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({
      id: 'qr-old',
      issuedAt: new Date(),
    });
    mocks.qrUpdateMany.mockResolvedValue({ count: 1 });
    mocks.qrCreate.mockResolvedValue({
      id: 'qr-new',
      issuedAt: new Date(),
      expiresAt: new Date(Date.now() + 3600000),
    });

    const result = await replaceQrPickup(owner, 'shop-1', 'order-1');

    expect(result.qrPickup.replacedPrevious).toBe(true);
    expect(result.token).toEqual(expect.any(String));
    expect(mocks.qrUpdateMany).toHaveBeenCalledWith(expect.anything());
  });

  it('lets an order owner replace an unexpired QR before verification', async () => {
    mocks.orderFindFirst.mockResolvedValue({
      id: 'order-1',
      status: OrderStatus.READY_FOR_PICKUP,
    });
    mocks.qrFindFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({
      id: 'qr-old',
      issuedAt: new Date(),
    });
    mocks.qrUpdateMany.mockResolvedValue({ count: 1 });
    mocks.qrCreate.mockResolvedValue({
      id: 'qr-new',
      issuedAt: new Date(),
      expiresAt: new Date(Date.now() + 3600000),
    });

    await expect(replaceCustomerQrPickup('customer-1', 'order-1')).resolves.toMatchObject({
      qrPickup: { replacedPrevious: true },
      token: expect.any(String),
      qrCodeDataUrl: 'data:image/png;base64,test',
    });
    expect(mocks.qrUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ isActive: false, revokedAt: expect.any(Date) }),
      }),
    );
  });

  it('does not expose replacement capability after a token has been consumed', async () => {
    mocks.orderFindFirst.mockResolvedValue({
      id: 'order-1',
      status: OrderStatus.READY_FOR_PICKUP,
    });
    mocks.qrFindFirst
      .mockResolvedValueOnce({
        id: 'qr-used',
        isActive: false,
        consumedAt: new Date(),
      })
      .mockResolvedValueOnce({ id: 'qr-used' })
      .mockResolvedValueOnce({ id: 'qr-used' });

    await expect(getCustomerQrPickup('customer-1', 'order-1')).resolves.toMatchObject({
      canReplace: false,
    });
    await expect(replaceCustomerQrPickup('customer-1', 'order-1')).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it('rejects customer QR replacement for another customer or non-ready order', async () => {
    mocks.orderFindFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({
      id: 'order-1',
      status: OrderStatus.PREPARING,
    });
    await expect(replaceCustomerQrPickup('customer-2', 'order-1')).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(replaceCustomerQrPickup('customer-1', 'order-1')).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it('rejects replacement for a wrong shop', async () => {
    mocks.staffFindUnique.mockResolvedValue({ shopId: 'shop-2' });

    await expect(replaceQrPickup(staff, 'shop-1', 'order-1')).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it('verifies a ready order by token and consumes it atomically', async () => {
    mocks.staffFindUnique.mockResolvedValue({ shopId: 'shop-1' });
    mocks.shopFindUnique.mockResolvedValue({
      id: 'shop-1',
      ownerId: 'owner-1',
      status: ShopStatus.APPROVED,
    });
    mocks.qrFindUnique.mockResolvedValue({
      id: 'qr-1',
      orderId: 'order-1',
      isActive: true,
      revokedAt: null,
      consumedAt: null,
      expiresAt: new Date(Date.now() + 60000),
      order: {
        id: 'order-1',
        shopId: 'shop-1',
        status: OrderStatus.READY_FOR_PICKUP,
        total: { toString: () => '150.00' },
      },
    });
    mocks.qrUpdateMany.mockResolvedValue({ count: 1 });

    await expect(verifyQrPickup(staff, 'shop-1', { token: 'opaque-token' })).resolves.toMatchObject(
      {
        verified: true,
        orderId: 'order-1',
        paymentConfirmed: false,
      },
    );
  });

  it('supports manual order-ID fallback', async () => {
    mocks.staffFindUnique.mockResolvedValue({ shopId: 'shop-1' });
    mocks.shopFindUnique.mockResolvedValue({
      id: 'shop-1',
      ownerId: 'owner-1',
      status: ShopStatus.APPROVED,
    });
    mocks.qrFindFirst.mockResolvedValue({
      id: 'qr-1',
      orderId: 'order-1',
      isActive: true,
      revokedAt: null,
      consumedAt: null,
      expiresAt: new Date(Date.now() + 60000),
      order: {
        id: 'order-1',
        shopId: 'shop-1',
        status: OrderStatus.READY_FOR_PICKUP,
        total: { toString: () => '150.00' },
      },
    });
    mocks.qrUpdateMany.mockResolvedValue({ count: 1 });

    await expect(verifyQrPickup(staff, 'shop-1', { orderId: 'order-1' })).resolves.toMatchObject({
      verified: true,
      orderTotal: '150.00',
      paymentConfirmed: false,
    });
  });

  it('rejects manual order-ID fallback when the QR was already consumed', async () => {
    mocks.staffFindUnique.mockResolvedValue({ shopId: 'shop-1' });
    mocks.shopFindUnique.mockResolvedValue({
      id: 'shop-1',
      ownerId: 'owner-1',
      status: ShopStatus.APPROVED,
    });
    mocks.qrFindFirst.mockResolvedValue({
      id: 'qr-1',
      orderId: 'order-1',
      isActive: false,
      revokedAt: null,
      consumedAt: new Date(),
      expiresAt: new Date(Date.now() + 60000),
      order: {
        id: 'order-1',
        shopId: 'shop-1',
        status: OrderStatus.READY_FOR_PICKUP,
        total: { toString: () => '150.00' },
      },
    });

    await expect(verifyQrPickup(staff, 'shop-1', { orderId: 'order-1' })).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it('rejects expired, reused, wrong-shop, and invalid-state QR pickups', async () => {
    mocks.staffFindUnique.mockResolvedValue({ shopId: 'shop-1' });
    mocks.shopFindUnique.mockResolvedValue({
      id: 'shop-1',
      ownerId: 'owner-1',
      status: ShopStatus.APPROVED,
    });

    mocks.qrFindUnique.mockResolvedValue({
      id: 'qr-expired',
      orderId: 'order-1',
      isActive: true,
      revokedAt: null,
      consumedAt: null,
      expiresAt: new Date(Date.now() - 1),
      order: { id: 'order-1', shopId: 'shop-1', status: OrderStatus.READY_FOR_PICKUP },
    });
    await expect(verifyQrPickup(staff, 'shop-1', { token: 'expired' })).rejects.toBeInstanceOf(
      ConflictError,
    );

    mocks.qrFindUnique.mockResolvedValue({
      id: 'qr-used',
      orderId: 'order-1',
      isActive: false,
      revokedAt: null,
      consumedAt: new Date(),
      expiresAt: new Date(Date.now() + 60000),
      order: { id: 'order-1', shopId: 'shop-1', status: OrderStatus.READY_FOR_PICKUP },
    });
    await expect(verifyQrPickup(staff, 'shop-1', { token: 'used' })).rejects.toBeInstanceOf(
      ConflictError,
    );

    mocks.qrFindUnique.mockResolvedValue({
      id: 'qr-other',
      orderId: 'order-2',
      isActive: true,
      revokedAt: null,
      consumedAt: null,
      expiresAt: new Date(Date.now() + 60000),
      order: { id: 'order-2', shopId: 'shop-2', status: OrderStatus.READY_FOR_PICKUP },
    });
    await expect(verifyQrPickup(staff, 'shop-1', { token: 'other' })).rejects.toBeInstanceOf(
      ForbiddenError,
    );

    mocks.qrFindUnique.mockResolvedValue({
      id: 'qr-state',
      orderId: 'order-3',
      isActive: true,
      revokedAt: null,
      consumedAt: null,
      expiresAt: new Date(Date.now() + 60000),
      order: { id: 'order-3', shopId: 'shop-1', status: OrderStatus.PREPARING },
    });
    await expect(verifyQrPickup(staff, 'shop-1', { token: 'state' })).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it('returns not found for an unknown manual order ID', async () => {
    mocks.staffFindUnique.mockResolvedValue({ shopId: 'shop-1' });
    mocks.shopFindUnique.mockResolvedValue({
      id: 'shop-1',
      ownerId: 'owner-1',
      status: ShopStatus.APPROVED,
    });
    mocks.qrFindFirst.mockResolvedValue(null);

    await expect(
      verifyQrPickup(staff, 'shop-1', { orderId: 'missing-order' }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('rejects concurrent second consumption when updateMany affects zero rows', async () => {
    mocks.staffFindUnique.mockResolvedValue({ shopId: 'shop-1' });
    mocks.shopFindUnique.mockResolvedValue({
      id: 'shop-1',
      ownerId: 'owner-1',
      status: ShopStatus.APPROVED,
    });
    mocks.qrFindUnique.mockResolvedValue({
      id: 'qr-1',
      orderId: 'order-1',
      isActive: true,
      revokedAt: null,
      consumedAt: null,
      expiresAt: new Date(Date.now() + 60000),
      order: { id: 'order-1', shopId: 'shop-1', status: OrderStatus.READY_FOR_PICKUP },
    });
    mocks.qrUpdateMany.mockResolvedValue({ count: 0 });

    await expect(verifyQrPickup(staff, 'shop-1', { token: 'concurrent' })).rejects.toBeInstanceOf(
      ConflictError,
    );
  });
});
