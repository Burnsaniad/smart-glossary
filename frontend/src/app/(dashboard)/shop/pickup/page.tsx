"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Html5Qrcode } from "html5-qrcode";
import { useShopContext } from "@/hooks/use-shop-context";
import { DashboardShell } from "@/components/dashboard-shell";
import { ShopContextPicker } from "@/components/shop-context-picker";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import { getFriendlyErrorMessage, notify } from "@/lib/toast";

export default function ShopPickupPage() {
  const { shops, shopId, setShopId, isLoading: shopsLoading, isError: shopsError, error: shopsQueryError, retry } = useShopContext();
  const queryClient = useQueryClient();
  const [orderId, setOrderId] = useState("");
  const [error, setError] = useState("");
  const [verifiedOrderId, setVerifiedOrderId] = useState("");
  const [verifiedTotal, setVerifiedTotal] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [verifyPending, setVerifyPending] = useState(false);
  const [paymentPending, setPaymentPending] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scanningRef = useRef(false);
  const verifyingRef = useRef(false);

  async function stopCamera() {
    const scanner = scannerRef.current;
    if (!scanner || !scanningRef.current) return;
    try {
      await scanner.stop();
      scanningRef.current = false;
      setScanning(false);
    } catch (requestError) {
      setError(requestError instanceof Error ? `Could not stop camera: ${requestError.message}` : "Could not stop camera.");
    }
  }

  useEffect(() => () => {
    const scanner = scannerRef.current;
    if (scanner && scanningRef.current) {
      void scanner.stop().then(() => {
        scanningRef.current = false;
      }).catch((stopError: unknown) => {
        console.error("Could not stop QR scanner on unmount", stopError);
      });
    }
  }, []);

  async function verify(body: { token?: string; orderId?: string }) {
    if (!shopId) {
      setError("Select your shop before verifying pickup.");
      return;
    }
    const normalizedBody = body.orderId !== undefined
      ? { orderId: body.orderId.trim() }
      : { token: body.token?.trim() };
    if (normalizedBody.orderId === "" || normalizedBody.token === "") {
      setError("Enter a valid order ID or scan a pickup QR.");
      return;
    }

    setError("");
    setVerifiedOrderId("");
    setVerifiedTotal(null);
    setVerifyPending(true);
    const loadingToastId = notify.loading("Verifying pickup...");
    try {
      const data = await apiRequest<{
        verified: boolean;
        orderId: string;
        orderTotal?: string;
      }>(`/shops/${shopId}/qr/verify`, {
        method: "POST",
        body: JSON.stringify(normalizedBody),
      });
      setVerifiedOrderId(data.orderId);
      setVerifiedTotal(data.orderTotal ?? null);
      notify.update(loadingToastId, "Pickup order verified.", "info");
    } catch (requestError) {
      const message = getFriendlyErrorMessage(requestError, "Pickup verification failed.");
      setError(message);
      notify.update(loadingToastId, message, "error");
    } finally {
      setVerifyPending(false);
    }
  }

  async function startCamera() {
    setError("");
    if (!shopId) {
      setError("Select your shop before starting the camera.");
      return;
    }
    if (scanningRef.current || verifyingRef.current) return;
    const scanner = scannerRef.current ?? new Html5Qrcode("qr-reader");
    scannerRef.current = scanner;
    try {
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        async (decodedText) => {
          if (verifyingRef.current) return;
          verifyingRef.current = true;
          setError("");
          try {
            if (scanningRef.current) {
              try {
                await scanner.stop();
              } catch (stopError) {
                console.error("Could not stop QR scanner after scan", stopError);
              } finally {
                scanningRef.current = false;
                setScanning(false);
              }
            }
            await verify({ token: decodedText });
          } finally {
            verifyingRef.current = false;
          }
        },
        () => undefined,
      );
      scanningRef.current = true;
      setScanning(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Camera access could not start.");
    }
  }

  async function confirmPayment() {
    if (!shopId || !verifiedOrderId) return;
    setError("");
    setPaymentPending(true);
    const loadingToastId = notify.loading("Confirming cash payment...");
    try {
      await apiRequest(`/shops/${shopId}/orders/${verifiedOrderId}/payment/confirm`, { method: "POST" });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["shopOrders", shopId] }),
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics"] }),
      ]);
      notify.update(
        loadingToastId,
        "Cash payment confirmed. Order completed.",
        "success",
      );
      setVerifiedOrderId("");
      setVerifiedTotal(null);
      setOrderId("");
    } catch (requestError) {
      const message = getFriendlyErrorMessage(requestError, "Cash payment confirmation failed.");
      setError(message);
      notify.update(loadingToastId, message, "error");
    } finally {
      setPaymentPending(false);
    }
  }

  const trimmedOrderId = orderId.trim();

  return (
    <DashboardShell role={["SHOP_OWNER", "SHOP_STAFF"]} title="Pickup verification">
      <Card>
        <ShopContextPicker shops={shops} shopId={shopId} onChange={(nextShopId) => {
          if (scanningRef.current) void stopCamera();
          setShopId(nextShopId);
          setVerifiedOrderId("");
          setVerifiedTotal(null);
          setError("");
        }} isLoading={shopsLoading} error={shopsError ? shopsQueryError?.message ?? "Could not load shop access." : undefined} onRetry={retry} />
        {error && <div className="mt-4"><ErrorState message={error} /></div>}
        <div id="qr-reader" className="mx-auto mt-5 max-w-md" aria-label="QR camera scanner" />
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => void startCamera()} disabled={!shopId || scanning || verifyPending}>{scanning ? "Camera running" : "Start camera"}</Button>
          {scanning && <Button variant="secondary" onClick={() => void stopCamera()}>Stop camera</Button>}
        </div>
        <div className="mt-6 border-t border-slate-200 pt-5">
          <h2 className="font-semibold">Manual Order ID fallback</h2>
          <div className="mt-3 flex flex-wrap gap-3">
            <label className="sr-only" htmlFor="manual-order-id">Order ID</label>
            <Input id="manual-order-id" className="max-w-md" value={orderId} onChange={(event) => setOrderId(event.target.value)} placeholder="Order ID" />
            <Button onClick={() => void verify({ orderId: trimmedOrderId })} disabled={!shopId || !trimmedOrderId || verifyPending}>{verifyPending ? "Verifying..." : "Verify Order"}</Button>
          </div>
        </div>
        {verifiedOrderId && (
          <div className="mt-6 border-t border-slate-200 pt-5">
            <p className="mb-2 text-sm">Verified order: <strong className="font-mono">{verifiedOrderId}</strong></p>
            {verifiedTotal !== null && (
              <p className="mb-2 text-sm font-semibold text-slate-900">
                Cash amount due: ৳{verifiedTotal}
              </p>
            )}
            <p className="mb-3 text-sm text-slate-600">Verification did not confirm payment.</p>
            <Button onClick={() => void confirmPayment()} disabled={paymentPending}>{paymentPending ? "Confirming cash..." : "Confirm cash payment"}</Button>
          </div>
        )}
      </Card>
    </DashboardShell>
  );
}
