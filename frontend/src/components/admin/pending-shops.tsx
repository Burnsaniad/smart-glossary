"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/toast";
import type { Shop } from "@/lib/types";

export function PendingShops() {
  const queryClient = useQueryClient();
  const pending = useQuery({
    queryKey: ["pendingShops"],
    queryFn: () =>
      apiRequest<{ shops: Shop[] }>("/admin/shops/pending"),
  });
  const decide = useMutation({
    mutationFn: ({
      shopId,
      action,
    }: {
      shopId: string;
      action: "approve" | "reject";
    }) =>
      apiRequest<{ shop: Shop }>(
        `/admin/shops/${shopId}/${action}`,
        { method: "PATCH" },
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
                onClick={() =>
                  decide.mutate({ shopId: shop.id, action: "reject" })
                }
              >
                Reject
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
