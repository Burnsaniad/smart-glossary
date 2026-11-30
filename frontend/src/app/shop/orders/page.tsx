"use client";

import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import type { CustomerOrder } from "@/lib/types";

export default function ShopOrdersPage() {
  const { user } = useAuth();
  const [shopId, setShopId] = useState(() =>
    typeof window === "undefined" ? "" : (localStorage.getItem("smart-grocery-shop-id") ?? ""),
  );
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function load() {
    if (!shopId) return;
    setLoading(true); setError("");
    try { const data = await apiRequest<{ orders: CustomerOrder[] }>(`/shops/${shopId}/orders`); setOrders(data.orders); localStorage.setItem("smart-grocery-shop-id", shopId); }
    catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Could not load orders."); }
    finally { setLoading(false); }
  }
  async function transition(orderId: string, action: "accept" | "reject" | "prepare" | "ready") {
    setError("");
    try { await apiRequest<{ order: CustomerOrder }>(`/shops/${shopId}/orders/${orderId}/${action}`, { method: "PATCH" }); await load(); }
    catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Could not update order."); }
  }
  const role = user?.role === "SHOP_STAFF" ? "SHOP_STAFF" : "SHOP_OWNER";
  return <DashboardShell role={role} title="Shop orders">
    <Card className="mb-5">
      <label className="text-sm font-medium">Shop ID
        <input className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3" value={shopId} onChange={(event) => setShopId(event.target.value)} />
      </label>
      <Button className="mt-3" onClick={load} disabled={!shopId || loading}>Load orders</Button>
    </Card>
    {loading && <LoadingState />}
    {error && <ErrorState message={error} />}
    <div className="grid gap-4">{orders.map((order) => <Card key={order.id}>
      <div className="flex flex-wrap justify-between gap-3"><p className="font-mono text-xs">{order.id}</p><strong>{order.status.replaceAll("_", " ")}</strong></div>
      <p className="mt-2 text-sm text-slate-600">£{order.total}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {order.status === "PENDING" && <><Button onClick={() => transition(order.id, "accept")}>Accept</Button><Button variant="danger" onClick={() => transition(order.id, "reject")}>Reject</Button></>}
        {order.status === "ACCEPTED" && <Button onClick={() => transition(order.id, "prepare")}>Start preparation</Button>}
        {order.status === "PREPARING" && <Button onClick={() => transition(order.id, "ready")}>Mark ready</Button>}
      </div>
    </Card>)}</div>
  </DashboardShell>;
}
