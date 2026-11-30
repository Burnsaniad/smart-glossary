"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";

export default function CustomerBudgetPage() {
  const queryClient = useQueryClient();
  const [month, setMonth] = useState("");
  const budget = useQuery({
    queryKey: ["budget", month || "current"],
    queryFn: () =>
      month
        ? apiRequest<{ month: string; budget: { amount: string } | null }>(
            `/budgets/${month}`,
          )
        : apiRequest<{ month: string; budget: { amount: string } | null }>(
            "/budgets/current",
          ),
  });
  const save = useMutation({
    mutationFn: ({ amount, month: budgetMonth }: { amount: string; month: string }) =>
      apiRequest<{ budget: { amount: string } }>("/budgets", {
        method: "PUT",
        body: JSON.stringify({ month: budgetMonth, amount }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["budget", month || "current"],
      });
    },
  });
  const activeMonth = month || budget.data?.month || "";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!activeMonth) return;
    save.mutate({ amount: String(form.get("amount")), month: activeMonth });
  }

  return (
    <DashboardShell role="CUSTOMER" title="Monthly budget">
      <Card>
        <div className="mb-5 max-w-xs">
          <label
            className="block text-sm font-medium text-slate-800"
            htmlFor="budget-month"
          >
            Budget month
            <Input
              className="mt-2"
              id="budget-month"
              type="month"
              value={activeMonth}
              onChange={(event) => setMonth(event.target.value)}
              disabled={budget.isLoading || save.isPending}
              required
            />
          </label>
        </div>
        {budget.isLoading && <LoadingState />}
        {budget.isError && <ErrorState message={budget.error.message} />}
        {save.isError && <ErrorState message={save.error.message} />}
        {save.isSuccess && save.variables?.month === activeMonth && (
          <p
            className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
            role="status"
          >
            Budget saved for {activeMonth}.
          </p>
        )}
        {budget.data?.budget === null && (
          <p className="mb-4 text-sm text-slate-600">
            No budget has been set for {activeMonth}.
          </p>
        )}
        <form
          key={`${activeMonth}-${budget.data?.budget?.amount ?? "unset"}`}
          onSubmit={submit}
          className="flex flex-wrap items-end gap-3"
        >
          <label
            className="text-sm font-medium text-slate-800"
            htmlFor="budget-amount"
          >
            Monthly amount (৳)
            <Input
              className="mt-2"
              id="budget-amount"
              name="amount"
              type="number"
              min="0"
              step="0.01"
              defaultValue={budget.data?.budget?.amount ?? ""}
              required
              disabled={!activeMonth || budget.isLoading || budget.isError || save.isPending}
            />
          </label>
          <Button
            type="submit"
            disabled={!activeMonth || budget.isLoading || budget.isError || save.isPending}
          >
            {save.isPending ? "Saving..." : "Save budget"}
          </Button>
        </form>
      </Card>
    </DashboardShell>
  );
}
