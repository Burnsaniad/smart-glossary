"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CustomerCheckout } from "@/components/customer-checkout";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/toast";
import type { Product } from "@/lib/types";

interface GroceryListData {
  id: string;
  name: string;
  shopId: string;
  shop: { id: string; name: string };
  items: {
    id: string;
    productId: string;
    quantity: number;
    product: { name: string; price: string };
  }[];
  estimatedTotal: string;
}

export function GroceryListDetails({ listId }: { listId: string }) {
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: ["groceryList", listId],
    queryFn: () =>
      apiRequest<{ list: GroceryListData }>(
        `/grocery-lists/${listId}`,
      ),
  });
  const shopId = list.data?.list.shopId ?? "";
  const products = useQuery({
    queryKey: ["products", shopId],
    enabled: Boolean(shopId),
    queryFn: () =>
      apiRequest<{ products: Product[] }>(`/shops/${shopId}/products`),
  });
  const addItem = useMutation({
    mutationFn: () =>
      apiRequest(`/grocery-lists/${listId}/items`, {
        method: "POST",
        body: JSON.stringify({ productId, quantity: Number(quantity) }),
      }),
    onSuccess: async () => {
      setProductId("");
      setQuantity("1");
      await queryClient.invalidateQueries({
        queryKey: ["groceryList", listId],
      });
      notify.success("Product added to grocery list.");
    },
    onError: (error) => notify.error(error, "Could not add that product."),
  });
  const updateItem = useMutation({
    mutationFn: ({ itemId, value }: { itemId: string; value: number }) =>
      apiRequest(`/grocery-lists/${listId}/items/${itemId}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity: value }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["groceryList", listId],
      });
      notify.success("Grocery list quantity updated.");
    },
    onError: (error) => notify.error(error, "Could not update the quantity."),
  });
  const removeItem = useMutation({
    mutationFn: (itemId: string) =>
      apiRequest(`/grocery-lists/${listId}/items/${itemId}`, {
        method: "DELETE",
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["groceryList", listId],
      });
      notify.success("Product removed from grocery list.");
    },
    onError: (error) => notify.error(error, "Could not remove that product."),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    addItem.mutate();
  }

  return (
    <DashboardShell
      role="CUSTOMER"
      title={list.data?.list.name ?? "Grocery list"}
    >
      {list.isLoading && <LoadingState />}
      {list.isError && <ErrorState message={list.error.message} />}
      {products.isError && (
        <ErrorState message={products.error.message} />
      )}
      {list.data?.list && (
        <>
          <p className="mb-4 text-sm text-slate-600">
            Shop: {list.data.list.shop.name} · Current estimate
            ৳{list.data.list.estimatedTotal}
          </p>
          <Card className="mb-5">
            <h2 className="font-semibold">Add a catalogue product</h2>
            <form
              onSubmit={submit}
              className="mt-3 grid gap-3 md:grid-cols-[1fr_150px_auto]"
            >
              <label className="text-sm font-medium">
                Product
                <select
                  className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3"
                  value={productId}
                  onChange={(event) => setProductId(event.target.value)}
                  required
                >
                  <option value="">Choose available product</option>
                  {products.data?.products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} · ৳{product.price}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium">
                Quantity
                <Input
                  className="mt-1"
                  type="number"
                  min="1"
                  max="100000"
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  required
                />
              </label>
              <Button
                className="self-end"
                type="submit"
                disabled={addItem.isPending || !productId}
              >
                Add item
              </Button>
            </form>
            {products.isLoading && (
              <LoadingState label="Loading available products..." />
            )}
          </Card>
          <div className="grid gap-3">
            {list.data.list.items.map((item) => (
              <Card key={item.id}>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{item.product.name}</h2>
                    <p className="text-sm text-slate-600">
                      ৳{item.product.price} each
                    </p>
                  </div>
                  <label className="text-sm font-medium">
                    Quantity
                    <Input
                      className="mt-1 w-28"
                      type="number"
                      min="1"
                      max="100000"
                      defaultValue={item.quantity}
                      onBlur={(event) => {
                        const value = Number(event.currentTarget.value);
                        if (
                          Number.isInteger(value) &&
                          value > 0 &&
                          value !== item.quantity
                        ) {
                          updateItem.mutate({ itemId: item.id, value });
                        }
                      }}
                    />
                  </label>
                  <Button
                    variant="danger"
                    onClick={() => removeItem.mutate(item.id)}
                    disabled={removeItem.isPending}
                  >
                    Remove
                  </Button>
                </div>
              </Card>
            ))}
            {list.data.list.items.length === 0 && (
              <p className="text-sm text-slate-600">
                This grocery list has no items.
              </p>
            )}
          </div>
          {list.data.list.items.length > 0 && (
            <CustomerCheckout
              shopId={shopId}
              sourceGroceryListId={listId}
              selectionVersion={JSON.stringify(
                list.data.list.items.map((item) => [item.productId, item.quantity]),
              )}
            />
          )}
        </>
      )}
    </DashboardShell>
  );
}
