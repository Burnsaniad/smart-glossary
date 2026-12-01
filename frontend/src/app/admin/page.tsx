import { DashboardShell } from "@/components/dashboard-shell";
import { PendingShops } from "@/components/admin/pending-shops";

export default function AdminPage() {
  return (
    <DashboardShell role="ADMIN" title="Shop approvals">
      <PendingShops />
    </DashboardShell>
  );
}
