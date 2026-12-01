import { DashboardShell } from "@/components/dashboard-shell";
import { GroceryListManager } from "@/components/customer/grocery-list-manager";

export default function CustomerListsPage() {
  return (
    <DashboardShell role="CUSTOMER" title="Grocery lists">
      <GroceryListManager />
    </DashboardShell>
  );
}
