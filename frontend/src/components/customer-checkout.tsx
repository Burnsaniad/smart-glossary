"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/status";

interface CheckoutSelection {
  shopId: string;
  items?: { productId: string; quantity: number }[];
  sourceGroceryListId?: string;
}

interface PreflightResult {
  total: string;
  budget: {
    budgetConfigured: boolean;
    budgetAmount: string | null;
    spentAmount: string;
    remainingAfterEstimate: string;
    isOverBudget: boolean;
  };
}

interface PlacedOrder {
  id: string;
  total: string;
}

interface ServerQuote {
  selectionKey: string;
  result: PreflightResult;
}

export function CustomerCheckout({
  shopId,
  items,
  sourceGroceryListId,
  disabled = false,
  onOrderPlaced,
}: CheckoutSelection & {
  disabled?: boolean;
  onOrderPlaced?: (order: PlacedOrder) => void;
}) {
  const [listChoice, setListChoice] = useState<"KEEP" | "CLEAR">("KEEP");
  const [serverQuote, setServerQuote] = useState<ServerQuote | null>(null);
  const selection = { shopId, items, sourceGroceryListId };
  const selectionKey = JSON.stringify(selection);
  const quote =
    serverQuote?.selectionKey === selectionKey ? serverQuote.result : null;
  const queryClient = useQueryClient();
  const preflight = useMutation({
    mutationFn: async (currentSelection: CheckoutSelection) => ({
      selectionKey: JSON.stringify(currentSelection),
      result: await apiRequest<PreflightResult>("/orders/preflight", {
        method: "POST",
        body: JSON.stringify(currentSelection),
      }),
    }),
    onSuccess: setServerQuote,
  });
  const place = useMutation({
    mutationFn: () =>
      apiRequest<{ order: { id: string; total: string } }>("/orders", {
        method: "POST",
        body: JSON.stringify({
          shopId,
          items,
          sourceGroceryListId,
          ...(sourceGroceryListId ? { sourceListChoice: listChoice } : {}),
          confirmOverBudget: quote?.budget.isOverBudget === true,
        }),
      }),
    onSuccess: async ({ order }) => {
      onOrderPlaced?.(order);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["groceryLists"] }),
        queryClient.invalidateQueries({ queryKey: ["groceryList"] }),
      ]);
    },
    onError: (error) => {
      if (error instanceof Error && error.message.includes("monthly budget")) {
        setServerQuote(null);
        preflight.mutate(selection);
      }
    },
  });

  const isPending = preflight.isPending || place.isPending;
  return (
    <Card className="mt-5">
      <h2 className="font-semibold">
        {sourceGroceryListId ? "Checkout this list" : "Checkout cart"}
      </h2>
      {sourceGroceryListId && (
        <fieldset className="mt-3">
          <legend className="text-sm font-medium">
            After ordering, should we keep or clear this list?
          </legend>
          <div className="mt-2 flex flex-wrap gap-4">
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="radio"
                name={`list-choice-${sourceGroceryListId}`}
                checked={listChoice === "KEEP"}
                onChange={() => setListChoice("KEEP")}
              />
              Keep list
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="radio"
                name={`list-choice-${sourceGroceryListId}`}
                checked={listChoice === "CLEAR"}
                onChange={() => setListChoice("CLEAR")}
              />
              Clear list after successful order
            </label>
          </div>
        </fieldset>
      )}
      {preflight.isError && (
        <div className="mt-3">
          <ErrorState message={preflight.error.message} />
        </div>
      )}
      {place.isError && (
        <div className="mt-3">
          <ErrorState message={place.error.message} />
        </div>
      )}
      {quote && (
        <div className="mt-4 rounded-lg bg-slate-100 p-4" aria-live="polite">
          <p>
            Server-calculated estimate: <strong>৳{quote.total}</strong>
          </p>
          {quote.budget.budgetConfigured && (
            <p className="mt-1 text-sm text-slate-700">
              Monthly budget remaining after this order: ৳
              {quote.budget.remainingAfterEstimate}
            </p>
          )}
          {quote.budget.isOverBudget && (
            <p className="mt-2 text-sm font-medium text-amber-900" role="alert">
              This order is over your monthly budget. Choosing the button below
              confirms you want to proceed.
            </p>
          )}
        </div>
      )}
      {place.data ? (
        <p className="mt-4 text-sm text-emerald-800" role="status">
          Order placed for ৳{place.data.order.total}.{" "}
          <Link
            className="font-semibold underline"
            href={`/customer/orders/${place.data.order.id}`}
          >
            View order
          </Link>
        </p>
      ) : quote ? (
        <Button
          className="mt-4"
          disabled={isPending || disabled}
          onClick={() => place.mutate()}
        >
          {place.isPending
            ? "Placing order..."
            : quote.budget.isOverBudget
              ? "Confirm over-budget order"
              : "Place order"}
        </Button>
      ) : (
        <Button
          className="mt-4"
          disabled={isPending || disabled}
          onClick={() => preflight.mutate(selection)}
        >
          {preflight.isPending
            ? "Checking current prices..."
            : "Review server-priced total"}
        </Button>
      )}
    </Card>
  );
}
