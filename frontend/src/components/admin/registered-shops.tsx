"use client";

import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import type { Shop } from "@/lib/types";

const statusStyles: Record<string, string> = {
  PENDING: "border-amber-200 bg-amber-50 text-amber-800",
  APPROVED: "border-emerald-200 bg-emerald-50 text-emerald-800",
  REJECTED: "border-red-200 bg-red-50 text-red-800",
  SUSPENDED: "border-slate-300 bg-slate-100 text-slate-700",
};

export function RegisteredShops() {
  const shops = useQuery({
    queryKey: ["registeredShops"],
    queryFn: () => apiRequest<{ shops: Shop[] }>("/admin/shops"),
  });

  if (shops.isLoading) return <LoadingState label="Loading registered shops" />;
  if (shops.isError)
    return <ErrorState message="Could not load registered shops." />;
  if (shops.data?.shops.length === 0)
    return <p className="text-sm text-slate-600">No shops have been registered.</p>;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {shops.data?.shops.map((shop) => (
        <Card key={shop.id}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate font-semibold text-slate-950">{shop.name}</h3>
              <p className="mt-1 text-sm text-slate-600">{shop.address}</p>
            </div>
            <span
              className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-bold ${
                statusStyles[shop.status] ??
                "border-slate-300 bg-slate-100 text-slate-700"
              }`}
            >
              {shop.status}
            </span>
          </div>
          {shop.owner && (
            <dl className="mt-4 grid gap-2 border-t border-emerald-100 pt-3 text-sm">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Owner
                </dt>
                <dd className="mt-0.5 text-slate-800">{shop.owner.name}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Email
                </dt>
                <dd className="mt-0.5 break-all text-slate-800">{shop.owner.email}</dd>
              </div>
            </dl>
          )}
          {shop.phone && (
            <p className="mt-3 text-sm text-slate-600">Phone: {shop.phone}</p>
          )}
        </Card>
      ))}
    </div>
  );
}
