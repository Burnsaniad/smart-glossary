import { DashboardShell } from "@/components/dashboard-shell";
import { PendingShops } from "@/components/admin/pending-shops";
import { RegisteredShops } from "@/components/admin/registered-shops";

export default function AdminPage() {
  return (
    <DashboardShell role="ADMIN" title="Registered shops">
      <div className="space-y-8">
        <section aria-labelledby="registered-shops-heading">
          <h2 id="registered-shops-heading" className="mb-3 text-lg font-bold text-slate-950">
            Registered shops
          </h2>
          <RegisteredShops />
        </section>
        <section aria-labelledby="pending-shops-heading">
          <h2 id="pending-shops-heading" className="mb-3 text-lg font-bold text-slate-950">
            Pending applications
          </h2>
          <PendingShops />
        </section>
      </div>
    </DashboardShell>
  );
}
