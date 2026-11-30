"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import type { FormEvent } from "react";

export default function CustomerBudgetPage() {
  const queryClient = useQueryClient();
  const budget = useQuery({ queryKey: ["budget"], queryFn: () => apiRequest<{ month: string; budget: { amount: string } | null }>("/budgets/current") });
  const save = useMutation({
    mutationFn: (amount: string) => apiRequest<{ budget: { amount: string } }>("/budgets", { method: "PUT", body: JSON.stringify({ month: budget.data?.month, amount }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["budget"] }),
  });
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const form = new FormData(event.currentTarget); save.mutate(String(form.get("amount"))); }
  return <DashboardShell role="CUSTOMER" title="Monthly budget"><Card>
    {budget.isLoading && <LoadingState />}
    {budget.isError && <ErrorState message="Could not load budget." />}
    {save.isError && <ErrorState message="Could not save budget." />}
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <label className="text-sm font-medium">Monthly amount (£)<Input name="amount" type="number" min="0" step="0.01" defaultValue={budget.data?.budget?.amount ?? ""} required /></label>
      <Button type="submit" disabled={save.isPending}>Save budget</Button>
    </form>
  </Card></DashboardShell>;
}
