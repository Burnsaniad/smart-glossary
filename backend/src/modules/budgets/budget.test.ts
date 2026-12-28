import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkMonthlyBudget,
  getMonthlyBudgetOverview,
  setMonthlyBudget,
} from './budget.service.js';

const mocks = vi.hoisted(() => ({
  monthlyBudgetUpsert: vi.fn(),
  monthlyBudgetFindUnique: vi.fn(),
  customerOrderAggregate: vi.fn(),
  customerOrderFindMany: vi.fn(),
}));

vi.mock('../../lib/db.js', () => ({
  getPrisma: () => ({
    monthlyBudget: {
      upsert: mocks.monthlyBudgetUpsert,
      findUnique: mocks.monthlyBudgetFindUnique,
    },
    customerOrder: {
      aggregate: mocks.customerOrderAggregate,
      findMany: mocks.customerOrderFindMany,
    },
  }),
}));

describe('monthly budget', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.customerOrderAggregate.mockResolvedValue({ _sum: { total: null } });
    mocks.customerOrderFindMany.mockResolvedValue([]);
  });

  it('sets or changes a monthly budget', async () => {
    mocks.monthlyBudgetUpsert.mockResolvedValue({
      id: 'budget-1',
      customerId: 'customer-1',
      month: '2026-11',
      amount: '500.00',
    });

    await expect(
      setMonthlyBudget('customer-1', { month: '2026-11', amount: '500.00' }),
    ).resolves.toMatchObject({ month: '2026-11', amount: '500.00' });
  });

  it('counts only completed orders by their completion timestamp', async () => {
    mocks.monthlyBudgetFindUnique.mockResolvedValue({
      id: 'budget-1',
      customerId: 'customer-1',
      month: '2026-11',
      amount: '100.00',
    });
    mocks.customerOrderAggregate.mockResolvedValue({
      _sum: { total: { toString: () => '51.00' } },
    });

    const result = await checkMonthlyBudget('customer-1', {
      month: '2026-11',
      estimatedTotal: '55.00',
    });

    expect(result).toMatchObject({
      spentAmount: '51.00',
      remainingAfterEstimate: '-6.00',
      isOverBudget: true,
      requiresConfirmation: true,
    });
    expect(mocks.customerOrderAggregate).toHaveBeenCalledWith({
      where: {
        customerId: 'customer-1',
        status: 'COMPLETED',
        completedAt: {
          gte: new Date('2026-11-01T00:00:00.000Z'),
          lt: new Date('2026-12-01T00:00:00.000Z'),
        },
      },
      _sum: { total: true },
    });
  });

  it('returns no over-budget confirmation without a configured budget', async () => {
    mocks.monthlyBudgetFindUnique.mockResolvedValue(null);
    const result = await checkMonthlyBudget('customer-1', {
      month: '2026-11',
      estimatedTotal: '55.00',
    });

    expect(result).toMatchObject({
      budgetConfigured: false,
      isOverBudget: false,
      requiresConfirmation: false,
    });
  });

  it('returns a customer-scoped monthly summary and newest-first order history', async () => {
    mocks.monthlyBudgetFindUnique.mockResolvedValue({
      id: 'budget-1',
      customerId: 'customer-1',
      month: '2026-11',
      amount: '100.00',
    });
    mocks.customerOrderAggregate.mockResolvedValue({
      _sum: { total: { toString: () => '35.00' } },
    });
    mocks.customerOrderFindMany.mockResolvedValue([
      {
        id: 'order-new',
        status: 'PENDING',
        total: { toString: () => '20.00' },
        createdAt: new Date('2026-11-28T15:00:00.000Z'),
        completedAt: null,
      },
      {
        id: 'order-completed',
        status: 'COMPLETED',
        total: { toString: () => '35.00' },
        createdAt: new Date('2026-11-20T15:00:00.000Z'),
        completedAt: new Date('2026-11-28T16:00:00.000Z'),
      },
      {
        id: 'order-cancelled',
        status: 'CANCELLED',
        total: { toString: () => '90.00' },
        createdAt: new Date('2026-11-15T15:00:00.000Z'),
        completedAt: null,
      },
    ]);

    const result = await getMonthlyBudgetOverview('customer-1', '2026-11');

    expect(result.summary).toEqual({
      budgetAmount: '100.00',
      totalSpent: '35.00',
      remainingBudget: '65.00',
      overspentAmount: '0.00',
      usagePercentage: 35,
    });
    expect(result.orders.map((order) => order.id)).toEqual([
      'order-new',
      'order-completed',
      'order-cancelled',
    ]);
    expect(result.orders.map((order) => order.countsTowardBudget)).toEqual([false, true, false]);
    expect(mocks.customerOrderFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          customerId: 'customer-1',
        }),
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('clamps remaining budget at zero and reports the overspend', async () => {
    mocks.monthlyBudgetFindUnique.mockResolvedValue({
      id: 'budget-1',
      customerId: 'customer-1',
      month: '2026-11',
      amount: '100.00',
    });
    mocks.customerOrderAggregate.mockResolvedValue({
      _sum: { total: { toString: () => '125.00' } },
    });

    const result = await getMonthlyBudgetOverview('customer-1', '2026-11');

    expect(result.summary).toMatchObject({
      totalSpent: '125.00',
      remainingBudget: '0.00',
      overspentAmount: '25.00',
      usagePercentage: 125,
    });
  });

  it('keeps spend visible without a budget and represents usage as unavailable', async () => {
    mocks.monthlyBudgetFindUnique.mockResolvedValue(null);
    mocks.customerOrderAggregate.mockResolvedValue({
      _sum: { total: { toString: () => '12.50' } },
    });

    const result = await getMonthlyBudgetOverview('customer-1', '2026-11');

    expect(result.summary).toEqual({
      budgetAmount: null,
      totalSpent: '12.50',
      remainingBudget: null,
      overspentAmount: null,
      usagePercentage: null,
    });
  });

  it('handles a zero monthly budget without dividing by zero', async () => {
    mocks.monthlyBudgetFindUnique.mockResolvedValue({
      id: 'budget-1',
      customerId: 'customer-1',
      month: '2026-11',
      amount: '0.00',
    });
    mocks.customerOrderAggregate.mockResolvedValue({
      _sum: { total: { toString: () => '12.50' } },
    });

    const result = await getMonthlyBudgetOverview('customer-1', '2026-11');

    expect(result.summary).toMatchObject({
      budgetAmount: '0.00',
      totalSpent: '12.50',
      remainingBudget: '0.00',
      overspentAmount: '12.50',
      usagePercentage: null,
    });
  });
});
