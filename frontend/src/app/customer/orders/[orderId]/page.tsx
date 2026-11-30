"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import type { CustomerOrder } from "@/lib/types";

function CustomerOrderContent() {
  const { orderId } = useParams<{ orderId: string }>();
  const order = useQuery({ queryKey: ["order", orderId], queryFn: () => apiRequest<{ order: CustomerOrder }>(`/orders/${orderId}`) });
  const qr = useQuery({ queryKey: ["qr", orderId], enabled: Boolean(orderId), queryFn: () => apiRequest<{ qrPickup: { qrCodeDataUrl?: string; issuedAt: string; expiresAt: string } | null }>(`/orders/${orderId}/qr`) });
  return <DashboardShell role="CUSTOMER" title="Order details">
    {order.isLoading && <LoadingState />}
    {order.isError && <ErrorState message="Could not load order." />}
    {order.data?.order && <div className="grid gap-4 md:grid-cols-2">
      <Card><h2 className="font-semibold">Status</h2><p className="mt-2">{order.data.order.status.replaceAll("_", " ")}</p><p className="mt-3 text-sm text-slate-600">Total £{order.data.order.total}</p></Card>
      <Card><h2 className="font-semibold">Pickup QR</h2>{qr.data?.qrPickup ? <><div className="mt-3 rounded-lg bg-slate-100 p-3 text-sm">Presented from the server-issued QR token. Use the in-store scanner.</div><p className="mt-2 text-xs text-slate-500">Expires {new Date(qr.data.qrPickup.expiresAt).toLocaleString()}</p></> : <p className="mt-2 text-sm text-slate-600">No active QR available.</p>}</Card>
    </div>}
  </DashboardShell>;
}

export default function CustomerOrderPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <CustomerOrderContent />
    </Suspense>
  );
}
