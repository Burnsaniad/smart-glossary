import { DashboardShell } from "@/components/dashboard-shell";
import { ShopDashboardView } from "@/components/shop/shop-dashboard-view";

export const instant = false;

export default function ShopDashboardPage() {
  return (
    <DashboardShell role={["SHOP_OWNER", "SHOP_STAFF"]} title="Shop dashboard">
      <ShopDashboardView />
    </DashboardShell>
  );
}
