import { DashboardShell } from "@/components/dashboard-shell";
import { BudgetEditor } from "@/components/customer/budget-editor";

export default function CustomerBudgetPage() {
  return (
    <DashboardShell role="CUSTOMER" title="Monthly budget">
      <BudgetEditor />
    </DashboardShell>
  );
}
