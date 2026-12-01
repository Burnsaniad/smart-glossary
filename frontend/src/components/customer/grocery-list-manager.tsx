"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["groceryLists"] }),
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
    },
  });
  const remove = useMutation({
    mutationFn: (listId: string) =>
      apiRequest<{ removed: boolean }>(`/grocery-lists/${listId}`, {
        method: "DELETE",
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["groceryLists"] }),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    create.mutate({ name: String(form.get("name")), shopId });
  }

  return (
    <>
      <Card className="mb-5">
        <form
          onSubmit={submit}
          className="grid gap-3 md:grid-cols-[1fr_1fr_auto]"
        >
          <label className="text-sm font-medium">
            List name
            <Input name="name" required />
          </label>
          <label className="text-sm font-medium">
            Shop
            <select
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3"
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
            className="self-end"
            disabled={create.isPending || !shopId}
          >
            Create list
          </Button>
        </form>
        {shops.isLoading && (
          <LoadingState label="Loading approved shops..." />
        )}
        {shops.isError && (
          <div className="mt-3">
            <ErrorState message={shops.error.message} />
          </div>
        )}
        {create.isError && (
          <div className="mt-3">
            <ErrorState message={create.error.message} />
          </div>
        )}
      </Card>
      {lists.isLoading && <LoadingState />}
      {lists.isError && <ErrorState message={lists.error.message} />}
      {listValidationError && (
        <ErrorState message={listValidationError} />
      )}
      {(rename.isError || remove.isError) && (
        <ErrorState
          message={
            rename.error?.message ??
            remove.error?.message ??
            "Could not update grocery lists."
          }
        />
      )}
      {lists.data?.lists.length === 0 && (
        <p className="text-sm text-slate-600">No grocery lists yet.</p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {lists.data?.lists.map((list) => (
          <Card key={list.id}>
            {editingListId === list.id ? (
              <form
                className="flex flex-wrap items-end gap-2"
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
                <label className="min-w-0 flex-1 text-sm font-medium">
                  List name
                  <Input
                    className="mt-1"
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
                  type="button"
                  variant="secondary"
                  disabled={rename.isPending}
                  onClick={() => setEditingListId("")}
                >
                  Cancel
                </Button>
              </form>
            ) : (
              <h2 className="font-semibold">{list.name}</h2>
            )}
            <p className="mt-1 text-sm text-slate-600">
              {list.shop.name}
            </p>
            <p className="mt-2 text-sm text-slate-600">
              {list.items.length} items · Estimate ৳{list.estimatedTotal}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Link
                href={`/customer/lists/${list.id}`}
                className="inline-flex min-h-11 items-center text-sm font-semibold underline"
              >
                Manage and checkout
              </Link>
              {editingListId !== list.id && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setEditingListId(list.id)}
                >
                  Rename
                </Button>
              )}
              <Button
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
