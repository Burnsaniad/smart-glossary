"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import type { Shop } from "@/lib/types";

interface GroceryList {
  id: string;
  name: string;
  shopId: string;
  shop: { id: string; name: string };
  items: { id: string }[];
  estimatedTotal: string;
}

export default function CustomerListsPage() {
  const [shopId, setShopId] = useState("");
  const queryClient = useQueryClient();
  const shops = useQuery({ queryKey: ["shops"], queryFn: () => apiRequest<{ shops: Shop[] }>("/shops") });
  const lists = useQuery({ queryKey: ["groceryLists"], queryFn: () => apiRequest<{ lists: GroceryList[] }>("/grocery-lists") });
  const create = useMutation({
    mutationFn: (input: { name: string; shopId: string }) =>
      apiRequest<{ list: GroceryList }>("/grocery-lists", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["groceryLists"] }),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    create.mutate({ name: String(form.get("name")), shopId });
  }

  return (
    <DashboardShell role="CUSTOMER" title="Grocery lists">
      <Card className="mb-5">
        <form onSubmit={submit} className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <label className="text-sm font-medium">List name<Input name="name" required /></label>
          <label className="text-sm font-medium">
            Shop
            <select className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3" value={shopId} onChange={(event) => setShopId(event.target.value)} required>
              <option value="">Choose an approved shop</option>
              {shops.data?.shops.map((shop) => <option key={shop.id} value={shop.id}>{shop.name}</option>)}
            </select>
          </label>
          <Button type="submit" className="self-end" disabled={create.isPending || !shopId}>Create list</Button>
        </form>
        {shops.isLoading && <LoadingState label="Loading approved shops..." />}
        {shops.isError && <div className="mt-3"><ErrorState message={shops.error.message} /></div>}
        {create.isError && <div className="mt-3"><ErrorState message={create.error.message} /></div>}
      </Card>
      {lists.isLoading && <LoadingState />}
      {lists.isError && <ErrorState message={lists.error.message} />}
      {lists.data?.lists.length === 0 && <p className="text-sm text-slate-600">No grocery lists yet.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {lists.data?.lists.map((list) => (
          <Card key={list.id}>
            <h2 className="font-semibold">{list.name}</h2>
            <p className="mt-1 text-sm text-slate-600">{list.shop.name}</p>
            <p className="mt-2 text-sm text-slate-600">{list.items.length} items · Estimate £{list.estimatedTotal}</p>
            <a href={`/customer/lists/${list.id}`} className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold underline">Manage and checkout</a>
          </Card>
        ))}
      </div>
    </DashboardShell>
  );
}
