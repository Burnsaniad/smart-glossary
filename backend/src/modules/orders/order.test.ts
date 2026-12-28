import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  OrderChangeStatus,
  OrderStatus,
  ShopStatus,
  UserRole,
  UserStatus,
} from '../../generated/prisma/index.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnprocessableEntityError,
} from '../../lib/errors.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import {
  acceptOrder,
  approveChangeRequest,
  cancelOrder,
  declineChangeRequest,
  listShopOrders,
  placeOrder,
  preflightOrder,
  rejectOrder,
  startPreparation,
  updateOrderItems,
} from './order.service.js';

const mocks = vi.hoisted(() => ({
  shopFindFirst: vi.fn(),
  shopFindUnique: vi.fn(),
  staffFindUnique: vi.fn(),
  productFindMany: vi.fn(),
  productUpdateMany: vi.fn(),
  groceryListFindFirst: vi.fn(),
  groceryListItemDeleteMany: vi.fn(),
  orderCreate: vi.fn(),
  orderFindFirst: vi.fn(),
  orderFindUnique: vi.fn(),
  orderUpdate: vi.fn(),
  orderUpdateMany: vi.fn(),
  orderFindMany: vi.fn(),
  orderItemDeleteMany: vi.fn(),
  orderItemCreateMany: vi.fn(),
  orderItemFindMany: vi.fn(),
  changeFindUnique: vi.fn(),
  changeFindFirst: vi.fn(),
  changeCreate: vi.fn(),
  changeUpdate: vi.fn(),
  changeUpdateMany: vi.fn(),
  qrPickupCreate: vi.fn(),
  qrPickupFindFirst: vi.fn(),
  qrPickupFindUnique: vi.fn(),
  qrPickupUpdate: vi.fn(),
  qrPickupUpdateMany: vi.fn(),
  monthlyBudgetFindUnique: vi.fn(),
  customerOrderAggregate: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock('../../lib/db.js', () => ({
  getPrisma: () => {
    const prisma = {
      shop: { findFirst: mocks.shopFindFirst, findUnique: mocks.shopFindUnique },
      shopStaff: { findUnique: mocks.staffFindUnique },
      product: {
        findMany: mocks.productFindMany,
        updateMany: mocks.productUpdateMany,
      },
      groceryList: { findFirst: mocks.groceryListFindFirst },
      groceryListItem: { deleteMany: mocks.groceryListItemDeleteMany },
      customerOrder: {
        aggregate: mocks.customerOrderAggregate,
        create: mocks.orderCreate,
        findFirst: mocks.orderFindFirst,
        findUnique: mocks.orderFindUnique,
        update: mocks.orderUpdate,
        updateMany: mocks.orderUpdateMany,
        findMany: mocks.orderFindMany,
      },
      orderItem: {
        deleteMany: mocks.orderItemDeleteMany,
        createMany: mocks.orderItemCreateMany,
        findMany: mocks.orderItemFindMany,
      },
      orderChangeRequest: {
        findUnique: mocks.changeFindUnique,
        findFirst: mocks.changeFindFirst,
        create: mocks.changeCreate,
        update: mocks.changeUpdate,
        updateMany: mocks.changeUpdateMany,
      },
      qRPickup: {
        create: mocks.qrPickupCreate,
        findFirst: mocks.qrPickupFindFirst,
        findUnique: mocks.qrPickupFindUnique,
        update: mocks.qrPickupUpdate,
        updateMany: mocks.qrPickupUpdateMany,
      },
      monthlyBudget: { findUnique: mocks.monthlyBudgetFindUnique },
      $transaction: mocks.transaction,
    };
    return prisma;
  },
}));

const staffUser = {
  id: 'staff-1',
  name: 'Staff',
  email: 'staff@example.com',
  role: UserRole.SHOP_STAFF,
  status: UserStatus.ACTIVE,
} satisfies AuthenticatedUser;

describe('order lifecycle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.productUpdateMany.mockResolvedValue({ count: 1 });
    mocks.changeUpdateMany.mockResolvedValue({ count: 1 });
    mocks.orderUpdateMany.mockResolvedValue({ count: 1 });
    mocks.transaction.mockImplementation((callback: (tx: unknown) => unknown) => {
      const tx = {
        shop: { findFirst: mocks.shopFindFirst, findUnique: mocks.shopFindUnique },
        shopStaff: { findUnique: mocks.staffFindUnique },
        product: {
          findMany: mocks.productFindMany,
          updateMany: mocks.productUpdateMany,
        },
        groceryList: { findFirst: mocks.groceryListFindFirst },
        groceryListItem: { deleteMany: mocks.groceryListItemDeleteMany },
        customerOrder: {
          aggregate: mocks.customerOrderAggregate,
          create: mocks.orderCreate,
          findFirst: mocks.orderFindFirst,
          findUnique: mocks.orderFindUnique,
          update: mocks.orderUpdate,
          updateMany: mocks.orderUpdateMany,
          findMany: mocks.orderFindMany,
        },
        orderItem: {
          deleteMany: mocks.orderItemDeleteMany,
          createMany: mocks.orderItemCreateMany,
          findMany: mocks.orderItemFindMany,
        },
        orderChangeRequest: {
          findFirst: mocks.changeFindFirst,
          create: mocks.changeCreate,
          update: mocks.changeUpdate,
          updateMany: mocks.changeUpdateMany,
        },
        qRPickup: {
          create: mocks.qrPickupCreate,
          findFirst: mocks.qrPickupFindFirst,
          findUnique: mocks.qrPickupFindUnique,
          update: mocks.qrPickupUpdate,
          updateMany: mocks.qrPickupUpdateMany,
        },
        monthlyBudget: { findUnique: mocks.monthlyBudgetFindUnique },
      };
      return callback(tx);
    });
    mocks.monthlyBudgetFindUnique.mockResolvedValue(null);
    mocks.customerOrderAggregate.mockResolvedValue({ _sum: { total: null } });
  });

  it('returns active orders oldest-first and completed or cancelled history newest-first', async () => {
    mocks.staffFindUnique.mockResolvedValue({ shopId: 'shop-1' });
    mocks.shopFindUnique.mockResolvedValue({
      id: 'shop-1',
      ownerId: 'owner-1',
      status: ShopStatus.APPROVED,
    });
    mocks.orderFindMany
      .mockResolvedValueOnce([
        { id: 'order-1', status: OrderStatus.PENDING, createdAt: new Date('2026-12-28T09:00:00Z') },
        {
          id: 'order-2',
          status: OrderStatus.ACCEPTED,
          createdAt: new Date('2026-12-28T09:05:00Z'),
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'order-4',
          status: OrderStatus.COMPLETED,
          createdAt: new Date('2026-12-28T10:00:00Z'),
        },
        {
          id: 'order-3',
          status: OrderStatus.CANCELLED,
          createdAt: new Date('2026-12-28T09:30:00Z'),
        },
      ]);

    const result = await listShopOrders(staffUser, 'shop-1');

    expect(result.activeOrders.map((order) => order.id)).toEqual(['order-1', 'order-2']);
    expect(result.historyOrders.map((order) => order.id)).toEqual(['order-4', 'order-3']);
    expect(mocks.orderFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          shopId: 'shop-1',
          status: expect.objectContaining({ in: expect.arrayContaining([OrderStatus.PENDING]) }),
        }),
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    );
    expect(mocks.orderFindMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          shopId: 'shop-1',
          status: { in: [OrderStatus.COMPLETED, OrderStatus.CANCELLED] },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('places an order with authoritative prices and snapshots', async () => {
    mocks.shopFindFirst.mockResolvedValue({ id: 'shop-1', status: ShopStatus.APPROVED });
    mocks.productFindMany.mockResolvedValue([
      {
        id: 'product-1',
        categoryId: 'category-1',
        name: 'Apple',
        price: { toString: () => '2.50' },
        stockQuantity: 20,
      },
    ]);
    mocks.orderCreate.mockResolvedValue({
      id: 'order-1',
      status: OrderStatus.PENDING,
      subtotal: '5.00',
      total: '5.00',
    });

    await expect(
      placeOrder('customer-1', {
        shopId: 'shop-1',
        items: [{ productId: 'product-1', quantity: 2 }],
      }),
    ).resolves.toMatchObject({ id: 'order-1', status: OrderStatus.PENDING });

    expect(mocks.orderCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          subtotal: '5.00',
          total: '5.00',
          items: {
            create: [
              expect.objectContaining({
                categoryIdSnapshot: 'category-1',
                productNameSnapshot: 'Apple',
                unitPriceSnapshot: '2.50',
                lineTotal: '5.00',
              }),
            ],
          },
        }),
      }),
    );
    expect(mocks.productUpdateMany).toHaveBeenCalledWith({
      where: {
        id: 'product-1',
        shopId: 'shop-1',
        stockQuantity: { gte: 2 },
      },
      data: { stockQuantity: { decrement: 2 } },
    });
    expect(mocks.transaction).toHaveBeenCalledWith(expect.any(Function), {
      timeout: 15_000,
    });
  });

  it('preflights using backend product prices and current budget spending', async () => {
    mocks.shopFindFirst.mockResolvedValue({ id: 'shop-1', status: ShopStatus.APPROVED });
    mocks.productFindMany.mockResolvedValue([
      {
        id: 'product-1',
        name: 'Apple',
        price: { toString: () => '2.50' },
        stockQuantity: 20,
      },
    ]);
    mocks.monthlyBudgetFindUnique.mockResolvedValue({ amount: { toString: () => '4.00' } });
    mocks.customerOrderAggregate.mockResolvedValue({
      _sum: { total: { toString: () => '1.00' } },
    });

    const result = await preflightOrder('customer-1', {
      shopId: 'shop-1',
      items: [{ productId: 'product-1', quantity: 2 }],
    });

    expect(result.total).toBe('5.00');
    expect(result.budget).toMatchObject({
      estimatedTotal: '5.00',
      spentAmount: '1.00',
      isOverBudget: true,
      requiresConfirmation: true,
    });
  });

  it('requires explicit confirmation when the server-calculated order exceeds budget', async () => {
    mocks.shopFindFirst.mockResolvedValue({ id: 'shop-1', status: ShopStatus.APPROVED });
    mocks.productFindMany.mockResolvedValue([
      {
        id: 'product-1',
        name: 'Apple',
        price: { toString: () => '5.00' },
        stockQuantity: 20,
      },
    ]);
    mocks.monthlyBudgetFindUnique.mockResolvedValue({ amount: { toString: () => '4.00' } });
    mocks.orderCreate.mockResolvedValue({ id: 'order-1', status: OrderStatus.PENDING });

    await expect(
      placeOrder('customer-1', {
        shopId: 'shop-1',
        items: [{ productId: 'product-1', quantity: 1 }],
      }),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(mocks.orderCreate).not.toHaveBeenCalled();

    await expect(
      placeOrder('customer-1', {
        shopId: 'shop-1',
        items: [{ productId: 'product-1', quantity: 1 }],
        confirmOverBudget: true,
      }),
    ).resolves.toMatchObject({ id: 'order-1' });
  });

  it('rejects unavailable or wrong-shop products', async () => {
    mocks.shopFindFirst.mockResolvedValue({ id: 'shop-1', status: ShopStatus.APPROVED });
    mocks.productFindMany.mockResolvedValue([]);

    await expect(
      placeOrder('customer-1', {
        shopId: 'shop-1',
        items: [{ productId: 'product-2', quantity: 1 }],
      }),
    ).rejects.toBeInstanceOf(UnprocessableEntityError);
  });

  it('rejects a quantity above the current stock before creating the order', async () => {
    mocks.shopFindFirst.mockResolvedValue({ id: 'shop-1', status: ShopStatus.APPROVED });
    mocks.productFindMany.mockResolvedValue([
      {
        id: 'product-1',
        name: 'Apple',
        price: { toString: () => '2.50' },
        stockQuantity: 1,
      },
    ]);

    await expect(
      placeOrder('customer-1', {
        shopId: 'shop-1',
        items: [{ productId: 'product-1', quantity: 2 }],
      }),
    ).rejects.toBeInstanceOf(UnprocessableEntityError);
    expect(mocks.orderCreate).not.toHaveBeenCalled();
    expect(mocks.productUpdateMany).not.toHaveBeenCalled();
  });

  it('uses the atomic stock condition to prevent concurrent orders overselling', async () => {
    mocks.shopFindFirst.mockResolvedValue({ id: 'shop-1', status: ShopStatus.APPROVED });
    mocks.productFindMany.mockResolvedValue([
      {
        id: 'product-1',
        name: 'Apple',
        price: { toString: () => '2.50' },
        stockQuantity: 1,
      },
    ]);
    mocks.orderCreate.mockResolvedValue({ id: 'order-1', status: OrderStatus.PENDING });
    mocks.productUpdateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });

    const results = await Promise.allSettled([
      placeOrder('customer-1', {
        shopId: 'shop-1',
        items: [{ productId: 'product-1', quantity: 1 }],
      }),
      placeOrder('customer-2', {
        shopId: 'shop-1',
        items: [{ productId: 'product-1', quantity: 1 }],
      }),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    expect(mocks.orderCreate).toHaveBeenCalledTimes(1);
  });

  it('clears a shop-specific source grocery list only when requested', async () => {
    mocks.shopFindFirst.mockResolvedValue({ id: 'shop-1', status: ShopStatus.APPROVED });
    mocks.groceryListFindFirst.mockResolvedValue({
      id: 'list-1',
      customerId: 'customer-1',
      shopId: 'shop-1',
      items: [{ productId: 'product-1', quantity: 2 }],
    });
    mocks.productFindMany.mockResolvedValue([
      {
        id: 'product-1',
        name: 'Apple',
        price: { toString: () => '2.50' },
        stockQuantity: 20,
      },
    ]);
    mocks.orderCreate.mockResolvedValue({ id: 'order-1', status: OrderStatus.PENDING });

    await placeOrder('customer-1', {
      shopId: 'shop-1',
      sourceGroceryListId: 'list-1',
      sourceListChoice: 'CLEAR',
    });

    expect(mocks.groceryListItemDeleteMany).toHaveBeenCalledWith({
      where: { groceryListId: 'list-1' },
    });
  });

  it('allows customer item updates only before preparation starts', async () => {
    mocks.orderFindFirst.mockResolvedValue({
      id: 'order-1',
      customerId: 'customer-1',
      shopId: 'shop-1',
      status: OrderStatus.PREPARING,
    });

    await expect(
      updateOrderItems('customer-1', 'order-1', {
        items: [{ productId: 'product-1', quantity: 2 }],
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('cancels only pending or accepted orders', async () => {
    mocks.orderFindFirst.mockResolvedValue({
      id: 'order-1',
      status: OrderStatus.PREPARING,
    });

    await expect(cancelOrder('customer-1', 'order-1')).rejects.toBeInstanceOf(ConflictError);
  });

  it('restores reserved quantities when a pending order is cancelled', async () => {
    mocks.orderFindFirst.mockResolvedValue({
      id: 'order-1',
      customerId: 'customer-1',
      shopId: 'shop-1',
      status: OrderStatus.PENDING,
      updatedAt: new Date('2026-12-28T09:00:00Z'),
      items: [{ productId: 'product-1', quantity: 3 }],
    });
    mocks.orderUpdate.mockResolvedValue({ id: 'order-1', status: OrderStatus.CANCELLED });

    await expect(cancelOrder('customer-1', 'order-1')).resolves.toMatchObject({
      status: OrderStatus.CANCELLED,
    });

    expect(mocks.productUpdateMany).toHaveBeenCalledWith({
      where: { id: 'product-1', shopId: 'shop-1' },
      data: { stockQuantity: { increment: 3 } },
    });
  });

  it('reserves only an order-item quantity increase when editing an order', async () => {
    const updatedAt = new Date('2026-12-28T09:00:00Z');
    mocks.orderFindFirst.mockResolvedValue({
      id: 'order-1',
      customerId: 'customer-1',
      shopId: 'shop-1',
      status: OrderStatus.PENDING,
      updatedAt,
      items: [{ productId: 'product-1', quantity: 2 }],
    });
    mocks.productFindMany.mockResolvedValue([
      {
        id: 'product-1',
        name: 'Apple',
        price: { toString: () => '2.50' },
        stockQuantity: 8,
      },
    ]);
    mocks.orderFindUnique.mockResolvedValue({ id: 'order-1', status: OrderStatus.PENDING });

    await updateOrderItems('customer-1', 'order-1', {
      items: [{ productId: 'product-1', quantity: 4 }],
    });

    expect(mocks.productUpdateMany).toHaveBeenCalledWith({
      where: {
        id: 'product-1',
        shopId: 'shop-1',
        stockQuantity: { gte: 2 },
      },
      data: { stockQuantity: { decrement: 2 } },
    });
  });

  it('accepts and starts preparation through explicit transitions', async () => {
    mocks.staffFindUnique.mockResolvedValue({ shopId: 'shop-1' });
    mocks.shopFindUnique.mockResolvedValue({
      id: 'shop-1',
      ownerId: 'owner-1',
      status: ShopStatus.APPROVED,
    });
    mocks.orderFindFirst
      .mockResolvedValueOnce({ id: 'order-1', shopId: 'shop-1', status: OrderStatus.PENDING })
      .mockResolvedValueOnce({ id: 'order-1', shopId: 'shop-1', status: OrderStatus.ACCEPTED });
    mocks.orderUpdate
      .mockResolvedValueOnce({ id: 'order-1', status: OrderStatus.ACCEPTED })
      .mockResolvedValueOnce({ id: 'order-1', status: OrderStatus.PREPARING });
    mocks.orderUpdateMany.mockResolvedValue({ count: 1 });
    mocks.qrPickupCreate.mockResolvedValue({
      id: 'qr-1',
      issuedAt: new Date(),
      expiresAt: new Date(),
    });

    await expect(acceptOrder(staffUser, 'shop-1', 'order-1')).resolves.toMatchObject({
      status: OrderStatus.ACCEPTED,
    });
    expect(mocks.qrPickupCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          orderId: 'order-1',
          isActive: true,
          tokenHash: expect.stringMatching(/^[a-f0-9]{64}$/),
          expiresAt: expect.any(Date),
          issuedAt: expect.any(Date),
        }),
      }),
    );
    await expect(startPreparation(staffUser, 'shop-1', 'order-1')).resolves.toMatchObject({
      status: OrderStatus.PREPARING,
    });
  });

  it('rejects shop actions from a wrong shop', async () => {
    mocks.staffFindUnique.mockResolvedValue({ shopId: 'shop-2' });

    await expect(acceptOrder(staffUser, 'shop-1', 'order-1')).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it('restores reserved quantities when the shop rejects a pending order', async () => {
    mocks.staffFindUnique.mockResolvedValue({ shopId: 'shop-1' });
    mocks.shopFindUnique.mockResolvedValue({
      id: 'shop-1',
      ownerId: 'owner-1',
      status: ShopStatus.APPROVED,
    });
    mocks.orderFindFirst.mockResolvedValue({
      id: 'order-1',
      shopId: 'shop-1',
      status: OrderStatus.PENDING,
      updatedAt: new Date('2026-12-28T09:00:00Z'),
      items: [{ productId: 'product-1', quantity: 2 }],
    });
    mocks.orderUpdate.mockResolvedValue({ id: 'order-1', status: OrderStatus.REJECTED });

    await expect(rejectOrder(staffUser, 'shop-1', 'order-1')).resolves.toMatchObject({
      status: OrderStatus.REJECTED,
    });
    expect(mocks.productUpdateMany).toHaveBeenCalledWith({
      where: { id: 'product-1', shopId: 'shop-1' },
      data: { stockQuantity: { increment: 2 } },
    });
  });

  it('approves removal and recalculates the order total', async () => {
    mocks.changeFindUnique.mockResolvedValue({
      id: 'change-1',
      orderId: 'order-1',
      status: OrderChangeStatus.PENDING,
      order: {
        id: 'order-1',
        customerId: 'customer-1',
        shopId: 'shop-1',
        status: OrderStatus.PREPARING,
      },
      items: [
        {
          id: 'change-item-1',
          action: 'REMOVE',
          orderItemId: 'order-item-1',
        },
      ],
    });
    mocks.orderItemFindMany
      .mockResolvedValueOnce([{ id: 'order-item-1', productId: 'product-1', quantity: 1 }])
      .mockResolvedValueOnce([
        { id: 'order-item-2', unitPriceSnapshot: { toString: () => '3.00' }, quantity: 2 },
      ]);
    mocks.orderItemDeleteMany.mockResolvedValue({ count: 1 });
    mocks.orderUpdate.mockResolvedValue({ id: 'order-1', status: OrderStatus.PREPARING });
    mocks.orderFindUnique.mockResolvedValue({
      id: 'order-1',
      status: OrderStatus.PREPARING,
    });

    await expect(
      approveChangeRequest('customer-1', 'change-1', { responseNote: 'Approved' }),
    ).resolves.toMatchObject({ id: 'order-1', status: OrderStatus.PREPARING });

    expect(mocks.orderItemDeleteMany).toHaveBeenCalled();
    expect(mocks.productUpdateMany).toHaveBeenCalledWith({
      where: { id: 'product-1', shopId: 'shop-1' },
      data: { stockQuantity: { increment: 1 } },
    });
    expect(mocks.orderUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { subtotal: '6.00', total: '6.00' },
      }),
    );
  });

  it('declines a change by cancelling the order, with no automatic timeout', async () => {
    mocks.changeFindUnique.mockResolvedValue({
      id: 'change-1',
      orderId: 'order-1',
      status: OrderChangeStatus.PENDING,
      order: {
        id: 'order-1',
        customerId: 'customer-1',
        shopId: 'shop-1',
        status: OrderStatus.PREPARING,
      },
      items: [],
    });
    mocks.orderFindFirst.mockResolvedValue({
      id: 'order-1',
      shopId: 'shop-1',
      status: OrderStatus.PREPARING,
      items: [{ productId: 'product-1', quantity: 2 }],
    });
    mocks.orderUpdate.mockResolvedValue({
      id: 'order-1',
      status: OrderStatus.CANCELLED,
    });

    await expect(
      declineChangeRequest('customer-1', 'change-1', { responseNote: 'Decline' }),
    ).resolves.toMatchObject({ resolution: 'CANCELLED' });
    expect(mocks.productUpdateMany).toHaveBeenCalledWith({
      where: { id: 'product-1', shopId: 'shop-1' },
      data: { stockQuantity: { increment: 2 } },
    });
  });

  it('does not allow a customer to resolve another customer change', async () => {
    mocks.changeFindUnique.mockResolvedValue({
      id: 'change-1',
      orderId: 'order-1',
      status: OrderChangeStatus.PENDING,
      order: { id: 'order-1', customerId: 'customer-2', status: OrderStatus.PREPARING },
      items: [],
    });

    await expect(approveChangeRequest('customer-1', 'change-1', {})).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it('does not find a change for an unknown request', async () => {
    mocks.changeFindUnique.mockResolvedValue(null);

    await expect(approveChangeRequest('customer-1', 'missing', {})).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});
