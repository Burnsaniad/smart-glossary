"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import type { FormEvent } from "react";

interface GroceryList { id: string; name: string; shopId: string; items: unknown[]; estimatedTotal: string }

export default function CustomerListsPage() {
  const queryClient = useQueryClient();
  const lists = useQuery({ queryKey: ["groceryLists"], queryFn: () => apiRequest<{ lists: GroceryList[] }>("/grocery-lists") });
  const create = useMutation({
    mutationFn: (input: { name: string; shopId: string }) => apiRequest<{ list: GroceryList }>("/grocery-lists", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["groceryLists"] }),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    create.mutate({ name: String(form.get("name")), shopId: String(form.get("shopId")) });
  }
  return <DashboardShell role="CUSTOMER" title="Grocery lists">
    <Card className="mb-5">
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
        <label className="text-sm font-medium">List name<Input name="name" required /></label>
        <label className="text-sm font-medium">Approved shop ID<Input name="shopId" required /></label>
        <Button type="submit" className="self-end" disabled={create.isPending}>Create</Button>
      </form>
      {create.isError && <div className="mt-3"><ErrorState message="Could not create grocery list." /></div>}
    </Card>
    {lists.isLoading && <LoadingState />}
    {lists.isError && <ErrorState message="Could not load grocery lists." />}
    <div className="grid gap-4 md:grid-cols-2">
      {lists.data?.lists.map((list) => <Card key={list.id}><h2 className="font-semibold">{list.name}</h2><p className="mt-2 text-sm text-slate-600">{list.items.length} items · Estimate £{list.estimatedTotal}</p><a href={`/customer/lists/${list.id}`} className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold underline">Manage items</a></Card>)}
    </div>
  </DashboardShell>;
}
