"use client";

import { useParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";

function GroceryListContent() {
  const { listId } = useParams<{ listId: string }>();
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: ["groceryList", listId],
    queryFn: () => apiRequest<{ list: { id: string; name: string; shopId: string; items: { id: string; productId: string; quantity: number; product: { name: string; price: string } }[] } }>(`/grocery-lists/${listId}`),
  });
  const mutateItem = useMutation({
    mutationFn: () => apiRequest(`/grocery-lists/${listId}/items`, {
      method: "POST",
      body: JSON.stringify({ productId, quantity: Number(quantity) }),
    }),
    onSuccess: () => {
      setProductId("");
      setQuantity("1");
      void queryClient.invalidateQueries({ queryKey: ["groceryList", listId] });
    },
  });
  const removeItem = useMutation({
    mutationFn: (itemId: string) => apiRequest(`/grocery-lists/${listId}/items/${itemId}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["groceryList", listId] }),
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    mutateItem.mutate();
  }

  return (
    <DashboardShell role="CUSTOMER" title={list.data?.list.name ?? "Grocery list"}>
      {list.isLoading && <LoadingState />}
      {list.isError && <ErrorState message="Could not load grocery list." />}
      {mutateItem.isError && <ErrorState message="Could not add item." />}
      {removeItem.isError && <ErrorState message="Could not remove item." />}
      {list.data?.list && (
        <>
          <Card className="mb-5">
            <form onSubmit={submit} className="grid gap-3 md:grid-cols-[1fr_150px_auto]">
              <label className="text-sm font-medium">Catalogue product ID<Input className="mt-1" value={productId} onChange={(event) => setProductId(event.target.value)} required /></label>
              <label className="text-sm font-medium">Quantity<Input className="mt-1" type="number" min="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} required /></label>
              <Button className="self-end" type="submit" disabled={mutateItem.isPending}>Add item</Button>
            </form>
          </Card>
          <div className="grid gap-3">
            {list.data.list.items.map((item) => (
              <Card key={item.id}>
                <div className="flex items-center justify-between gap-3">
                  <div><h2 className="font-semibold">{item.product.name}</h2><p className="text-sm text-slate-600">Quantity {item.quantity} · £{item.product.price}</p></div>
                  <Button variant="danger" onClick={() => removeItem.mutate(item.id)} disabled={removeItem.isPending}>Remove</Button>
                </div>
              </Card>
            ))}
            {list.data.list.items.length === 0 && <p className="text-sm text-slate-600">This grocery list has no items.</p>}
          </div>
        </>
      )}
    </DashboardShell>
  );
}

export default function GroceryListPage() {
  return <Suspense fallback={<LoadingState />}><GroceryListContent /></Suspense>;
}
