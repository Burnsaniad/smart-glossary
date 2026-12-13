import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import Link from "next/link";
import { ShopDashboardContext } from "@/components/shop/shop-dashboard-context";

export const instant = false;

export default function ShopDashboardPage() {
  return (
    <DashboardShell role={["SHOP_OWNER", "SHOP_STAFF"]} title="Shop dashboard">
      <ShopDashboardContext />
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <h2 className="font-semibold">Catalogue</h2>
          <p className="mt-2 text-sm text-slate-600">
            Manage categories and products.
          </p>
          <Link
            className="mt-4 inline-flex min-h-11 items-center font-semibold underline"
            href="/shop/catalogue"
          >
            Open catalogue
          </Link>
        </Card>
        <Card>
          <h2 className="font-semibold">Orders</h2>
          <p className="mt-2 text-sm text-slate-600">
            Review and prepare incoming orders.
          </p>
          <Link
            className="mt-4 inline-flex min-h-11 items-center font-semibold underline"
            href="/shop/orders"
          >
            Open orders
          </Link>
        </Card>
        <Card>
          <h2 className="font-semibold">Pickup</h2>
          <p className="mt-2 text-sm text-slate-600">
            Verify QR or use Order ID fallback.
          </p>
          <Link
            className="mt-4 inline-flex min-h-11 items-center font-semibold underline"
            href="/shop/pickup"
          >
            Verify pickup
          </Link>
        </Card>
      </div>
    </DashboardShell>
  );
}
