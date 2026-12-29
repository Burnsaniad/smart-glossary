"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import type { Shop } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { notify } from "@/lib/toast";
import Image from "next/image";

export default function ShopApplicationDetailPage() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [showReject, setShowReject] = useState(false);
  const [reason, setReason] = useState("");
  const application = useQuery({
    queryKey: ["shopApplication", params.id],
    queryFn: () =>
      apiRequest<{ shop: Shop }>(`/admin/shops/${params.id}/application`),
  });
  const decide = useMutation({
    mutationFn: (action: "approve" | "reject") =>
      apiRequest<{ shop: Shop }>(`/admin/shops/${params.id}/${action}`, {
        method: "PATCH",
        ...(action === "reject" ? { body: JSON.stringify({ reason: reason.trim() }) } : {}),
      }),
    onSuccess: async (_data, action) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["shopApplication", params.id] }),
        queryClient.invalidateQueries({ queryKey: ["pendingShops"] }),
        queryClient.invalidateQueries({ queryKey: ["registeredShops"] }),
      ]);
      setShowReject(false);
      setReason("");
      notify.success(action === "approve" ? "Shop application approved." : "Shop application rejected.");
    },
    onError: (error) =>
      notify.error(error, "Could not update the shop application."),
  });

  return (
    <DashboardShell role="ADMIN" title="Shop application details">
      {application.isLoading && <LoadingState label="Loading application" />}
      {application.isError && <ErrorState message="Could not load this shop application." />}
      {application.data?.shop && (
        <Card className="max-w-4xl p-5 sm:p-7">
          <div className="grid gap-5 sm:grid-cols-2">
            <div><p className="text-xs font-bold uppercase text-slate-500">Shop</p><h2 className="mt-1 text-xl font-bold">{application.data.shop.name}</h2></div>
            <div><p className="text-xs font-bold uppercase text-slate-500">Status</p><p className="mt-1 font-semibold">{application.data.shop.status}</p></div>
            {application.data.shop.logoUrl && (
              <div><p className="text-xs font-bold uppercase text-slate-500">Logo</p><Image src={application.data.shop.logoUrl} alt={`${application.data.shop.name} logo`} width={96} height={96} unoptimized className="mt-2 h-24 w-24 rounded-2xl border border-slate-200 object-cover" /></div>
            )}
            {application.data.shop.coverImageUrl && (
              <div><p className="text-xs font-bold uppercase text-slate-500">Cover image</p><Image src={application.data.shop.coverImageUrl} alt={`${application.data.shop.name} cover`} width={640} height={320} unoptimized className="mt-2 h-40 w-full rounded-xl border border-slate-200 object-cover" /></div>
            )}
            <div><p className="text-xs font-bold uppercase text-slate-500">Description</p><p className="mt-1 text-sm leading-6">{application.data.shop.description || "Not provided"}</p></div>
            <div><p className="text-xs font-bold uppercase text-slate-500">Category</p><p className="mt-1 text-sm">{application.data.shop.businessCategory || "Not provided"}</p></div>
            <div><p className="text-xs font-bold uppercase text-slate-500">Address</p><p className="mt-1 text-sm">{application.data.shop.address}</p></div>
            <div><p className="text-xs font-bold uppercase text-slate-500">Location</p><p className="mt-1 text-sm">{[application.data.shop.area, application.data.shop.district, application.data.shop.division, application.data.shop.country, application.data.shop.postalCode].filter(Boolean).join(", ") || "Not provided"}</p></div>
            <div><p className="text-xs font-bold uppercase text-slate-500">Contact</p><p className="mt-1 text-sm">{application.data.shop.phone || "Not provided"}{application.data.shop.alternativePhone ? ` · Alt: ${application.data.shop.alternativePhone}` : ""}{application.data.shop.email ? ` · ${application.data.shop.email}` : ""}{application.data.shop.website ? ` · ${application.data.shop.website}` : ""}</p></div>
            <div><p className="text-xs font-bold uppercase text-slate-500">Business registration</p><p className="mt-1 text-sm">{application.data.shop.businessRegistrationNumber || "Not provided"}</p></div>
            <div><p className="text-xs font-bold uppercase text-slate-500">Operations</p><p className="mt-1 text-sm">{application.data.shop.openingTime || "--"} – {application.data.shop.closingTime || "--"} · {application.data.shop.operatingDays?.join(", ") || "Days not specified"} · Pickup: {application.data.shop.pickupAvailable ? "Available" : "Unavailable"}</p></div>
            {application.data.shop.owner && (
              <div className="sm:col-span-2"><p className="text-xs font-bold uppercase text-slate-500">Applicant</p><p className="mt-1 text-sm">{application.data.shop.owner.name} · {application.data.shop.owner.email}{application.data.shop.owner.phone ? ` · ${application.data.shop.owner.phone}` : ""}</p></div>
            )}
            {application.data.shop.additionalNotes && (
              <div className="sm:col-span-2"><p className="text-xs font-bold uppercase text-slate-500">Additional notes</p><p className="mt-1 text-sm">{application.data.shop.additionalNotes}</p></div>
            )}
            {(application.data.shop.businessLicenseUrl || application.data.shop.identityDocumentUrl) && (
              <div className="sm:col-span-2">
                <p className="text-xs font-bold uppercase text-slate-500">Private verification documents</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {application.data.shop.businessLicenseUrl && <a href={application.data.shop.businessLicenseUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 text-sm font-semibold">Open business license</a>}
                  {application.data.shop.identityDocumentUrl && <a href={application.data.shop.identityDocumentUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 text-sm font-semibold">Open identity document</a>}
                </div>
              </div>
            )}
            <div className="sm:col-span-2"><p className="text-xs font-bold uppercase text-slate-500">Submitted</p><p className="mt-1 text-sm">{application.data.shop.createdAt ? new Date(application.data.shop.createdAt).toLocaleString() : "Unknown"}</p></div>
            {application.data.shop.reviewedAt && (
              <div className="sm:col-span-2"><p className="text-xs font-bold uppercase text-slate-500">Reviewed</p><p className="mt-1 text-sm">{new Date(application.data.shop.reviewedAt).toLocaleString()}{application.data.shop.reviewedBy ? ` · ${application.data.shop.reviewedBy.name}` : ""}</p></div>
            )}
            {application.data.shop.rejectionReason && (
              <div className="sm:col-span-2 rounded-lg border border-red-200 bg-red-50 p-3"><p className="text-xs font-bold uppercase text-red-700">Rejection reason</p><p className="mt-1 text-sm text-red-900">{application.data.shop.rejectionReason}</p></div>
            )}
          </div>
          {application.data.shop.status === "PENDING" && (
            <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-200 pt-5">
              <Button
                disabled={decide.isPending}
                onClick={() => decide.mutate("approve")}
              >
                Approve application
              </Button>
              <Button
                variant="danger"
                disabled={decide.isPending}
                onClick={() => {
                  setReason("");
                  setShowReject(true);
                }}
              >
                Reject application
              </Button>
            </div>
          )}
          {showReject && (
            <div
              className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="rejection-dialog-title"
            >
              <div className="w-full max-w-lg rounded-2xl border border-white/80 bg-white p-5 shadow-2xl sm:p-6">
                <h2 id="rejection-dialog-title" className="text-lg font-bold text-slate-950">
                  Reject shop application
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Provide clear feedback so the applicant knows what to correct.
                </p>
                <label className="mt-4 grid gap-2 text-sm font-semibold text-slate-700" htmlFor="rejection-reason">
                  Rejection reason
                  <textarea
                    id="rejection-reason"
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    minLength={10}
                    maxLength={1000}
                    required
                    className="min-h-32 rounded-xl border border-red-200 px-3 py-2 text-sm"
                  />
                </label>
                <div className="mt-5 flex justify-end gap-2">
                  <Button variant="secondary" onClick={() => setShowReject(false)}>Cancel</Button>
                  <Button
                    variant="danger"
                    disabled={decide.isPending || reason.trim().length < 10}
                    onClick={() => decide.mutate("reject")}
                  >
                    {decide.isPending ? "Submitting…" : "Confirm rejection"}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </Card>
      )}
    </DashboardShell>
  );
}
