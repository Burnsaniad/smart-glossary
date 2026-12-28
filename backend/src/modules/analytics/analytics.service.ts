import { OrderStatus, type Prisma } from '../../generated/prisma/index.js';
import { getPrisma } from '../../lib/db.js';
import { ForbiddenError, NotFoundError } from '../../lib/errors.js';
import type { AnalyticsPeriod } from './analytics.schemas.js';

interface DateRange {
  start: Date | null;
  end: Date | null;
}

interface MoneyRow {
  total: { toString(): string };
  completedAt: Date | null;
}

function monthStart(value: Date): Date {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), 1));
}

function addMonths(value: Date, count: number): Date {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + count, 1));
}

export function getAnalyticsDateRange(period: AnalyticsPeriod, now = new Date()): DateRange {
  const currentMonth = monthStart(now);
  if (period === 'ALL_TIME') return { start: null, end: null };
  if (period === 'THIS_MONTH') {
    return { start: currentMonth, end: addMonths(currentMonth, 1) };
  }
  if (period === 'LAST_MONTH') {
    return { start: addMonths(currentMonth, -1), end: currentMonth };
  }
  return { start: addMonths(currentMonth, -2), end: addMonths(currentMonth, 1) };
}

function inRange(range: DateRange) {
  return {
    ...(range.start ? { gte: range.start } : {}),
    ...(range.end ? { lt: range.end } : {}),
  };
}

function createdAtFilter(range: DateRange): Prisma.DateTimeFilter | undefined {
  if (!range.start && !range.end) return undefined;
  return inRange(range);
}

function completedOrdersWhere(
  scope: Pick<Prisma.CustomerOrderWhereInput, 'customerId' | 'shopId'>,
  range: DateRange,
): Prisma.CustomerOrderWhereInput {
  return {
    ...scope,
    status: OrderStatus.COMPLETED,
    completedAt: { not: null, ...inRange(range) },
  };
}

function decimalToCents(value: string | number): number {
  const text = typeof value === 'string' ? value : value.toFixed(2);
  const [whole = '0', fraction = '0'] = text.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0').slice(0, 2));
}

function centsToDecimal(value: number): string {
  const sign = value < 0 ? '-' : '';
  const absolute = Math.abs(value);
  return `${sign}${String(Math.floor(absolute / 100))}.${String(absolute % 100).padStart(2, '0')}`;
}

function percentage(part: number, total: number): number {
  return total === 0 ? 0 : Math.round((part / total) * 1000) / 10;
}

function monthKey(value: Date): string {
  return `${String(value.getUTCFullYear())}-${String(value.getUTCMonth() + 1).padStart(2, '0')}`;
}

function buildMonthlyActivity(rows: MoneyRow[], range: DateRange, now: Date) {
  const dates = rows.flatMap((row) => (row.completedAt ? [row.completedAt] : []));
  const earliestDate = dates.reduce<Date | null>(
    (earliest, date) => (earliest === null || date < earliest ? date : earliest),
    null,
  );
  const start = range.start ?? (earliestDate ? monthStart(earliestDate) : null);
  const end = range.end ?? addMonths(monthStart(now), 1);
  if (!start) return [];

  const totals = new Map<string, { amountCents: number; orders: number }>();
  for (const row of rows) {
    if (!row.completedAt) continue;
    const key = monthKey(row.completedAt);
    const month = totals.get(key) ?? { amountCents: 0, orders: 0 };
    month.amountCents += decimalToCents(row.total.toString());
    month.orders += 1;
    totals.set(key, month);
  }

  const activity: { month: string; totalSpent: string; completedOrders: number }[] = [];
  for (let month = start; month < end; month = addMonths(month, 1)) {
    const key = monthKey(month);
    const total = totals.get(key) ?? { amountCents: 0, orders: 0 };
    activity.push({
      month: key,
      totalSpent: centsToDecimal(total.amountCents),
      completedOrders: total.orders,
    });
  }
  return activity;
}

async function categoryNames(ids: string[], shopId?: string) {
  if (ids.length === 0) return new Map<string, string>();
  const categories = await getPrisma().category.findMany({
    where: { id: { in: ids }, ...(shopId ? { shopId } : {}) },
    select: { id: true, name: true },
  });
  return new Map(categories.map((category) => [category.id, category.name]));
}

function categoryResults(
  rows: {
    categoryIdSnapshot: string;
    _sum: { quantity: number | null; lineTotal: { toString(): string } | null };
  }[],
  names: Map<string, string>,
) {
  const categories = rows.map((row) => ({
    id: row.categoryIdSnapshot,
    name: names.get(row.categoryIdSnapshot) ?? 'Unavailable category',
    units: row._sum.quantity ?? 0,
    amountCents: row._sum.lineTotal ? decimalToCents(row._sum.lineTotal.toString()) : 0,
  }));
  categories.sort((left, right) => right.units - left.units || left.name.localeCompare(right.name));
  const totalUnits = categories.reduce((total, category) => total + category.units, 0);
  return {
    totalUnits,
    categories: categories.map((category) => ({
      id: category.id,
      name: category.name,
      unitsSold: category.units,
      amount: centsToDecimal(category.amountCents),
      percentage: percentage(category.units, totalUnits),
    })),
  };
}

export async function getShopAnalytics(
  ownerId: string,
  shopId: string,
  period: AnalyticsPeriod,
  now = new Date(),
) {
  const prisma = getPrisma();
  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    select: { id: true, ownerId: true },
  });
  if (!shop) throw new NotFoundError('Shop not found');
  if (shop.ownerId !== ownerId) throw new ForbiddenError('You do not own this shop');

  const range = getAnalyticsDateRange(period, now);
  const createdFilter = createdAtFilter(range);
  const completedWhere = completedOrdersWhere({ shopId }, range);
  const itemWhere: Prisma.OrderItemWhereInput = { order: { is: completedWhere } };
  const [totalOrders, completedSummary, categoryRows, customerRows, itemRows] = await Promise.all([
    prisma.customerOrder.count({
      where: { shopId, ...(createdFilter ? { createdAt: createdFilter } : {}) },
    }),
    prisma.customerOrder.aggregate({
      where: completedWhere,
      _count: { _all: true },
      _sum: { total: true },
    }),
    prisma.orderItem.groupBy({
      by: ['categoryIdSnapshot'],
      where: itemWhere,
      _sum: { quantity: true, lineTotal: true },
    }),
    prisma.customerOrder.groupBy({
      by: ['customerId'],
      where: completedWhere,
      _count: { _all: true },
      _sum: { total: true },
    }),
    prisma.orderItem.findMany({
      where: itemWhere,
      select: { quantity: true, order: { select: { customerId: true } } },
    }),
  ]);
  const categoryIds = categoryRows.map((row) => row.categoryIdSnapshot);
  const customerIds = customerRows.map((row) => row.customerId);
  const [names, customers] = await Promise.all([
    categoryNames(categoryIds, shopId),
    customerIds.length > 0
      ? prisma.user.findMany({
          where: { id: { in: customerIds } },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
  ]);
  const categorySummary = categoryResults(categoryRows, names);
  const quantitiesByCustomer = new Map<string, number>();
  for (const item of itemRows) {
    const customerId = item.order.customerId;
    quantitiesByCustomer.set(
      customerId,
      (quantitiesByCustomer.get(customerId) ?? 0) + item.quantity,
    );
  }
  const customerNames = new Map(customers.map((customer) => [customer.id, customer.name]));
  const topCustomers = customerRows
    .map((row) => ({
      id: row.customerId,
      name: customerNames.get(row.customerId) ?? 'Customer unavailable',
      completedOrders: row._count._all,
      quantityPurchased: quantitiesByCustomer.get(row.customerId) ?? 0,
      totalSpent: centsToDecimal(row._sum.total ? decimalToCents(row._sum.total.toString()) : 0),
      amountCents: row._sum.total ? decimalToCents(row._sum.total.toString()) : 0,
    }))
    .sort(
      (left, right) =>
        right.completedOrders - left.completedOrders ||
        right.amountCents - left.amountCents ||
        left.id.localeCompare(right.id),
    )
    .slice(0, 10)
    .map(({ amountCents: _amountCents, ...customer }) => customer);

  return {
    period,
    summary: {
      totalOrders,
      completedOrders: completedSummary._count._all,
      totalProductsSold: categorySummary.totalUnits,
      totalSalesRevenue: centsToDecimal(
        completedSummary._sum.total ? decimalToCents(completedSummary._sum.total.toString()) : 0,
      ),
    },
    categories: categorySummary.categories,
    topCustomers,
  };
}

export async function getCustomerAnalytics(
  customerId: string,
  period: AnalyticsPeriod,
  now = new Date(),
) {
  const prisma = getPrisma();
  const range = getAnalyticsDateRange(period, now);
  const createdFilter = createdAtFilter(range);
  const completedWhere = completedOrdersWhere({ customerId }, range);
  const itemWhere: Prisma.OrderItemWhereInput = { order: { is: completedWhere } };
  const [totalOrders, completedSummary, categoryRows, monthlyRows, recentOrders] =
    await Promise.all([
      prisma.customerOrder.count({
        where: { customerId, ...(createdFilter ? { createdAt: createdFilter } : {}) },
      }),
      prisma.customerOrder.aggregate({
        where: completedWhere,
        _count: { _all: true },
        _sum: { total: true },
      }),
      prisma.orderItem.groupBy({
        by: ['categoryIdSnapshot'],
        where: itemWhere,
        _sum: { quantity: true, lineTotal: true },
      }),
      prisma.customerOrder.findMany({
        where: completedWhere,
        select: { total: true, completedAt: true },
      }),
      prisma.customerOrder.findMany({
        where: { customerId, ...(createdFilter ? { createdAt: createdFilter } : {}) },
        select: { id: true, status: true, total: true, createdAt: true, completedAt: true },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 5,
      }),
    ]);
  const names = await categoryNames(categoryRows.map((row) => row.categoryIdSnapshot));
  const categorySummary = categoryResults(categoryRows, names);
  const leadingCategory = categorySummary.categories[0];
  const nowRange = getAnalyticsDateRange(period, now);

  return {
    period,
    summary: {
      totalOrders,
      totalProductsPurchased: categorySummary.totalUnits,
      totalAmountSpent: centsToDecimal(
        completedSummary._sum.total ? decimalToCents(completedSummary._sum.total.toString()) : 0,
      ),
      mostPurchasedCategory: leadingCategory
        ? { id: leadingCategory.id, name: leadingCategory.name }
        : null,
    },
    monthlyActivity: buildMonthlyActivity(monthlyRows, nowRange, now),
    categories: categorySummary.categories.map((category) => ({
      ...category,
      quantityPurchased: category.unitsSold,
      totalSpent: category.amount,
    })),
    recentOrders: recentOrders.map((order) => ({
      ...order,
      total: order.total.toString(),
    })),
  };
}
