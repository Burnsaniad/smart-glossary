import { DashboardShell } from "@/components/dashboard-shell";
import { NotificationList } from "@/components/customer/notification-list";

export default function CustomerNotificationsPage() {
  return (
    <DashboardShell role="CUSTOMER" title="Notifications">
      <NotificationList />
    </DashboardShell>
  );
}
