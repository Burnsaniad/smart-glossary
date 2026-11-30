"use client";

import { useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { useAuth } from "@/hooks/use-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";

export default function ShopPickupPage() {
  const { user } = useAuth();
  const [shopId, setShopId] = useState(() =>
    typeof window === "undefined" ? "" : (localStorage.getItem("smart-grocery-shop-id") ?? ""),
  );
  const [orderId, setOrderId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [verifiedOrderId, setVerifiedOrderId] = useState("");

  async function verify(body: { token?: string; orderId?: string }) {
    setError(""); setMessage("");
    try {
      const data = await apiRequest<{ verified: boolean; orderId: string }>(`/shops/${shopId}/qr/verify`, { method: "POST", body: JSON.stringify(body) });
      setVerifiedOrderId(data.orderId);
      setMessage("QR pickup verified. Cash payment may now be confirmed.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Verification failed.");
    }
  }

  async function startCamera() {
    setError("");
    if (!shopId) { setError("Enter the shop ID first."); return; }
    const scanner = new Html5Qrcode("qr-reader");
    try {
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => { void scanner.stop().then(() => verify({ token: decodedText })).catch(() => undefined); },
        () => undefined,
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Camera access could not start.");
    }
  }

  async function confirmPayment() {
    setError(""); setMessage("");
    try {
      await apiRequest(`/shops/${shopId}/orders/${verifiedOrderId}/payment/confirm`, { method: "POST" });
      setMessage("Cash payment confirmed. Order completed.");
      setVerifiedOrderId("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Payment confirmation failed.");
    }
  }

  const role = user?.role === "SHOP_STAFF" ? "SHOP_STAFF" : "SHOP_OWNER";
  return <DashboardShell role={role} title="Pickup verification">
    <Card>
      <label className="block text-sm font-medium">Shop ID<Input className="mt-1" value={shopId} onChange={(event) => setShopId(event.target.value)} /></label>
      {error && <div className="mt-4"><ErrorState message={error} /></div>}
      {message && <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{message}</p>}
      <div id="qr-reader" className="mx-auto mt-5 max-w-md" aria-label="QR camera scanner" />
      <Button className="mt-4" onClick={startCamera}>Start camera</Button>
      <div className="mt-6 border-t border-slate-200 pt-5">
        <h2 className="font-semibold">Manual Order ID fallback</h2>
        <div className="mt-3 flex flex-wrap gap-3"><Input className="max-w-md" value={orderId} onChange={(event) => setOrderId(event.target.value)} placeholder="Order ID" /><Button onClick={() => verify({ orderId })} disabled={!orderId}>Verify Order</Button></div>
      </div>
      {verifiedOrderId && <div className="mt-6 border-t border-slate-200 pt-5"><p className="mb-3 text-sm">Verified order: <strong className="font-mono">{verifiedOrderId}</strong></p><Button onClick={confirmPayment}>Confirm cash payment</Button></div>}
    </Card>
  </DashboardShell>;
}
