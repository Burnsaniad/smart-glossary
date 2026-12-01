import { DashboardShell } from "@/components/dashboard-shell";
import { CustomerOrdersList } from "@/components/customer/customer-orders-list";

export default function CustomerOrdersPage() {
  return (
    <DashboardShell role="CUSTOMER" title="My orders">
      <CustomerOrdersList />
    </DashboardShell>
  );
}
