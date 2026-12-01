import { DashboardShell } from "@/components/dashboard-shell";
import { ProfileEditor } from "@/components/profile/profile-editor";

export default function ProfilePage() {
  return (
    <DashboardShell
      role={["CUSTOMER", "SHOP_OWNER", "SHOP_STAFF", "ADMIN"]}
      title="Personal profile"
    >
      <ProfileEditor />
    </DashboardShell>
  );
}
