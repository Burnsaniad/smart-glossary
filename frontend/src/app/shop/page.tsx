"use client";

import { useAuth } from "@/hooks/use-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";

export default function ShopDashboardPage() {
  const { user } = useAuth();
  return <DashboardShell role={user?.role === "SHOP_STAFF" ? "SHOP_STAFF" : "SHOP_OWNER"} title="Shop dashboard">
    <div className="grid gap-4 md:grid-cols-3">
      <Card><h2 className="font-semibold">Catalogue</h2><p className="mt-2 text-sm text-slate-600">Manage categories and products.</p><a className="mt-4 inline-flex min-h-11 items-center font-semibold underline" href="/shop/catalogue">Open catalogue</a></Card>
      <Card><h2 className="font-semibold">Orders</h2><p className="mt-2 text-sm text-slate-600">Review and prepare incoming orders.</p><a className="mt-4 inline-flex min-h-11 items-center font-semibold underline" href="/shop/orders">Open orders</a></Card>
      <Card><h2 className="font-semibold">Pickup</h2><p className="mt-2 text-sm text-slate-600">Verify QR or use Order ID fallback.</p><a className="mt-4 inline-flex min-h-11 items-center font-semibold underline" href="/shop/pickup">Verify pickup</a></Card>
    </div>
  </DashboardShell>;
}
