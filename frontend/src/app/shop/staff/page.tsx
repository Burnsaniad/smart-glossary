"use client";

import { useState } from "react";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";

export default function ShopStaffPage() {
  const [shopId, setShopId] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function assign() {
    setError(""); setMessage("");
    try { await apiRequest(`/shops/${shopId}/staff`, { method: "POST", body: JSON.stringify({ email }) }); setMessage("Staff assigned."); }
    catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Could not assign staff."); }
  }
  return <DashboardShell role="SHOP_OWNER" title="Staff management"><Card>
    {error && <ErrorState message={error} />}{message && <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{message}</p>}
    <div className="grid gap-3 md:grid-cols-2"><label className="text-sm font-medium">Shop ID<Input className="mt-1" value={shopId} onChange={(event) => setShopId(event.target.value)} /></label><label className="text-sm font-medium">Existing account email<Input className="mt-1" type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label></div>
    <Button className="mt-4" onClick={assign} disabled={!shopId || !email}>Assign staff</Button>
  </Card></DashboardShell>;
}
