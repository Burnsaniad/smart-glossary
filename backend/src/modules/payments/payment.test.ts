import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ShopStatus,
  UserRole,
  UserStatus,
} from '../../generated/prisma/index.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../lib/errors.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { confirmCashPayment } from './payment.service.js';

const mocks = vi.hoisted(() => ({
  shopFindUnique: vi.fn(),
  staffFindUnique: vi.fn(),
  orderFindFirst: vi.fn(),
  orderUpdateMany: vi.fn(),
  qrFindFirst: vi.fn(),
  paymentFindUnique: vi.fn(),
  paymentCreate: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock('../../lib/db.js', () => ({
  getPrisma: () => ({
    shop: { findUnique: mocks.shopFindUnique },
    shopStaff: { findUnique: mocks.staffFindUnique },
    customerOrder: {
      findFirst: mocks.orderFindFirst,
      updateMany: mocks.orderUpdateMany,
    },
    qRPickup: { findFirst: mocks.qrFindFirst },
    payment: {
      findUnique: mocks.paymentFindUnique,
      create: mocks.paymentCreate,
    },
    $transaction: mocks.transaction,
  }),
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

describe('cash payment and completion', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.transaction.mockImplementation((callback: (tx: unknown) => unknown) => {
      const tx = {
        customerOrder: {
          findFirst: mocks.orderFindFirst,
          updateMany: mocks.orderUpdateMany,
        },
        qRPickup: { findFirst: mocks.qrFindFirst },
        payment: {
          findUnique: mocks.paymentFindUnique,
          create: mocks.paymentCreate,
        },
      };
      return callback(tx);
    });
  });

  it('confirms cash and completes a ready order after QR consumption', async () => {
    mocks.shopFindUnique.mockResolvedValue({
      id: 'shop-1',
      ownerId: 'owner-1',
      status: ShopStatus.APPROVED,
    });
    mocks.orderFindFirst.mockResolvedValue({
      id: 'order-1',
      shopId: 'shop-1',
      status: OrderStatus.READY_FOR_PICKUP,
      total: { toString: () => '25.50' },
    });
    mocks.qrFindFirst.mockResolvedValue({
      id: 'qr-1',
      consumedAt: new Date(),
    });
    mocks.paymentFindUnique.mockResolvedValue(null);
    mocks.orderUpdateMany.mockResolvedValue({ count: 1 });
    mocks.paymentCreate.mockResolvedValue({
      id: 'payment-1',
      orderId: 'order-1',
      amount: '25.50',
      method: PaymentMethod.CASH,
      status: PaymentStatus.CONFIRMED,
    });

    const result = await confirmCashPayment(owner, 'shop-1', 'order-1');

    expect(result).toMatchObject({
      payment: {
        id: 'payment-1',
        amount: '25.50',
        method: PaymentMethod.CASH,
        status: PaymentStatus.CONFIRMED,
      },
      order: { id: 'order-1', status: OrderStatus.COMPLETED },
    });
    expect(mocks.paymentCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          orderId: 'order-1',
          confirmedById: 'owner-1',
          amount: expect.anything(),
          method: PaymentMethod.CASH,
          status: PaymentStatus.CONFIRMED,
        }),
      }),
    );
  });

  it('rejects payment without successful QR consumption', async () => {
    mocks.shopFindUnique.mockResolvedValue({
      id: 'shop-1',
      ownerId: 'owner-1',
      status: ShopStatus.APPROVED,
    });
    mocks.orderFindFirst.mockResolvedValue({
      id: 'order-1',
      shopId: 'shop-1',
      status: OrderStatus.READY_FOR_PICKUP,
      total: { toString: () => '25.50' },
    });
    mocks.qrFindFirst.mockResolvedValue(null);

    await expect(confirmCashPayment(owner, 'shop-1', 'order-1')).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it('rejects wrong-shop staff and wrong roles', async () => {
    mocks.staffFindUnique.mockResolvedValue({ shopId: 'shop-2' });

    await expect(confirmCashPayment(staff, 'shop-1', 'order-1')).rejects.toBeInstanceOf(
      ForbiddenError,
    );

    const customer = {
      ...owner,
      id: 'customer-1',
      role: UserRole.CUSTOMER,
    } satisfies AuthenticatedUser;
    await expect(confirmCashPayment(customer, 'shop-1', 'order-1')).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it('rejects invalid order states and duplicate payments', async () => {
    mocks.shopFindUnique.mockResolvedValue({
      id: 'shop-1',
      ownerId: 'owner-1',
      status: ShopStatus.APPROVED,
    });

    mocks.orderFindFirst.mockResolvedValue({
      id: 'order-1',
      shopId: 'shop-1',
      status: OrderStatus.PREPARING,
      total: { toString: () => '25.50' },
    });
    await expect(confirmCashPayment(owner, 'shop-1', 'order-1')).rejects.toBeInstanceOf(
      ConflictError,
    );

    mocks.orderFindFirst.mockResolvedValue({
      id: 'order-1',
      shopId: 'shop-1',
      status: OrderStatus.COMPLETED,
      total: { toString: () => '25.50' },
    });
    await expect(confirmCashPayment(owner, 'shop-1', 'order-1')).rejects.toBeInstanceOf(
      ConflictError,
    );

    mocks.orderFindFirst.mockResolvedValue({
      id: 'order-1',
      shopId: 'shop-1',
      status: OrderStatus.READY_FOR_PICKUP,
      total: { toString: () => '25.50' },
    });
    mocks.qrFindFirst.mockResolvedValue({ id: 'qr-1', consumedAt: new Date() });
    mocks.paymentFindUnique.mockResolvedValue({ id: 'payment-existing' });
    await expect(confirmCashPayment(owner, 'shop-1', 'order-1')).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it('rejects a concurrent completion when the conditional update affects zero rows', async () => {
    mocks.shopFindUnique.mockResolvedValue({
      id: 'shop-1',
      ownerId: 'owner-1',
      status: ShopStatus.APPROVED,
    });
    mocks.orderFindFirst.mockResolvedValue({
      id: 'order-1',
      shopId: 'shop-1',
      status: OrderStatus.READY_FOR_PICKUP,
      total: { toString: () => '25.50' },
    });
    mocks.qrFindFirst.mockResolvedValue({ id: 'qr-1', consumedAt: new Date() });
    mocks.paymentFindUnique.mockResolvedValue(null);
    mocks.orderUpdateMany.mockResolvedValue({ count: 0 });

    await expect(confirmCashPayment(owner, 'shop-1', 'order-1')).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it('rolls back the completion if the payment write fails', async () => {
    mocks.shopFindUnique.mockResolvedValue({
      id: 'shop-1',
      ownerId: 'owner-1',
      status: ShopStatus.APPROVED,
    });
    mocks.orderFindFirst.mockResolvedValue({
      id: 'order-1',
      shopId: 'shop-1',
      status: OrderStatus.READY_FOR_PICKUP,
      total: { toString: () => '25.50' },
    });
    mocks.qrFindFirst.mockResolvedValue({ id: 'qr-1', consumedAt: new Date() });
    mocks.paymentFindUnique.mockResolvedValue(null);
    mocks.orderUpdateMany.mockResolvedValue({ count: 1 });
    mocks.paymentCreate.mockRejectedValue(new Error('payment write failed'));

    await expect(confirmCashPayment(owner, 'shop-1', 'order-1')).rejects.toThrow(
      'payment write failed',
    );
  });

  it('returns not found for an order outside the shop', async () => {
    mocks.shopFindUnique.mockResolvedValue({
      id: 'shop-1',
      ownerId: 'owner-1',
      status: ShopStatus.APPROVED,
    });
    mocks.orderFindFirst.mockResolvedValue(null);

    await expect(confirmCashPayment(owner, 'shop-1', 'missing-order')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});
