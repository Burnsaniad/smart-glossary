"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { DashboardShell } from "@/components/dashboard-shell";
import { ShopContextPicker } from "@/components/shop-context-picker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState, LoadingState } from "@/components/ui/status";
import { useShopContext } from "@/hooks/use-shop-context";
import { apiRequest } from "@/lib/api";
import type { Shop } from "@/lib/types";

export default function ShopProfilePage() {
  const { user, shops, selectedShop, shopId, setShopId, isLoading, isError, error, retry } =
    useShopContext();
  const queryClient = useQueryClient();
  const [validationError, setValidationError] = useState("");
  const update = useMutation({
    mutationFn: (input: { name: string; address: string; phone: string | null }) =>
      apiRequest<{ shop: Shop }>(`/shops/${shopId}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["myShops", user?.id] });
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError("");
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const address = String(form.get("address") ?? "").trim();
    const phone = String(form.get("phone") ?? "").trim();

    if (name.length < 2) {
      setValidationError("Shop name must contain at least 2 non-whitespace characters.");
      return;
    }
    if (address.length < 5) {
      setValidationError("Address must contain at least 5 non-whitespace characters.");
      return;
    }

    update.mutate({ name, address, phone: phone || null });
  }

  return (
    <DashboardShell role="SHOP_OWNER" title="Shop profile">
      <Card className="mb-5">
        <ShopContextPicker
          shops={shops}
          shopId={shopId}
          onChange={setShopId}
          isLoading={isLoading}
          error={isError ? error?.message ?? "Could not load your shops." : undefined}
          onRetry={retry}
        />
      </Card>
      {isLoading && <LoadingState />}
      {isError && <ErrorState message={error?.message ?? "Could not load your shops."} />}
      {validationError && <ErrorState message={validationError} />}
      {update.isError && <ErrorState message={update.error.message} />}
      {update.isSuccess && (
        <p
          className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
          role="status"
        >
          Shop profile updated.
        </p>
      )}
      {selectedShop && (
        <Card>
          <form
            key={shopId}
            className="space-y-4"
            onSubmit={submit}
          >
            <label
              className="block text-sm font-medium text-slate-800"
              htmlFor="shop-name"
            >
              Shop name
              <Input
                className="mt-2 w-full"
                id="shop-name"
                name="name"
                minLength={2}
                maxLength={150}
                defaultValue={selectedShop.name}
                required
                disabled={update.isPending}
              />
            </label>
            <label
              className="block text-sm font-medium text-slate-800"
              htmlFor="shop-address"
            >
              Address
              <Input
                className="mt-2 w-full"
                id="shop-address"
                name="address"
                minLength={5}
                maxLength={300}
                defaultValue={selectedShop.address}
                required
                disabled={update.isPending}
              />
            </label>
            <label
              className="block text-sm font-medium text-slate-800"
              htmlFor="shop-phone"
            >
              Phone <span className="font-normal text-slate-500">(optional)</span>
              <Input
                className="mt-2 w-full"
                id="shop-phone"
                name="phone"
                type="tel"
                maxLength={30}
                defaultValue={selectedShop.phone ?? ""}
                disabled={update.isPending}
              />
            </label>
            <Button type="submit" disabled={update.isPending}>
              {update.isPending ? "Saving..." : "Save shop profile"}
            </Button>
          </form>
        </Card>
      )}
    </DashboardShell>
  );
}
