"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useShopContext } from "@/hooks/use-shop-context";
import { DashboardShell } from "@/components/dashboard-shell";
import { ShopContextPicker } from "@/components/shop-context-picker";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/toast";

interface StaffMembership {
  id: string;
  joinedAt: string;
  user: { id: string; name: string; email: string; status: string };
}

export default function ShopStaffPage() {
  const { shops, shopId, setShopId, isLoading: shopsLoading, isError: shopsError, error: shopsQueryError, retry } = useShopContext();
  const [email, setEmail] = useState("");
  const queryClient = useQueryClient();
  const staff = useQuery({
    queryKey: ["shopStaff", shopId],
    enabled: Boolean(shopId),
    queryFn: () => apiRequest<{ staff: StaffMembership[] }>(`/shops/${shopId}/staff`),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["shopStaff", shopId] });
  const assign = useMutation({
    mutationFn: () => apiRequest(`/shops/${shopId}/staff`, { method: "POST", body: JSON.stringify({ email }) }),
    onSuccess: async () => {
      setEmail("");
      await refresh();
      notify.success("Staff member assigned.");
    },
    onError: (error) => notify.error(error, "Could not assign staff access."),
  });
  const remove = useMutation({
    mutationFn: (staffUserId: string) => apiRequest(`/shops/${shopId}/staff/${staffUserId}`, { method: "DELETE" }),
    onSuccess: async () => {
      await refresh();
      notify.success("Staff access removed.");
    },
    onError: (error) => notify.error(error, "Could not remove staff access."),
  });

  return (
    <DashboardShell role="SHOP_OWNER" title="Staff management">
      <Card className="mb-5">
        <ShopContextPicker shops={shops} shopId={shopId} onChange={setShopId} isLoading={shopsLoading} error={shopsError ? shopsQueryError?.message ?? "Could not load shop access." : undefined} onRetry={retry} />
        <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={(event) => {
          event.preventDefault();
          assign.mutate();
        }}>
          <label className="text-sm font-medium">
            Existing account email
            <Input className="mt-1 w-full min-w-64" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <Button type="submit" disabled={!shopId || !email || assign.isPending}>{assign.isPending ? "Assigning..." : "Assign staff"}</Button>
        </form>
      </Card>
      {staff.isLoading && <LoadingState />}
      {staff.isError && <ErrorState message={staff.error.message} />}
      {staff.data?.staff.length === 0 && <p className="text-sm text-slate-600">No staff members are assigned to this shop.</p>}
      <div className="grid gap-3">
        {staff.data?.staff.map((membership) => (
          <Card key={membership.id}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="font-semibold">{membership.user.name}</h2><p className="text-sm text-slate-600">{membership.user.email} · {membership.user.status.toLowerCase()}</p></div>
              <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate(membership.user.id)}>Remove staff access</Button>
            </div>
          </Card>
        ))}
      </div>
    </DashboardShell>
  );
}
