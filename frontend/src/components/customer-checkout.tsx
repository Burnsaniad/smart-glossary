"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiRequestError, apiRequest } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getFriendlyErrorMessage, notify } from "@/lib/toast";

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
    requiresConfirmation?: boolean;
  };
}

function formatSignedCurrency(amount: string) {
  return amount.startsWith("-") ? `-৳${amount.slice(1)}` : `৳${amount}`;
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
  selectionVersion,
  disabled = false,
  onOrderPlaced,
}: CheckoutSelection & {
  selectionVersion?: string;
  disabled?: boolean;
  onOrderPlaced?: (order: PlacedOrder) => void;
}) {
  const [listChoice, setListChoice] = useState<"KEEP" | "CLEAR">("KEEP");
  const [serverQuote, setServerQuote] = useState<ServerQuote | null>(null);
  const selection = { shopId, items, sourceGroceryListId };
  const selectionKey = JSON.stringify({ ...selection, selectionVersion });
  const quote =
    serverQuote?.selectionKey === selectionKey ? serverQuote.result : null;
  const requiresOverBudgetConfirmation = quote
    ? (quote.budget.requiresConfirmation ?? quote.budget.isOverBudget)
    : false;
  const queryClient = useQueryClient();
  const preflight = useMutation({
    mutationFn: async (currentSelection: CheckoutSelection) => ({
      selectionKey: JSON.stringify({ ...currentSelection, selectionVersion }),
      result: await apiRequest<PreflightResult>("/orders/preflight", {
        method: "POST",
        body: JSON.stringify(currentSelection),
      }),
    }),
    onSuccess: setServerQuote,
    onError: (error) =>
      notify.error(error, "Could not calculate the current order total."),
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
          confirmOverBudget: requiresOverBudgetConfirmation,
        }),
      }),
    onMutate: () => notify.loading("Placing your order..."),
    onSuccess: async ({ order }, _variables, loadingToastId) => {
      onOrderPlaced?.(order);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["budget"] }),
        queryClient.invalidateQueries({ queryKey: ["groceryLists"] }),
        queryClient.invalidateQueries({ queryKey: ["groceryList"] }),
      ]);
      if (loadingToastId === undefined) {
        notify.success("Order placed successfully.");
      } else {
        notify.update(loadingToastId, "Order placed successfully.", "success");
      }
    },
    onError: (error, _variables, loadingToastId) => {
      const isBudgetConflict =
        (error instanceof ApiRequestError && error.status === 409) ||
        (error instanceof Error && error.message.includes("monthly budget"));
      if (isBudgetConflict && error instanceof Error && error.message.includes("monthly budget")) {
        setServerQuote(null);
        preflight.mutate(selection);
        const message =
          "Your budget changed. Review the updated total before continuing.";
        if (loadingToastId === undefined) notify.warning(message);
        else notify.update(loadingToastId, message, "warning");
        return;
      }
      const message = getFriendlyErrorMessage(
        error,
        "Could not place your order. Please try again.",
      );
      if (loadingToastId === undefined) notify.error(error, message);
      else notify.update(loadingToastId, message, "error");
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
      {quote && (
        <div className="mt-4 rounded-lg bg-slate-100 p-4" aria-live="polite">
          <p>
            Server-calculated estimate: <strong>৳{quote.total}</strong>
          </p>
          {quote.budget.budgetConfigured && (
            <p className="mt-1 text-sm text-slate-700">
              Monthly budget remaining after this order:{" "}
              {formatSignedCurrency(quote.budget.remainingAfterEstimate)}
            </p>
          )}
          {requiresOverBudgetConfirmation && (
            <p className="mt-2 text-sm font-medium text-amber-900" role="alert">
              This order is over your monthly budget. Choosing the button below
              confirms you want to proceed.
            </p>
          )}
        </div>
      )}
      {place.data ? (
        <p className="mt-4 text-sm text-emerald-800">
          <Link
            className="font-semibold underline"
            href={`/customer/orders/${place.data.order.id}`}
          >
            View order details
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
            : requiresOverBudgetConfirmation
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
