"use client";

import { useState, type FormEvent } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";

export function BudgetEditor() {
  const queryClient = useQueryClient();
  const [month, setMonth] = useState("");
  const budget = useQuery({
    queryKey: ["budget", month || "current"],
    queryFn: () =>
      month
        ? apiRequest<{
            month: string;
            budget: { amount: string } | null;
          }>(`/budgets/${month}`)
        : apiRequest<{
            month: string;
            budget: { amount: string } | null;
          }>("/budgets/current"),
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
    },
  });
  const activeMonth = month || budget.data?.month || "";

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
        {save.isError && <ErrorState message={save.error.message} />}
        {save.isSuccess && save.variables?.month === activeMonth && (
          <p
            className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
            role="status"
          >
            Budget saved for {activeMonth}.
          </p>
        )}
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
  );
}
