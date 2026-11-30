"use client";

import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { ShopContextPicker } from "@/components/shop-context-picker";
import { useShopContext } from "@/hooks/use-shop-context";

export default function ShopDashboardPage() {
  const { shops, shopId, setShopId, isLoading, isError, error, retry } = useShopContext();
  return <DashboardShell role={["SHOP_OWNER", "SHOP_STAFF"]} title="Shop dashboard">
    <Card className="mb-5">
      <ShopContextPicker shops={shops} shopId={shopId} onChange={setShopId} isLoading={isLoading} error={isError ? error?.message ?? "Could not load shop access." : undefined} onRetry={retry} />
    </Card>
    <div className="grid gap-4 md:grid-cols-3">
      <Card><h2 className="font-semibold">Catalogue</h2><p className="mt-2 text-sm text-slate-600">Manage categories and products.</p><a className="mt-4 inline-flex min-h-11 items-center font-semibold underline" href="/shop/catalogue">Open catalogue</a></Card>
      <Card><h2 className="font-semibold">Orders</h2><p className="mt-2 text-sm text-slate-600">Review and prepare incoming orders.</p><a className="mt-4 inline-flex min-h-11 items-center font-semibold underline" href="/shop/orders">Open orders</a></Card>
      <Card><h2 className="font-semibold">Pickup</h2><p className="mt-2 text-sm text-slate-600">Verify QR or use Order ID fallback.</p><a className="mt-4 inline-flex min-h-11 items-center font-semibold underline" href="/shop/pickup">Verify pickup</a></Card>
    </div>
  </DashboardShell>;
}
