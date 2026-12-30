"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { OrderStatusBadge } from "@/components/ui/order-status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/toast";

interface BudgetOrder {
  id: string;
  status: string;
  total: string;
  createdAt: string;
  completedAt: string | null;
  countsTowardBudget: boolean;
}

interface BudgetOverview {
  month: string;
  budget: { amount: string } | null;
  summary: {
    budgetAmount: string | null;
    totalSpent: string;
    remainingBudget: string | null;
    overspentAmount: string | null;
    usagePercentage: number | null;
  };
  orders: BudgetOrder[];
}

const historyPageSize = 10;

function formatTaka(amount: string | null): string {
  if (amount === null) return "—";
  return `৳${Number(amount).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateTime(value: string): string {
  return new Date(value).toLocaleString("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function BudgetEditor() {
  const queryClient = useQueryClient();
  const [month, setMonth] = useState("");
  const [historyPage, setHistoryPage] = useState(1);
  const budget = useQuery({
    queryKey: ["budget", month || "current"],
    queryFn: () =>
      apiRequest<BudgetOverview>(
        month ? `/budgets/${month}` : "/budgets/current",
      ),
    refetchInterval: 30_000,
  });
  const save = useMutation({
    mutationFn: ({
      amount,
      month: budgetMonth,
    }: {
      amount: string;
      month: string;
    }) =>
      apiRequest<{ budget: { amount: string } }>("/budgets", {
        method: "PUT",
        body: JSON.stringify({ month: budgetMonth, amount }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["budget", month || "current"],
      });
      notify.success("Monthly budget saved.");
    },
    onError: (error) => notify.error(error, "Could not save your monthly budget."),
  });
  const activeMonth = month || budget.data?.month || "";
  const orders = budget.data?.orders ?? [];
  const pageCount = Math.max(1, Math.ceil(orders.length / historyPageSize));
  const currentHistoryPage = Math.min(historyPage, pageCount);
  const pageOrders = orders.slice(
    (currentHistoryPage - 1) * historyPageSize,
    currentHistoryPage * historyPageSize,
  );
  const usagePercentage = budget.data?.summary.usagePercentage ?? null;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!activeMonth) return;
    save.mutate({
      amount: String(form.get("amount")),
      month: activeMonth,
    });
  }

  return (
    <div className="space-y-5">
      {budget.data && (
        <>
          <section
            aria-label="Monthly budget summary"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            <Card className="p-5">
              <p className="text-sm font-medium text-slate-600">
                Monthly Budget
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-950">
                {formatTaka(budget.data.summary.budgetAmount)}
              </p>
              {budget.data.summary.budgetAmount === null && (
                <p className="mt-1 text-xs text-slate-500">
                  No budget set for {activeMonth}.
                </p>
              )}
            </Card>
            <Card className="p-5">
              <p className="text-sm font-medium text-slate-600">Total Spent</p>
              <p className="mt-2 text-2xl font-bold text-slate-950">
                {formatTaka(budget.data.summary.totalSpent)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Completed orders in {activeMonth}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-sm font-medium text-slate-600">
                Remaining Budget
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-950">
                {formatTaka(budget.data.summary.remainingBudget)}
              </p>
              {Number(budget.data.summary.overspentAmount ?? 0) > 0 && (
                <p className="mt-1 text-sm font-semibold text-rose-700">
                  Over budget by{" "}
                  {formatTaka(budget.data.summary.overspentAmount)}
                </p>
              )}
              {budget.data.summary.remainingBudget === null && (
                <p className="mt-1 text-xs text-slate-500">
                  Set a budget to see what remains.
                </p>
              )}
            </Card>
            <Card className="p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-600">
                  Budget Usage
                </p>
                <p className="text-sm font-bold text-slate-950">
                  {usagePercentage === null ? "—" : `${usagePercentage}%`}
                </p>
              </div>
              <div
                className="mt-4 h-3 overflow-hidden rounded-full bg-slate-100"
                role="progressbar"
                aria-label="Budget usage"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={
                  usagePercentage === null
                    ? 0
                    : Math.min(100, Math.max(0, usagePercentage))
                }
              >
                <div
                  className={`h-full rounded-full ${
                    usagePercentage !== null && usagePercentage > 100
                      ? "bg-rose-600"
                      : "bg-emerald-600"
                  }`}
                  style={{
                    width: `${Math.min(100, Math.max(0, usagePercentage ?? 0))}%`,
                  }}
                />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {usagePercentage === null
                  ? "Set a non-zero budget to track usage."
                  : `Based on completed orders in ${activeMonth}.`}
              </p>
            </Card>
          </section>
        </>
      )}
      <Card className="p-5 sm:p-7 lg:p-8">
        <div className="flex flex-col gap-6 border-b border-emerald-100 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
              Budget settings
            </p>
            <h2 className="mt-2 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
              Set a monthly spending limit
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Choose a month and set the maximum amount you plan to spend on
              groceries.
            </p>
          </div>
          <label
            className="grid w-full gap-2 text-sm font-semibold text-slate-700 sm:w-56"
            htmlFor="budget-month"
          >
            <span>Budget month</span>
            <Input
              id="budget-month"
              type="month"
              value={activeMonth}
              onChange={(event) => setMonth(event.target.value)}
              disabled={budget.isLoading || save.isPending}
              required
            />
          </label>
        </div>
        <div className="mt-6 space-y-4">
          {budget.isLoading && <LoadingState />}
          {budget.isError && <ErrorState message={budget.error.message} />}
          {budget.data?.budget === null && (
            <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              No budget has been set for {activeMonth}.
            </p>
          )}
          <form
            key={`${activeMonth}-${budget.data?.budget?.amount ?? "unset"}`}
            onSubmit={submit}
            className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
          >
            <div className="grid w-full max-w-md gap-2">
              <label
                className="grid gap-2 text-sm font-semibold text-slate-700"
                htmlFor="budget-amount"
              >
                <span>Monthly amount (৳)</span>
                <Input
                  id="budget-amount"
                  name="amount"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue={budget.data?.budget?.amount ?? ""}
                  aria-describedby="budget-amount-help"
                  required
                  disabled={
                    !activeMonth ||
                    budget.isLoading ||
                    budget.isError ||
                    save.isPending
                  }
                />
              </label>
              <p
                id="budget-amount-help"
                className="text-xs font-normal text-slate-500"
              >
                Enter your monthly grocery budget in Bangladeshi taka.
              </p>
            </div>
            <Button
              type="submit"
              className="w-full px-6 sm:w-auto"
              disabled={
                !activeMonth ||
                budget.isLoading ||
                budget.isError ||
                save.isPending
              }
            >
              {save.isPending ? "Saving..." : "Save budget"}
            </Button>
          </form>
        </div>
      </Card>
      {budget.data && (
        <Card className="p-5 sm:p-7">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
                  Grocery expenses
                </p>
                <h2 className="mt-1 text-lg font-bold text-slate-950">
                  Order Spending History
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Orders placed or completed in {activeMonth}, newest first.
                  Only completed orders count toward spending.
                </p>
              </div>
            </div>
            {orders.length === 0 ? (
              <p className="mt-5 rounded-xl border border-dashed border-emerald-200 bg-white/70 p-5 text-sm text-slate-600">
                No orders were placed or completed in {activeMonth}.
              </p>
            ) : (
              <>
                <div className="mt-5 overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-3 py-3 font-semibold">Order</th>
                        <th className="px-3 py-3 font-semibold">Placed At</th>
                        <th className="px-3 py-3 font-semibold">Amount</th>
                        <th className="px-3 py-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pageOrders.map((order) => (
                        <tr key={order.id}>
                          <td className="px-3 py-4 font-semibold text-slate-900">
                            #{order.id.slice(-8).toUpperCase()}
                          </td>
                          <td className="px-3 py-4 text-slate-700">
                            <time dateTime={order.createdAt}>
                              {formatDateTime(order.createdAt)}
                            </time>
                          </td>
                          <td className="px-3 py-4 font-semibold text-slate-900">
                            {formatTaka(order.total)}
                            <span
                              className={`mt-1 block text-xs font-normal ${
                                order.countsTowardBudget
                                  ? "text-emerald-700"
                                  : "text-slate-500"
                              }`}
                            >
                              {order.countsTowardBudget
                                ? "Counts toward this month"
                                : "Not counted as spending"}
                            </span>
                          </td>
                          <td className="px-3 py-4">
                            <OrderStatusBadge status={order.status} />
                            {order.completedAt && (
                              <time
                                className="mt-1 block text-xs text-slate-500"
                                dateTime={order.completedAt}
                              >
                                Completed {formatDateTime(order.completedAt)}
                              </time>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {pageCount > 1 && (
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <p className="text-sm text-slate-600">
                      Page {currentHistoryPage} of {pageCount}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        variant="secondary"
                        disabled={currentHistoryPage <= 1}
                        onClick={() =>
                          setHistoryPage((current) => Math.max(1, current - 1))
                        }
                      >
                        Previous
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={currentHistoryPage >= pageCount}
                        onClick={() =>
                          setHistoryPage((current) =>
                            Math.min(pageCount, current + 1),
                          )
                        }
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
        </Card>
      )}
    </div>
  );
}
