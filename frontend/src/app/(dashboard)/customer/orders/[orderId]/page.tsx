"use client";

import { useParams } from "next/navigation";
import Image from "next/image";
import { Suspense, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { OrderStatusBadge } from "@/components/ui/order-status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/toast";
import type { CustomerOrder, Product } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";

interface CustomerQrState {
  qrPickup: { id: string; issuedAt: string; expiresAt: string; consumedAt: string | null; revokedAt: string | null; isActive: boolean } | null;
  canReplace: boolean;
}

interface IssuedQr {
  qrPickup: { issuedAt: string; expiresAt: string; replacedPrevious: boolean };
  token: string;
  qrCodeDataUrl: string;
}

function formatRemainingTime(expiresAtIso: string, nowMs: number) {
  const remainingMs = new Date(expiresAtIso).getTime() - nowMs;
  if (Number.isNaN(remainingMs) || remainingMs <= 0) return null;
  const totalSeconds = Math.floor(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
}

function CustomerOrderContent() {
  const { orderId } = useParams<{ orderId: string }>();
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [newProductId, setNewProductId] = useState("");
  const [issuedQr, setIssuedQr] = useState<IssuedQr | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const queryClient = useQueryClient();
  const order = useQuery({
    queryKey: ["order", orderId],
    queryFn: () => apiRequest<{ order: CustomerOrder }>(`/orders/${orderId}`),
  });
  const qr = useQuery({
    queryKey: ["qr", orderId],
    enabled: Boolean(orderId),
    queryFn: () => apiRequest<CustomerQrState>(`/orders/${orderId}/qr`),
  });
  const shopId = order.data?.order.shopId ?? "";
  const products = useQuery({
    queryKey: ["products", shopId],
    enabled: Boolean(shopId),
    queryFn: () => apiRequest<{ products: Product[] }>(`/shops/${shopId}/products`),
  });
  const updateOrder = useMutation({
    mutationFn: (items: { productId: string; quantity: number }[]) =>
      apiRequest<{ order: CustomerOrder }>(`/orders/${orderId}/items`, {
        method: "PATCH",
        body: JSON.stringify({ items }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["order", orderId] });
      notify.success("Order updated.");
    },
    onError: (error) => notify.error(error, "Could not update the order."),
  });
  const cancelOrder = useMutation({
    mutationFn: () => apiRequest<{ order: CustomerOrder }>(`/orders/${orderId}`, { method: "DELETE" }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["order", orderId] }),
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["budget"] }),
      ]);
      notify.success("Order cancelled.");
    },
    onError: (error) => notify.error(error, "Could not cancel the order."),
  });
  const resolveChange = useMutation({
    mutationFn: ({ changeId, action }: { changeId: string; action: "approve" | "decline" }) =>
      apiRequest(`/orders/changes/${changeId}/${action}`, { method: "PATCH", body: JSON.stringify({}) }),
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["order", orderId] }),
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["budget"] }),
      ]);
      notify.success(
        variables.action === "approve"
          ? "Order changes approved."
          : "Order change declined; the order was cancelled.",
      );
    },
    onError: (error) => notify.error(error, "Could not update the order changes."),
  });
  const replaceQr = useMutation({
    mutationFn: () => apiRequest<IssuedQr>(`/orders/${orderId}/qr/replace`, { method: "POST" }),
    onSuccess: async (data) => {
      setIssuedQr(data);
      await queryClient.invalidateQueries({ queryKey: ["qr", orderId] });
      notify.success("Pickup QR code replaced.");
    },
    onError: (error) => notify.error(error, "Could not replace the pickup QR."),
  });

  const currentOrder = order.data?.order;
  const activeExpiresAt =
    issuedQr?.qrPickup.expiresAt ??
    (qr.data?.qrPickup?.isActive && !qr.data.qrPickup.revokedAt && !qr.data.qrPickup.consumedAt
      ? qr.data.qrPickup.expiresAt
      : null);

  useEffect(() => {
    if (!activeExpiresAt) return;
    setNowMs(Date.now());
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [activeExpiresAt]);

  const remainingCountdown = activeExpiresAt
    ? formatRemainingTime(activeExpiresAt, nowMs)
    : null;
  const canEdit = currentOrder?.status === "PENDING" || currentOrder?.status === "ACCEPTED";
  const editableItems = currentOrder?.items.map((item) => {
    const product = products.data?.products.find((candidate) => candidate.id === item.productId);
    return {
      productId: item.productId,
      quantity: quantities[item.id] ?? item.quantity,
      name: item.productNameSnapshot,
      available: product?.isAvailable ?? true,
    };
  }) ?? [];
  const existingProductIds = new Set(currentOrder?.items.map((item) => item.productId) ?? []);
  const proposedItems = [
    ...editableItems.filter((item) => item.quantity > 0).map(({ productId, quantity }) => ({ productId, quantity })),
    ...(newProductId ? [{ productId: newProductId, quantity: 1 }] : []),
  ];

  return (
    <DashboardShell role="CUSTOMER" title="Order details">
      {order.isLoading && <LoadingState />}
      {order.isError && <ErrorState message={order.error.message} />}
      {currentOrder && (
        <div className="grid gap-4">
          <Card>
            <h2 className="font-semibold">Order status</h2>
            <div className="mt-2">
              <OrderStatusBadge status={currentOrder.status} />
            </div>
            <p className="mt-2 text-sm text-slate-600">{currentOrder.items.length} items · Total ৳{currentOrder.total}</p>
            <ul className="mt-3 divide-y divide-slate-200">
              {currentOrder.items.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                  <span>{item.productNameSnapshot} · ৳{item.unitPriceSnapshot} each</span>
                  {canEdit ? (
                    <label className="text-sm">Quantity
                      <Input className="ml-2 inline-block w-24" type="number" min="0" max="100000" value={quantities[item.id] ?? item.quantity} onChange={(event) => setQuantities((values) => ({ ...values, [item.id]: Math.max(0, Number(event.target.value) || 0) }))} />
                    </label>
                  ) : <span>Quantity {item.quantity}</span>}
                </li>
              ))}
            </ul>
            {canEdit && (
              <div className="mt-4 flex flex-wrap items-end gap-3">
                <label className="text-sm font-medium">
                  Add available product
                  <select className="mt-1 min-h-11 rounded-lg border border-slate-300 bg-white px-3" value={newProductId} onChange={(event) => setNewProductId(event.target.value)}>
                    <option value="">Choose product</option>
                    {products.data?.products.filter((product) => product.isAvailable && !existingProductIds.has(product.id)).map((product) => <option key={product.id} value={product.id}>{product.name} · ৳{product.price}</option>)}
                  </select>
                </label>
                <Button disabled={proposedItems.length === 0 || updateOrder.isPending || (newProductId !== "" && !products.data?.products.some((product) => product.id === newProductId && product.isAvailable))} onClick={() => updateOrder.mutate(proposedItems)}>
                  {updateOrder.isPending ? "Saving..." : "Save order changes"}
                </Button>
                <Button variant="danger" disabled={cancelOrder.isPending} onClick={() => cancelOrder.mutate()}>
                  {cancelOrder.isPending ? "Cancelling..." : "Cancel order"}
                </Button>
                <p className="basis-full text-xs text-slate-500">The server recalculates prices and totals from the current catalogue.</p>
              </div>
            )}
          </Card>

          {currentOrder.changeRequests?.map((change) => (
            <Card key={change.id}>
              <h2 className="font-semibold">Shop change request · {change.status.toLowerCase()}</h2>
              {change.reason && <p className="mt-2 text-sm text-slate-600">{change.reason}</p>}
              <ul className="mt-2 list-inside list-disc text-sm">
                {change.items.map((item) => <li key={item.id}>Remove {item.currentQuantity} item(s) that are unavailable</li>)}
              </ul>
              {change.status === "PENDING" && currentOrder.status === "PREPARING" && (
                <div className="mt-3 flex gap-2">
                  <Button disabled={resolveChange.isPending} onClick={() => resolveChange.mutate({ changeId: change.id, action: "approve" })}>Approve changes</Button>
                  <Button variant="danger" disabled={resolveChange.isPending} onClick={() => resolveChange.mutate({ changeId: change.id, action: "decline" })}>Decline and cancel order</Button>
                </div>
              )}
            </Card>
          ))}

          {(currentOrder.status === "ACCEPTED" || currentOrder.status === "PREPARING" || currentOrder.status === "READY_FOR_PICKUP") && (
            <Card>
              <h2 className="font-semibold">Pickup QR</h2>
              {qr.isLoading && <LoadingState label="Loading QR status..." />}
              {qr.isError && <ErrorState message={qr.error.message} />}
              {issuedQr ? (
                <div className="mt-3">
                  <Image className="mx-auto h-64 w-64" src={issuedQr.qrCodeDataUrl} width={256} height={256} alt="Your secure pickup QR code" unoptimized />
                  <p className="mt-2 text-center text-sm">
                    {remainingCountdown
                      ? `Valid for ${remainingCountdown} (until ${new Date(issuedQr.qrPickup.expiresAt).toLocaleString()})`
                      : `QR expired at ${new Date(issuedQr.qrPickup.expiresAt).toLocaleString()}.`}
                  </p>
                </div>
              ) : qr.data?.qrPickup ? (
                <p className="mt-2 text-sm text-slate-600">
                  {qr.data.qrPickup.consumedAt
                    ? "QR verified. Shop staff must still confirm cash payment."
                    : qr.data.qrPickup.isActive && !qr.data.qrPickup.revokedAt
                      ? remainingCountdown
                        ? `QR issued. Expires in ${remainingCountdown} (${new Date(qr.data.qrPickup.expiresAt).toLocaleString()}).`
                        : `QR expired at ${new Date(qr.data.qrPickup.expiresAt).toLocaleString()}.`
                      : "The prior QR is inactive."}
                </p>
              ) : <p className="mt-2 text-sm text-slate-600">No QR has been issued.</p>}
              {qr.data?.canReplace && (
                <div className="mt-4">
                  <p className="text-sm text-slate-600">Generate a replacement QR to display it again. The previous token will be revoked.</p>
                  <Button className="mt-3" disabled={replaceQr.isPending} onClick={() => replaceQr.mutate()}>
                    {replaceQr.isPending ? "Generating QR..." : "Generate replacement QR"}
                  </Button>
                </div>
              )}
              {qr.data && !qr.data.canReplace && currentOrder.status === "READY_FOR_PICKUP" && qr.data.qrPickup?.consumedAt && (
                <p className="mt-3 text-sm text-slate-600">Replacement is unavailable after pickup verification.</p>
              )}
            </Card>
          )}
        </div>
      )}
    </DashboardShell>
  );
}

export default function CustomerOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5" aria-busy="true">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-52 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      }
    >
      <CustomerOrderContent />
    </Suspense>
  );
}
