import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ForbiddenError } from '../../lib/errors.js';
import {
  getAnalyticsDateRange,
  getCustomerAnalytics,
  getShopAnalytics,
} from './analytics.service.js';

const mocks = vi.hoisted(() => ({
  shopFindUnique: vi.fn(),
  customerOrderCount: vi.fn(),
  customerOrderAggregate: vi.fn(),
  customerOrderGroupBy: vi.fn(),
  customerOrderFindMany: vi.fn(),
  orderItemGroupBy: vi.fn(),
  orderItemFindMany: vi.fn(),
  categoryFindMany: vi.fn(),
  userFindMany: vi.fn(),
}));

vi.mock('../../lib/db.js', () => ({
  getPrisma: () => ({
    shop: { findUnique: mocks.shopFindUnique },
    customerOrder: {
      count: mocks.customerOrderCount,
      aggregate: mocks.customerOrderAggregate,
      groupBy: mocks.customerOrderGroupBy,
      findMany: mocks.customerOrderFindMany,
    },
    orderItem: {
      groupBy: mocks.orderItemGroupBy,
      findMany: mocks.orderItemFindMany,
    },
    category: { findMany: mocks.categoryFindMany },
    user: { findMany: mocks.userFindMany },
  }),
}));

describe('analytics date ranges', () => {
  it('uses UTC calendar boundaries for the selected period', () => {
    const now = new Date('2026-01-15T12:00:00.000Z');
    expect(getAnalyticsDateRange('LAST_3_MONTHS', now)).toEqual({
      start: new Date('2025-11-01T00:00:00.000Z'),
      end: new Date('2026-02-01T00:00:00.000Z'),
    });
    expect(getAnalyticsDateRange('LAST_MONTH', now)).toEqual({
      start: new Date('2025-12-01T00:00:00.000Z'),
      end: new Date('2026-01-01T00:00:00.000Z'),
    });
  });
});

describe('shop analytics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('ranks completed sales and top customers within the owned shop', async () => {
    mocks.shopFindUnique.mockResolvedValue({ id: 'shop-1', ownerId: 'owner-1' });
    mocks.customerOrderCount.mockResolvedValue(8);
    mocks.customerOrderAggregate.mockResolvedValue({
      _count: { _all: 5 },
      _sum: { total: { toString: () => '190.00' } },
    });
    mocks.orderItemGroupBy.mockResolvedValue([
      {
        categoryIdSnapshot: 'fruit',
        _sum: { quantity: 6, lineTotal: { toString: () => '100.00' } },
      },
      {
        categoryIdSnapshot: 'dairy',
        _sum: { quantity: 4, lineTotal: { toString: () => '85.00' } },
      },
      {
        categoryIdSnapshot: 'deleted-category',
        _sum: { quantity: 1, lineTotal: { toString: () => '5.00' } },
      },
    ]);
    mocks.customerOrderGroupBy.mockResolvedValue([
      {
        customerId: 'frequent',
        _count: { _all: 2 },
        _sum: { total: { toString: () => '40.00' } },
      },
      {
        customerId: 'high-spend',
        _count: { _all: 1 },
        _sum: { total: { toString: () => '100.00' } },
      },
      {
        customerId: 'tie-spend',
        _count: { _all: 2 },
        _sum: { total: { toString: () => '50.00' } },
      },
    ]);
    mocks.orderItemFindMany.mockResolvedValue([
      { quantity: 5, order: { customerId: 'frequent' } },
      { quantity: 2, order: { customerId: 'frequent' } },
      { quantity: 3, order: { customerId: 'high-spend' } },
      { quantity: 2, order: { customerId: 'tie-spend' } },
    ]);
    mocks.categoryFindMany.mockResolvedValue([
      { id: 'fruit', name: 'Fruit' },
      { id: 'dairy', name: 'Dairy' },
    ]);
    mocks.userFindMany.mockResolvedValue([
      { id: 'frequent', name: 'Frequent Customer' },
      { id: 'high-spend', name: 'High Spend Customer' },
      { id: 'tie-spend', name: 'Top Spender' },
    ]);

    const result = await getShopAnalytics('owner-1', 'shop-1', 'ALL_TIME');

    expect(result.summary).toEqual({
      totalOrders: 8,
      completedOrders: 5,
      totalProductsSold: 11,
      totalSalesRevenue: '190.00',
    });
    expect(result.categories).toEqual([
      {
        id: 'fruit',
        name: 'Fruit',
        unitsSold: 6,
        amount: '100.00',
        percentage: 54.5,
      },
      {
        id: 'dairy',
        name: 'Dairy',
        unitsSold: 4,
        amount: '85.00',
        percentage: 36.4,
      },
      {
        id: 'deleted-category',
        name: 'Unavailable category',
        unitsSold: 1,
        amount: '5.00',
        percentage: 9.1,
      },
    ]);
    expect(result.topCustomers.map(({ name }) => name)).toEqual([
      'Top Spender',
      'Frequent Customer',
      'High Spend Customer',
    ]);
    expect(result.topCustomers[0]).toMatchObject({
      completedOrders: 2,
      quantityPurchased: 2,
      totalSpent: '50.00',
    });
    expect(mocks.customerOrderAggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ shopId: 'shop-1', status: 'COMPLETED' }),
      }),
    );
    expect(mocks.customerOrderGroupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        by: ['customerId'],
        where: expect.objectContaining({ shopId: 'shop-1' }),
      }),
    );
  });

  it('does not return analytics for a shop owned by someone else', async () => {
    mocks.shopFindUnique.mockResolvedValue({ id: 'shop-2', ownerId: 'other-owner' });

    await expect(getShopAnalytics('owner-1', 'shop-2', 'ALL_TIME')).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect(mocks.customerOrderCount).not.toHaveBeenCalled();
  });
});

describe('customer analytics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses the customer scope, completed spending, and newest order activity', async () => {
    mocks.customerOrderCount.mockResolvedValue(4);
    mocks.customerOrderAggregate.mockResolvedValue({
      _count: { _all: 2 },
      _sum: { total: { toString: () => '30.00' } },
    });
    mocks.orderItemGroupBy.mockResolvedValue([
      {
        categoryIdSnapshot: 'fruit',
        _sum: { quantity: 3, lineTotal: { toString: () => '20.00' } },
      },
      {
        categoryIdSnapshot: 'dairy',
        _sum: { quantity: 1, lineTotal: { toString: () => '10.00' } },
      },
    ]);
    mocks.customerOrderFindMany
      .mockResolvedValueOnce([
        { total: { toString: () => '20.00' }, completedAt: new Date('2026-04-04T10:00:00.000Z') },
        { total: { toString: () => '10.00' }, completedAt: new Date('2026-05-04T10:00:00.000Z') },
      ])
      .mockResolvedValueOnce([
        {
          id: 'new-order',
          status: 'PENDING',
          total: { toString: () => '50.00' },
          createdAt: new Date('2026-05-06T10:00:00.000Z'),
          completedAt: null,
        },
      ]);
    mocks.categoryFindMany.mockResolvedValue([
      { id: 'fruit', name: 'Fruit' },
      { id: 'dairy', name: 'Dairy' },
    ]);

    const result = await getCustomerAnalytics(
      'customer-1',
      'LAST_3_MONTHS',
      new Date('2026-05-10T12:00:00.000Z'),
    );

    expect(result.summary).toEqual({
      totalOrders: 4,
      totalProductsPurchased: 4,
      totalAmountSpent: '30.00',
      mostPurchasedCategory: { id: 'fruit', name: 'Fruit' },
    });
    expect(result.monthlyActivity).toEqual([
      { month: '2026-03', totalSpent: '0.00', completedOrders: 0 },
      { month: '2026-04', totalSpent: '20.00', completedOrders: 1 },
      { month: '2026-05', totalSpent: '10.00', completedOrders: 1 },
    ]);
    expect(result.recentOrders[0]?.status).toBe('PENDING');
    expect(mocks.customerOrderAggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          customerId: 'customer-1',
          status: 'COMPLETED',
          completedAt: expect.objectContaining({
            gte: new Date('2026-03-01T00:00:00.000Z'),
            lt: new Date('2026-06-01T00:00:00.000Z'),
          }),
        }),
      }),
    );
    expect(mocks.customerOrderCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ customerId: 'customer-1' }),
      }),
    );
    expect(mocks.customerOrderFindMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ customerId: 'customer-1' }),
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 5,
      }),
    );
  });
});
