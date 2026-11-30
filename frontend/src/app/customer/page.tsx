"use client";

import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import type { Shop } from "@/lib/types";

export default function CustomerShopsPage() {
  const shops = useQuery({
    queryKey: ["shops"],
    queryFn: () => apiRequest<{ shops: Shop[] }>("/shops"),
  });
  return (
    <DashboardShell role="CUSTOMER" title="Approved shops">
      {shops.isLoading && <LoadingState />}
      {shops.isError && <ErrorState message="Could not load shops." />}
      {shops.data?.shops.length === 0 && <p className="text-sm text-slate-600">No approved shops are available.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {shops.data?.shops.map((shop) => (
          <Card key={shop.id}>
            <h2 className="font-semibold">{shop.name}</h2>
            <p className="mt-1 text-sm text-slate-600">{shop.address}</p>
            <a href={`/customer/shops/${shop.id}`} className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
              Browse catalogue
            </a>
          </Card>
        ))}
      </div>
    </DashboardShell>
  );
}
