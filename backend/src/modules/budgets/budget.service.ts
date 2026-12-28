import { OrderStatus } from '../../generated/prisma/index.js';
import type { Prisma } from '../../generated/prisma/index.js';
import { getPrisma } from '../../lib/db.js';
import type { CheckMonthlyBudgetInput, SetMonthlyBudgetInput } from './budget.schemas.js';

type BudgetClient = Pick<Prisma.TransactionClient, 'monthlyBudget' | 'customerOrder'>;

function decimalToCents(value: string | number): number {
  const text = typeof value === 'string' ? value : value.toFixed(2);
  const [whole = '0', fraction = '0'] = text.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0').slice(0, 2));
}

function centsToDecimal(value: number): string {
  const sign = value < 0 ? '-' : '';
  const absolute = Math.abs(value);
  const fraction = String(absolute % 100).padStart(2, '0');
  return `${sign}${String(Math.floor(absolute / 100))}.${fraction}`;
}

export function currentMonth(): string {
  const now = new Date();
  return `${String(now.getUTCFullYear())}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

export async function setMonthlyBudget(customerId: string, input: SetMonthlyBudgetInput) {
  return getPrisma().monthlyBudget.upsert({
    where: {
      customerId_month: { customerId, month: input.month },
    },
    create: { customerId, month: input.month, amount: input.amount },
    update: { amount: input.amount },
  });
}

function getMonthRange(month: string) {
  if (!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month)) return null;
  const start = new Date(`${month}-01T00:00:00.000Z`);
  if (Number.isNaN(start.getTime())) return null;
  const next = new Date(start);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return { start, next };
}

async function getCompletedSpendingCents(
  prisma: BudgetClient,
  customerId: string,
  month: string,
): Promise<number> {
  const range = getMonthRange(month);
  if (!range) return 0;
  const total = await prisma.customerOrder.aggregate({
    where: {
      customerId,
      status: OrderStatus.COMPLETED,
      completedAt: { gte: range.start, lt: range.next },
    },
    _sum: { total: true },
  });
  return total._sum.total ? decimalToCents(total._sum.total.toString()) : 0;
}

export async function getMonthlyBudgetOverview(customerId: string, month: string) {
  const prisma = getPrisma();
  const range = getMonthRange(month);
  const [budget, spentCents, orders] = await Promise.all([
    prisma.monthlyBudget.findUnique({
      where: { customerId_month: { customerId, month } },
    }),
    getCompletedSpendingCents(prisma, customerId, month),
    range
      ? prisma.customerOrder.findMany({
          where: {
            customerId,
            OR: [
              { createdAt: { gte: range.start, lt: range.next } },
              { completedAt: { gte: range.start, lt: range.next } },
            ],
          },
          select: {
            id: true,
            status: true,
            total: true,
            createdAt: true,
            completedAt: true,
          },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        })
      : Promise.resolve([]),
  ]);
  const budgetCents = budget ? decimalToCents(budget.amount.toString()) : null;

  return {
    month,
    budget,
    summary: {
      budgetAmount: budgetCents === null ? null : centsToDecimal(budgetCents),
      totalSpent: centsToDecimal(spentCents),
      remainingBudget:
        budgetCents === null ? null : centsToDecimal(Math.max(0, budgetCents - spentCents)),
      overspentAmount:
        budgetCents === null ? null : centsToDecimal(Math.max(0, spentCents - budgetCents)),
      usagePercentage:
        budgetCents === null || budgetCents === 0
          ? null
          : Math.round((spentCents / budgetCents) * 100),
    },
    orders: orders.map((order) => ({
      ...order,
      total: order.total.toString(),
      countsTowardBudget:
        order.status === OrderStatus.COMPLETED &&
        order.completedAt !== null &&
        range !== null &&
        order.completedAt >= range.start &&
        order.completedAt < range.next,
    })),
  };
}

export async function checkMonthlyBudgetWithClient(
  prisma: BudgetClient,
  customerId: string,
  input: CheckMonthlyBudgetInput,
) {
  const budget = await prisma.monthlyBudget.findUnique({
    where: {
      customerId_month: { customerId, month: input.month },
    },
  });
  const spentCents = await getCompletedSpendingCents(prisma, customerId, input.month);
  const estimatedCents = decimalToCents(input.estimatedTotal);
  const budgetCents = budget ? decimalToCents(budget.amount.toString()) : 0;
  const remainingBeforeEstimateCents = budgetCents - spentCents;
  const remainingAfterEstimateCents = remainingBeforeEstimateCents - estimatedCents;

  return {
    month: input.month,
    budgetConfigured: budget !== null,
    budgetAmount: budget ? centsToDecimal(budgetCents) : null,
    spentAmount: centsToDecimal(spentCents),
    estimatedTotal: centsToDecimal(estimatedCents),
    remainingBeforeEstimate: centsToDecimal(remainingBeforeEstimateCents),
    remainingAfterEstimate: centsToDecimal(remainingAfterEstimateCents),
    isOverBudget: budget !== null && remainingAfterEstimateCents < 0,
    requiresConfirmation: budget !== null && remainingAfterEstimateCents < 0,
  };
}

export async function checkMonthlyBudget(customerId: string, input: CheckMonthlyBudgetInput) {
  return checkMonthlyBudgetWithClient(getPrisma(), customerId, input);
}
