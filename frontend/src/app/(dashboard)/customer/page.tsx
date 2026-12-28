import { DashboardShell } from "@/components/dashboard-shell";
import { CustomerAnalyticsDashboard } from "@/components/analytics/analytics-dashboard";

export default function CustomerDashboardPage() {
  return (
    <DashboardShell role="CUSTOMER" title="Shopping dashboard">
      <CustomerAnalyticsDashboard />
    </DashboardShell>
  );
}
