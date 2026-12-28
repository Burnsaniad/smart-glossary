"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/status";
import { OrderStatusBadge } from "@/components/ui/order-status-badge";
import { useShopContext } from "@/hooks/use-shop-context";
import { apiRequest } from "@/lib/api";
import type {
  AnalyticsPeriod,
  CustomerAnalytics,
  ShopAnalytics,
} from "@/lib/types";

const periodOptions: { value: AnalyticsPeriod; label: string }[] = [
  { value: "THIS_MONTH", label: "This Month" },
  { value: "LAST_MONTH", label: "Last Month" },
  { value: "LAST_3_MONTHS", label: "Last 3 Months" },
  { value: "ALL_TIME", label: "All Time" },
];

function formatCurrency(value: string) {
  return `৳${Number(value).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatMonth(value: string) {
  return new Date(`${value}-01T00:00:00.000Z`).toLocaleDateString("en-BD", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatMonthName(value: string) {
  return new Date(`${value}-01T00:00:00.000Z`).toLocaleDateString("en-BD", {
    month: "short",
    timeZone: "UTC",
  });
}

function formatAxisCurrency(value: number) {
  if (value >= 1_000_000) {
    return `৳${Number((value / 1_000_000).toFixed(1))}m`;
  }
  if (value >= 1_000) {
    return `৳${Number((value / 1_000).toFixed(1))}k`;
  }
  return `৳${Math.round(value)}`;
}

function getChartMaximum(values: number[]) {
  const maximum = values.reduce((current, value) => Math.max(current, value), 0);
  if (maximum === 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(maximum));
  const scaled = maximum / magnitude;
  const rounded = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10;
  return rounded * magnitude;
}

function MonthlySpendingChart({
  monthlyActivity,
}: {
  monthlyActivity: CustomerAnalytics["monthlyActivity"];
}) {
  const [activeMonth, setActiveMonth] = useState<string | null>(null);
  const hasPurchases = monthlyActivity.some(
    (month) => Number(month.totalSpent) > 0 || month.completedOrders > 0,
  );
  const selectedMonth = monthlyActivity.find(
    (month) => month.month === activeMonth,
  );

  if (!hasPurchases) {
    return (
      <p className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/50 px-4 py-8 text-center text-sm text-slate-600">
        No completed purchases in this period yet.
      </p>
    );
  }

  const chartHeight = 300;
  const margin = { top: 16, right: 16, bottom: 66, left: 76 };
  const chartWidth = Math.max(
    420,
    margin.left + margin.right + monthlyActivity.length * 52,
  );
  const plotWidth = chartWidth - margin.left - margin.right;
  const plotHeight = chartHeight - margin.top - margin.bottom;
  const plotBottom = margin.top + plotHeight;
  const bandWidth = plotWidth / monthlyActivity.length;
  const barWidth = Math.min(34, bandWidth * 0.58);
  const chartMaximum = getChartMaximum(
    monthlyActivity.map((month) => Number(month.totalSpent)),
  );
  const latestMonth = monthlyActivity[monthlyActivity.length - 1]?.month;
  const ticks = Array.from({ length: 5 }, (_, index) => {
    const value = (chartMaximum * index) / 4;
    return {
      value,
      y: margin.top + plotHeight - (plotHeight * index) / 4,
    };
  });

  return (
    <>
      <div className="mb-3 min-h-14">
        {selectedMonth ? (
          <div
            id="monthly-spending-tooltip"
            role="status"
            aria-live="polite"
            className="inline-flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-emerald-100 bg-white px-3 py-2 text-sm shadow-sm"
          >
            <span className="font-semibold text-slate-900">
              {formatMonth(selectedMonth.month)}
            </span>
            <span className="text-slate-700">
              Amount spent: {formatCurrency(selectedMonth.totalSpent)}
            </span>
            <span className="text-slate-600">
              Completed orders: {selectedMonth.completedOrders}
            </span>
          </div>
        ) : (
          <p className="pt-2 text-xs text-slate-500">
            Hover over or focus a month for spending details.
          </p>
        )}
      </div>
      <div
        role="region"
        aria-label="Monthly spending chart; scroll horizontally to explore all months"
        tabIndex={0}
        className="overflow-x-auto rounded-xl border border-slate-100 bg-white/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600"
      >
        <svg
          role="group"
          aria-label="Monthly spending in Bangladeshi taka"
          width={chartWidth}
          height={chartHeight}
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="block max-w-none"
        >
          <text
            x="16"
            y={margin.top + plotHeight / 2}
            fill="#64748b"
            fontSize="10"
            textAnchor="middle"
            transform={`rotate(-90 16 ${margin.top + plotHeight / 2})`}
          >
            Amount spent (৳)
          </text>
          {ticks.map((tick) => (
            <g key={tick.value}>
              <line
                data-testid="monthly-chart-grid-line"
                x1={margin.left}
                x2={chartWidth - margin.right}
                y1={tick.y}
                y2={tick.y}
                stroke="#e2e8f0"
                strokeDasharray="3 4"
              />
              <text
                x={margin.left - 10}
                y={tick.y + 3.5}
                fill="#64748b"
                fontSize="10"
                textAnchor="end"
              >
                {formatAxisCurrency(tick.value)}
              </text>
            </g>
          ))}
          <line
            x1={margin.left}
            x2={chartWidth - margin.right}
            y1={plotBottom}
            y2={plotBottom}
            stroke="#94a3b8"
          />
          {monthlyActivity.map((month, index) => {
            const amount = Number(month.totalSpent);
            const barHeight = (amount / chartMaximum) * plotHeight;
            const centerX = margin.left + bandWidth * (index + 0.5);
            const isLatest = month.month === latestMonth;
            const color = isLatest ? "#047857" : "#10b981";
            return (
              <g
                key={month.month}
                data-testid={`monthly-bar-${month.month}`}
                role="img"
                tabIndex={0}
                aria-label={`${formatMonth(month.month)}: ${formatCurrency(month.totalSpent)} spent, ${month.completedOrders} completed orders`}
                aria-describedby={
                  selectedMonth?.month === month.month
                    ? "monthly-spending-tooltip"
                    : undefined
                }
                className="cursor-pointer outline-none focus-visible:opacity-80"
                onMouseEnter={() => setActiveMonth(month.month)}
                onMouseLeave={() => setActiveMonth(null)}
                onFocus={() => setActiveMonth(month.month)}
                onBlur={() => setActiveMonth(null)}
              >
                <rect
                  x={centerX - bandWidth / 2}
                  y={margin.top}
                  width={bandWidth}
                  height={plotHeight}
                  fill="transparent"
                  pointerEvents="all"
                />
                {amount > 0 ? (
                  <rect
                    data-testid={`monthly-bar-rect-${month.month}`}
                    x={centerX - barWidth / 2}
                    y={plotBottom - barHeight}
                    width={barWidth}
                    height={barHeight}
                    rx="6"
                    fill={color}
                    pointerEvents="none"
                  />
                ) : (
                  <circle
                    cx={centerX}
                    cy={plotBottom}
                    r="2.5"
                    fill={color}
                    pointerEvents="none"
                  />
                )}
                <text
                  x={centerX}
                  y={plotBottom + 17}
                  fill="#475569"
                  fontSize="10"
                  textAnchor="middle"
                >
                  {formatMonthName(month.month)}
                </text>
                <text
                  x={centerX}
                  y={plotBottom + 31}
                  fill="#64748b"
                  fontSize="9"
                  textAnchor="middle"
                >
                  {month.month.slice(0, 4)}
                </text>
                <text
                  x={centerX}
                  y={plotBottom + 47}
                  fill="#64748b"
                  fontSize="9"
                  textAnchor="middle"
                >
                  {month.completedOrders} orders
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </>
  );
}

function PeriodSelect({
  value,
  onChange,
}: {
  value: AnalyticsPeriod;
  onChange: (value: AnalyticsPeriod) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
      Period
      <select
        aria-label="Analytics period"
        className="min-h-11 rounded-xl border border-emerald-200 bg-white px-3 text-slate-900"
        value={value}
        onChange={(event) => {
          const selected = periodOptions.find(
            (option) => option.value === event.target.value,
          );
          if (selected) onChange(selected.value);
        }}
      >
        {periodOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function MetricCard({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <p className="text-sm font-medium text-slate-600">{label}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight text-slate-950">
        {value}
      </p>
    </Card>
  );
}

function CategoryBars({
  categories,
  emptyMessage,
}: {
  categories: { id: string; name: string; unitsSold: number; percentage: number }[];
  emptyMessage: string;
}) {
  if (categories.length === 0) {
    return <p className="text-sm text-slate-600">{emptyMessage}</p>;
  }
  return (
    <div className="space-y-4">
      {categories.map((category) => (
        <div key={category.id}>
          <div className="mb-1 flex flex-wrap justify-between gap-2 text-sm">
            <span className="font-medium text-slate-800">{category.name}</span>
            <span className="text-slate-600">
              {category.unitsSold} units · {category.percentage}%
            </span>
          </div>
          <div
            className="h-3 overflow-hidden rounded-full bg-emerald-100"
            role="img"
            aria-label={`${category.name}: ${category.unitsSold} units, ${category.percentage}%`}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-teal-500"
              style={{ width: `${category.percentage}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ShopOwnerAnalyticsDashboard() {
  const { shopId, selectedShop, isLoading: shopsLoading, isError: shopsError } =
    useShopContext();
  const [period, setPeriod] = useState<AnalyticsPeriod>("THIS_MONTH");
  const analytics = useQuery({
    queryKey: ["shopAnalytics", shopId, period],
    enabled: Boolean(shopId),
    queryFn: () =>
      apiRequest<ShopAnalytics>(
        `/analytics/shops/${encodeURIComponent(shopId)}?period=${period}`,
      ),
  });

  if (!shopId && shopsLoading) {
    return <LoadingState label="Loading shop analytics" />;
  }
  if (!shopId) {
    return (
      <Card>
        <p className="text-sm text-slate-700">
          {shopsError
            ? "Shop analytics are unavailable until shop access can be loaded."
            : "No shop is available for analytics."}
        </p>
      </Card>
    );
  }
  if (analytics.isLoading) return <LoadingState label="Loading shop analytics" />;
  if (analytics.isError) {
    return (
      <>
        <ErrorState message="Could not load shop analytics." />
        <button
          className="mt-3 min-h-11 font-semibold underline"
          onClick={() => void analytics.refetch()}
        >
          Retry
        </button>
      </>
    );
  }
  const data = analytics.data;
  if (!data) return <ErrorState message="Shop analytics are unavailable." />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-950">
            Business overview
          </h2>
          <p className="text-sm text-slate-600">
            Sales, units, and customer rankings use completed orders.
          </p>
          {selectedShop && (
            <p className="text-sm text-slate-600">{selectedShop.name}</p>
          )}
        </div>
        <PeriodSelect value={period} onChange={setPeriod} />
      </div>

      <section
        aria-label="Business statistics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <MetricCard label="Total Orders" value={data.summary.totalOrders} />
        <MetricCard label="Completed Orders" value={data.summary.completedOrders} />
        <MetricCard
          label="Products Sold"
          value={data.summary.totalProductsSold}
        />
        <MetricCard
          label="Sales Revenue"
          value={formatCurrency(data.summary.totalSalesRevenue)}
        />
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-lg font-semibold text-slate-950">
            Best-selling categories
          </h2>
          <CategoryBars
            categories={data.categories}
            emptyMessage="No completed sales in this period yet."
          />
        </Card>
        <Card>
          <h2 className="mb-4 text-lg font-semibold text-slate-950">
            Top customers
          </h2>
          {data.topCustomers.length === 0 ? (
            <p className="text-sm text-slate-600">
              Completed customer orders will appear here.
            </p>
          ) : (
            <ol className="space-y-3">
              {data.topCustomers.map((customer, index) => (
                <li
                  key={customer.id}
                  className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 pb-3 last:border-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-50 text-sm font-bold text-emerald-800">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {customer.name}
                      </p>
                      <p className="text-xs text-slate-600">
                        {customer.completedOrders} completed orders ·{" "}
                        {customer.quantityPurchased} products
                      </p>
                    </div>
                  </div>
                  <p className="font-semibold text-slate-900">
                    {formatCurrency(customer.totalSpent)}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </div>
  );
}

export function CustomerAnalyticsDashboard() {
  const [period, setPeriod] = useState<AnalyticsPeriod>("THIS_MONTH");
  const analytics = useQuery({
    queryKey: ["customerAnalytics", period],
    queryFn: () =>
      apiRequest<CustomerAnalytics>(`/analytics/customer?period=${period}`),
  });

  if (analytics.isLoading) {
    return <LoadingState label="Loading shopping analytics" />;
  }
  if (analytics.isError) {
    return (
      <>
        <ErrorState message="Could not load your shopping analytics." />
        <button
          className="mt-3 min-h-11 font-semibold underline"
          onClick={() => void analytics.refetch()}
        >
          Retry
        </button>
      </>
    );
  }
  const data = analytics.data;
  if (!data) return <ErrorState message="Shopping analytics are unavailable." />;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Completed purchases are used for spending and category totals.
        </p>
        <PeriodSelect value={period} onChange={setPeriod} />
      </div>
      <section
        aria-label="Shopping statistics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <MetricCard label="Total Orders" value={data.summary.totalOrders} />
        <MetricCard
          label="Products Purchased"
          value={data.summary.totalProductsPurchased}
        />
        <MetricCard
          label="Amount Spent"
          value={formatCurrency(data.summary.totalAmountSpent)}
        />
        <MetricCard
          label="Most Purchased Category"
          value={data.summary.mostPurchasedCategory?.name ?? "No purchases yet"}
        />
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="min-w-0">
          <div className="mb-3">
            <h2 className="text-lg font-semibold text-slate-950">
              Monthly Shopping Activity
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Track your grocery spending over time.
            </p>
          </div>
          <MonthlySpendingChart monthlyActivity={data.monthlyActivity} />
        </Card>
        <Card className="min-w-0">
          <h2 className="mb-4 text-lg font-semibold text-slate-950">
            Purchased categories
          </h2>
          {data.categories.length === 0 ? (
            <p className="text-sm text-slate-600">
              Completed product purchases will appear here.
            </p>
          ) : (
            <div className="space-y-4">
              {data.categories.map((category) => (
                <div key={category.id}>
                  <div className="mb-1 flex flex-wrap justify-between gap-2 text-sm">
                    <span className="font-medium text-slate-800">
                      {category.name}
                    </span>
                    <span className="text-slate-600">
                      {category.quantityPurchased} items ·{" "}
                      {formatCurrency(category.totalSpent)} · {category.percentage}%
                    </span>
                  </div>
                  <div
                    className="h-3 overflow-hidden rounded-full bg-teal-100"
                    role="img"
                    aria-label={`${category.name}: ${category.quantityPurchased} items, ${category.percentage}%`}
                  >
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-teal-600 to-cyan-500"
                      style={{ width: `${category.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-950">
            Recent shopping activity
          </h2>
          <Link
            href="/customer/orders"
            className="min-h-11 inline-flex items-center font-semibold text-emerald-800 underline"
          >
            View all orders
          </Link>
        </div>
        {data.recentOrders.length === 0 ? (
          <p className="text-sm text-slate-600">
            You do not have orders in this period yet.{" "}
            <Link href="/customer/shops" className="font-semibold underline">
              Browse approved shops
            </Link>
            .
          </p>
        ) : (
          <ul className="divide-y divide-emerald-100">
            {data.recentOrders.map((order) => (
              <li
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <Link
                    href={`/customer/orders/${order.id}`}
                    className="font-semibold text-slate-900 underline"
                  >
                    Order #{order.id.slice(-8)}
                  </Link>
                  <p className="mt-1 text-xs text-slate-600">
                    Placed {order.createdAt ? formatDate(order.createdAt) : "date unavailable"}
                    {order.completedAt
                      ? ` · Completed ${formatDate(order.completedAt)}`
                      : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-slate-900">
                    {formatCurrency(order.total)}
                  </span>
                  <OrderStatusBadge status={order.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
