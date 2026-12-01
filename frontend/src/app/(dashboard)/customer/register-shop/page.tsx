"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { DashboardShell } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import type { Shop } from "@/lib/types";

export default function RegisterShopPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!submitted) return;
    let active = true;
    const redirect = window.setTimeout(() => {
      void (async () => {
        await queryClient.invalidateQueries({
          queryKey: ["auth", "me"],
          refetchType: "active",
        });
        if (active) router.replace("/shop");
      })();
    }, 1200);
    return () => {
      active = false;
      window.clearTimeout(redirect);
    };
  }, [queryClient, router, submitted]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const address = String(form.get("address") ?? "").trim();
    const phone = String(form.get("phone") ?? "").trim();

    if (name.length < 2) {
      setError("Shop name must contain at least 2 non-whitespace characters.");
      return;
    }
    if (address.length < 5) {
      setError("Address must contain at least 5 non-whitespace characters.");
      return;
    }

    setPending(true);
    try {
      await apiRequest<{ shop: Shop }>("/shops", {
        method: "POST",
        body: JSON.stringify({
          name,
          address,
          ...(phone && { phone }),
        }),
      });
      setSubmitted(true);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Shop registration failed.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <DashboardShell role="CUSTOMER" title="Register your shop">
      <Card>
        <p className="mb-5 text-sm leading-6 text-slate-600">
          Submit your shop details for admin approval. You can manage the shop
          after your application is submitted.
        </p>
        {error && <ErrorState message={error} />}
        {submitted ? (
          <p
            className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900"
            role="status"
          >
            Your shop has been submitted for admin approval. Redirecting to the
            Shop Owner dashboard…
          </p>
        ) : (
          <form className="space-y-4" onSubmit={submit}>
            <label
              className="block text-sm font-medium text-slate-800"
              htmlFor="shop-name"
            >
              Shop name
              <Input
                className="mt-2 w-full"
                id="shop-name"
                name="name"
                autoComplete="organization"
                minLength={2}
                maxLength={150}
                required
                disabled={pending}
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
                autoComplete="street-address"
                minLength={5}
                maxLength={300}
                required
                disabled={pending}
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
                autoComplete="tel"
                maxLength={30}
                disabled={pending}
              />
            </label>
            <Button className="w-full sm:w-auto" type="submit" disabled={pending}>
              {pending ? "Submitting…" : "Submit for approval"}
            </Button>
          </form>
        )}
      </Card>
    </DashboardShell>
  );
}
