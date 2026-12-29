import { DashboardShell } from "@/components/dashboard-shell";
import { CustomerShops } from "@/components/customer/customer-shops";

export const instant = false;

export default function CustomerShopsPage() {
  return (
    <DashboardShell role="CUSTOMER" title="Approved shops">
      <CustomerShops />
    </DashboardShell>
  );
}
