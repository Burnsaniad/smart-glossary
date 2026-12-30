"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/toast";
import type { Shop } from "@/lib/types";
import { useState } from "react";
import Link from "next/link";

export function PendingShops() {
  const queryClient = useQueryClient();
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const pending = useQuery({
    queryKey: ["pendingShops"],
    queryFn: () =>
      apiRequest<{ shops: Shop[] }>("/admin/shops/pending"),
  });
  const decide = useMutation({
    mutationFn: ({
      shopId,
      action,
      reason,
    }: {
      shopId: string;
      action: "approve" | "reject";
      reason?: string;
    }) =>
      apiRequest<{ shop: Shop }>(
        `/admin/shops/${shopId}/${action}`,
        {
          method: "PATCH",
          ...(reason ? { body: JSON.stringify({ reason }) } : {}),
        },
      ),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["pendingShops"] });
      notify.success(
        variables.action === "approve"
          ? "Shop approved."
          : "Shop application rejected.",
      );
    },
    onError: (error) =>
      notify.error(error, "Could not update the shop application."),
  });

  return (
    <>
      {pending.isLoading && <LoadingState />}
      {pending.isError && (
        <ErrorState message="Could not load pending shops." />
      )}
      {pending.data?.shops.length === 0 && (
        <p className="text-sm text-slate-600">No pending applications.</p>
      )}
      <div className="grid gap-4">
        {pending.data?.shops.map((shop) => (
          <Card key={shop.id}>
            <h2 className="font-semibold">{shop.name}</h2>
            <p className="mt-1 text-sm text-slate-600">{shop.address}</p>
            <div className="mt-4 flex gap-2">
              <Link
                href={`/admin/shop-applications/${shop.id}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-200 px-4 text-sm font-semibold text-emerald-900"
              >
                View details
              </Link>
              <Button
                disabled={decide.isPending}
                onClick={() =>
                  decide.mutate({ shopId: shop.id, action: "approve" })
                }
              >
                Approve
              </Button>
              <Button
                variant="danger"
                disabled={decide.isPending}
                onClick={() => {
                  setRejectingId(shop.id);
                  setRejectionReason("");
                }}
              >
                Reject
              </Button>
            </div>
            {rejectingId === shop.id && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4">
                <label className="grid gap-2 text-sm font-semibold text-red-900" htmlFor={`reject-${shop.id}`}>
                  Rejection reason
                  <textarea
                    id={`reject-${shop.id}`}
                    value={rejectionReason}
                    onChange={(event) => setRejectionReason(event.target.value)}
                    minLength={10}
                    maxLength={1000}
                    className="min-h-24 rounded-lg border border-red-300 bg-white px-3 py-2 text-sm"
                  />
                </label>
                <div className="mt-3 flex gap-2">
                  <Button
                    variant="danger"
                    disabled={decide.isPending || rejectionReason.trim().length < 10}
                    onClick={() => decide.mutate({ shopId: shop.id, action: "reject", reason: rejectionReason.trim() })}
                  >
                    Confirm rejection
                  </Button>
                  <Button variant="secondary" onClick={() => setRejectingId(null)}>Cancel</Button>
                </div>
              </div>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
