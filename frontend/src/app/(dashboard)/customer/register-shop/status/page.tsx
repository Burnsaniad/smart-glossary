"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import type { Shop } from "@/lib/types";

const statusStyles: Record<string, string> = {
  PENDING: "border-amber-200 bg-amber-50 text-amber-800",
  APPROVED: "border-emerald-200 bg-emerald-50 text-emerald-800",
  REJECTED: "border-red-200 bg-red-50 text-red-800",
};

export default function ShopApplicationStatusPage() {
  const application = useQuery({
    queryKey: ["myShopApplication"],
    queryFn: () => apiRequest<{ shop: Shop }>("/shops/my-application"),
  });

  return (
    <DashboardShell role={["CUSTOMER", "SHOP_OWNER"]} title="My shop application">
      {application.isLoading && <LoadingState label="Loading application" />}
      {application.isError && (
        <ErrorState message="You do not have a shop application yet." />
      )}
      {application.data?.shop && (
        <Card className="max-w-3xl p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Application</p>
              <h2 className="mt-1 text-xl font-bold text-slate-950">{application.data.shop.name}</h2>
            </div>
            <span className={`rounded-full border px-3 py-1 text-xs font-bold ${statusStyles[application.data.shop.status] ?? "border-slate-200 bg-slate-100 text-slate-700"}`}>
              {application.data.shop.status}
            </span>
          </div>
          <dl className="mt-5 grid gap-3 border-t border-emerald-100 pt-5 text-sm">
            <div><dt className="font-semibold text-slate-500">Application ID</dt><dd className="mt-1 break-all text-slate-900">{application.data.shop.id}</dd></div>
            {application.data.shop.createdAt && <div><dt className="font-semibold text-slate-500">Submitted</dt><dd className="mt-1 text-slate-900">{new Date(application.data.shop.createdAt).toLocaleString()}</dd></div>}
            {application.data.shop.reviewedAt && <div><dt className="font-semibold text-slate-500">Reviewed</dt><dd className="mt-1 text-slate-900">{new Date(application.data.shop.reviewedAt).toLocaleString()}{application.data.shop.reviewedBy ? ` · ${application.data.shop.reviewedBy.name}` : ""}</dd></div>}
            {application.data.shop.rejectionReason && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                <dt className="font-semibold text-red-800">Rejection reason</dt>
                <dd className="mt-1 text-red-900">{application.data.shop.rejectionReason}</dd>
              </div>
            )}
          </dl>
          {application.data.shop.status === "APPROVED" ? (
            <Link className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white" href="/shop">Open Shop Owner dashboard</Link>
          ) : application.data.shop.status === "REJECTED" ? (
            <Link className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-200 bg-white px-4 text-sm font-semibold text-emerald-950" href="/customer/register-shop">Resubmit application</Link>
          ) : (
            <p className="mt-5 text-sm text-slate-600">An administrator will review your information. This may take some time.</p>
          )}
        </Card>
      )}
    </DashboardShell>
  );
}
