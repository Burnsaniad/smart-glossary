"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/toast";
import type { Shop } from "@/lib/types";

interface GroceryList {
  id: string;
  name: string;
  shopId: string;
  shop: { id: string; name: string };
  items: { id: string }[];
  estimatedTotal: string;
}

export function GroceryListManager() {
  const [shopId, setShopId] = useState("");
  const [editingListId, setEditingListId] = useState("");
  const [listValidationError, setListValidationError] = useState("");
  const queryClient = useQueryClient();
  const shops = useQuery({
    queryKey: ["shops"],
    queryFn: () => apiRequest<{ shops: Shop[] }>("/shops"),
  });
  const lists = useQuery({
    queryKey: ["groceryLists"],
    queryFn: () =>
      apiRequest<{ lists: GroceryList[] }>("/grocery-lists"),
  });
  const create = useMutation({
    mutationFn: (input: { name: string; shopId: string }) =>
      apiRequest<{ list: GroceryList }>("/grocery-lists", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["groceryLists"] });
      notify.success("Grocery list created.");
    },
    onError: (error) => notify.error(error, "Could not create the grocery list."),
  });
  const rename = useMutation({
    mutationFn: ({ listId, name }: { listId: string; name: string }) =>
      apiRequest<{ list: GroceryList }>(`/grocery-lists/${listId}`, {
        method: "PATCH",
        body: JSON.stringify({ name }),
      }),
    onSuccess: async () => {
      setEditingListId("");
      await queryClient.invalidateQueries({ queryKey: ["groceryLists"] });
      notify.success("Grocery list updated.");
    },
    onError: (error) => notify.error(error, "Could not update the grocery list."),
  });
  const remove = useMutation({
    mutationFn: (listId: string) =>
      apiRequest<{ removed: boolean }>(`/grocery-lists/${listId}`, {
        method: "DELETE",
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["groceryLists"] });
      notify.success("Grocery list deleted.");
    },
    onError: (error) => notify.error(error, "Could not delete the grocery list."),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    create.mutate({ name: String(form.get("name")), shopId });
  }

  return (
    <>
      <Card className="mb-5 p-5 sm:p-7 lg:p-8">
        <div className="mb-6 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
            Get organized
          </p>
          <h2 className="mt-2 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
            Create a grocery list
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Each list is connected to one approved shop. Choose a name and shop
            to get started.
          </p>
        </div>
        <form
          onSubmit={submit}
          className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end"
        >
          <label className="grid gap-2 text-sm font-semibold text-slate-700">
            <span>List name</span>
            <Input name="name" required />
          </label>
          <label className="grid gap-2 text-sm font-semibold text-slate-700">
            <span>Shop</span>
            <select
              className="min-h-11 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-slate-950 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-100"
              value={shopId}
              onChange={(event) => setShopId(event.target.value)}
              required
            >
              <option value="">Choose an approved shop</option>
              {shops.data?.shops.map((shop) => (
                <option key={shop.id} value={shop.id}>
                  {shop.name}
                </option>
              ))}
            </select>
          </label>
          <Button
            type="submit"
            className="w-full lg:w-auto"
            disabled={create.isPending || !shopId}
          >
            Create list
          </Button>
        </form>
        {shops.isLoading && <LoadingState label="Loading approved shops..." />}
        {shops.isError && <ErrorState message={shops.error.message} />}
      </Card>
      <div className="mb-4">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
          Your workspace
        </p>
        <h2 className="mt-2 text-xl font-bold tracking-tight text-slate-950">
          Your grocery lists
        </h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          Review each list, update its details, or continue to checkout.
        </p>
      </div>
      {lists.isLoading && <LoadingState label="Loading grocery lists..." />}
      {lists.isError && <ErrorState message={lists.error.message} />}
      {listValidationError && <ErrorState message={listValidationError} />}
      {lists.data?.lists.length === 0 && (
        <Card className="border-dashed bg-white/70 text-center shadow-none hover:shadow-none">
          <p className="font-semibold text-slate-900">No grocery lists yet.</p>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Create a list above to start organizing items for a shop.
          </p>
        </Card>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        {lists.data?.lists.map((list) => (
          <Card
            key={list.id}
            className="flex flex-col p-5 sm:p-6"
          >
            {editingListId === list.id ? (
              <form
                className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end"
                onSubmit={(event) => {
                  event.preventDefault();
                  setListValidationError("");
                  const form = new FormData(event.currentTarget);
                  const name = String(form.get("name") ?? "").trim();
                  if (!name) {
                    setListValidationError("List name cannot be empty.");
                    return;
                  }
                  rename.mutate({ listId: list.id, name });
                }}
              >
                <label className="grid min-w-0 gap-2 text-sm font-semibold text-slate-700">
                  <span>List name</span>
                  <Input
                    name="name"
                    defaultValue={list.name}
                    maxLength={100}
                    required
                    disabled={rename.isPending}
                  />
                </label>
                <Button type="submit" disabled={rename.isPending}>
                  {rename.isPending ? "Saving..." : "Save name"}
                </Button>
                <Button
                  className="w-full sm:w-auto"
                  type="button"
                  variant="secondary"
                  disabled={rename.isPending}
                  onClick={() => setEditingListId("")}
                >
                  Cancel
                </Button>
              </form>
            ) : (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                  {list.shop.name}
                </p>
                <h3 className="mt-1 break-words text-lg font-bold tracking-tight text-slate-950">
                  {list.name}
                </h3>
              </div>
            )}
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200/80 bg-white/75 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Items
                </p>
                <p className="mt-1 font-semibold text-slate-950">
                  {list.items.length}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-white/75 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Estimate
                </p>
                <p className="mt-1 font-semibold text-slate-950">
                  ৳{list.estimatedTotal}
                </p>
              </div>
            </div>
            <div className="mt-auto flex flex-col gap-2 border-t border-emerald-100 pt-4 sm:flex-row sm:items-center">
              <Link
                href={`/customer/lists/${list.id}`}
                className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-emerald-200 bg-white px-4 py-2 text-center text-sm font-semibold text-emerald-900 transition hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
              >
                Manage and checkout
              </Link>
              {editingListId !== list.id && (
                <Button
                  className="w-full sm:w-auto"
                  type="button"
                  variant="secondary"
                  onClick={() => setEditingListId(list.id)}
                >
                  Rename
                </Button>
              )}
              <Button
                className="w-full sm:w-auto"
                type="button"
                variant="danger"
                disabled={remove.isPending}
                onClick={() => {
                  if (
                    window.confirm(
                      `Delete grocery list "${list.name}"?`,
                    )
                  ) {
                    remove.mutate(list.id);
                  }
                }}
              >
                {remove.isPending ? "Deleting..." : "Delete list"}
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
