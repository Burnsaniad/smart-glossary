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
import { notify } from "@/lib/toast";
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
      notify.success("Shop application submitted.");
      setSubmitted(true);
    } catch (requestError) {
      notify.error(requestError, "Shop registration failed. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <DashboardShell role="CUSTOMER" title="Register your shop">
      <Card className="p-5 sm:p-7 lg:p-8">
        <div className="mb-7 border-b border-emerald-100 pb-6">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
            Shop application
          </p>
          <h2 className="mt-2 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
            Tell us about your shop
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Submit your shop details for admin approval. You can manage the
            shop after your application is submitted.
          </p>
        </div>
        {error && (
          <div className="mb-5">
            <ErrorState message={error} />
          </div>
        )}
        {submitted ? (
          <p
            className="max-w-3xl rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm leading-6 text-emerald-900"
            role="status"
          >
            Your shop has been submitted for admin approval. Redirecting to the
            Shop Owner dashboard…
          </p>
        ) : (
          <form
            className="grid max-w-3xl gap-5 sm:grid-cols-2"
            onSubmit={submit}
          >
            <label
              className="grid gap-2 text-sm font-semibold text-slate-700"
              htmlFor="shop-name"
            >
              <span>Shop name</span>
              <Input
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
              className="grid gap-2 text-sm font-semibold text-slate-700"
              htmlFor="shop-phone"
            >
              <span>
                Phone{" "}
                <span className="font-normal text-slate-500">(optional)</span>
              </span>
              <Input
                id="shop-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                maxLength={30}
                disabled={pending}
              />
            </label>
            <label
              className="grid gap-2 text-sm font-semibold text-slate-700 sm:col-span-2"
              htmlFor="shop-address"
            >
              <span>Address</span>
              <Input
                id="shop-address"
                name="address"
                autoComplete="street-address"
                minLength={5}
                maxLength={300}
                required
                disabled={pending}
              />
            </label>
            <div className="sm:col-span-2">
              <Button
                className="w-full sm:w-auto"
                type="submit"
                disabled={pending}
              >
                {pending ? "Submitting…" : "Submit for approval"}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </DashboardShell>
  );
}
