"use client";

import Image from "next/image";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useShopContext } from "@/hooks/use-shop-context";
import { DashboardShell } from "@/components/dashboard-shell";
import { ShopContextPicker } from "@/components/shop-context-picker";
import { Card } from "@/components/ui/card";
import { OrderStatusBadge } from "@/components/ui/order-status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/toast";
import type { CustomerOrder } from "@/lib/types";
import { partitionShopOrders } from "@/lib/shop-orders";

interface IssuedQr {
  qrPickup: {
    id: string;
    issuedAt: string;
    expiresAt: string;
    replacedPrevious: boolean;
  };
  token: string;
  qrCodeDataUrl: string;
}

export function ShopOrdersPage({ mode }: { mode: "active" | "history" }) {
  const {
    shops,
    selectedShop,
    shopId,
    setShopId,
    isLoading: shopsLoading,
    isError: shopsError,
    error: shopsQueryError,
    retry,
  } = useShopContext();
  const [unavailable, setUnavailable] = useState<Record<string, string[]>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [replacementQr, setReplacementQr] = useState<{
    orderId: string;
    qr: IssuedQr;
  } | null>(null);
  const queryClient = useQueryClient();
  const orders = useQuery({
    queryKey: ["shopOrders", shopId],
    enabled: Boolean(shopId),
    queryFn: () =>
      apiRequest<{
        orders: CustomerOrder[];
        activeOrders?: CustomerOrder[];
        historyOrders?: CustomerOrder[];
      }>(`/shops/${shopId}/orders`),
    refetchInterval: 10_000,
  });
  const refreshOrders = () =>
    queryClient.invalidateQueries({ queryKey: ["shopOrders", shopId] });
  const transition = useMutation({
    mutationFn: ({
      orderId,
      action,
    }: {
      orderId: string;
      action: "accept" | "reject" | "prepare" | "ready";
    }) =>
      apiRequest<{ order: CustomerOrder }>(
        `/shops/${shopId}/orders/${orderId}/${action}`,
        { method: "PATCH" },
      ),
    onSuccess: ({ order }, variables) => {
      queryClient.setQueryData<{
        orders: CustomerOrder[];
        activeOrders?: CustomerOrder[];
        historyOrders?: CustomerOrder[];
      }>(["shopOrders", shopId], (current) => {
        if (!current) return current;
        const nextOrders = current.orders.map((existing) =>
          existing.id === order.id ? { ...existing, ...order } : existing,
        );
        const partitioned = partitionShopOrders(nextOrders);
        return {
          orders: nextOrders,
          activeOrders: partitioned.activeOrders,
          historyOrders: partitioned.historyOrders,
        };
      });
      void refreshOrders();
      const messages = {
        accept: "Order accepted.",
        reject: "Order rejected.",
        prepare: "Order preparation started.",
        ready: "Order marked ready for pickup.",
      } as const;
      notify.success(messages[variables.action]);
    },
    onError: (error) => notify.error(error, "Could not update the order status."),
  });
  const createChange = useMutation({
    mutationFn: ({
      orderId,
      orderItemIds,
      reason,
    }: {
      orderId: string;
      orderItemIds: string[];
      reason: string;
    }) =>
      apiRequest(`/shops/${shopId}/orders/${orderId}/change-requests`, {
        method: "POST",
        body: JSON.stringify({ orderItemIds, ...(reason ? { reason } : {}) }),
      }),
    onSuccess: async (_result, variables) => {
      setUnavailable((current) => ({ ...current, [variables.orderId]: [] }));
      setReasons((current) => ({ ...current, [variables.orderId]: "" }));
      await refreshOrders();
      notify.success("Customer change request sent.");
    },
    onError: (error) => notify.error(error, "Could not send the change request."),
  });
  const replaceQr = useMutation({
    mutationFn: (orderId: string) =>
      apiRequest<IssuedQr>(`/shops/${shopId}/orders/${orderId}/qr/replace`, {
        method: "POST",
      }),
    onSuccess: (qr, orderId) => {
      setReplacementQr({ orderId, qr });
      notify.success("Pickup QR code replaced.");
    },
    onError: (error) => notify.error(error, "Could not replace the pickup QR."),
  });
  const fallbackPartition = partitionShopOrders(orders.data?.orders ?? []);
  const activeOrders =
    orders.data?.activeOrders ?? fallbackPartition.activeOrders;
  const historyOrders =
    orders.data?.historyOrders ?? fallbackPartition.historyOrders;

  const pendingOrderId = transition.isPending
    ? transition.variables?.orderId
    : undefined;

  const renderOrderCard = (order: CustomerOrder) => {
    const pendingChange =
      order.changeRequests?.some((change) => change.status === "PENDING") ??
      false;
    return (
      <Card key={order.id}>
        <div className="flex flex-wrap justify-between gap-3">
          <p className="font-mono text-xs">{order.id}</p>
          <OrderStatusBadge status={order.status} />
        </div>
        {order.customer && (
          <p className="mt-2 text-sm text-slate-700">
            {order.customer.name} · {order.customer.email}
          </p>
        )}
        {order.createdAt && (
          <p className="mt-1 text-xs text-slate-500">
            Placed {new Date(order.createdAt).toLocaleString()}
          </p>
        )}
        {mode === "history" &&
          (order.completedAt || order.cancelledAt) && (
            <p className="mt-1 text-xs text-slate-500">
              {order.status === "COMPLETED" ? "Completed" : "Cancelled"}{" "}
              {new Date(
                order.completedAt ?? order.cancelledAt ?? "",
              ).toLocaleString()}
            </p>
          )}
        <p className="mt-2 text-sm text-slate-600">৳{order.total}</p>
        <ul className="mt-3 divide-y divide-slate-200">
          {order.items.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 py-2 text-sm"
            >
              <span>
                {item.productNameSnapshot} · Quantity {item.quantity}
              </span>
              {mode === "active" && order.status === "PREPARING" && (
                <label className="flex min-h-11 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={(unavailable[order.id] ?? []).includes(item.id)}
                    onChange={(event) =>
                      setUnavailable((current) => ({
                        ...current,
                        [order.id]: event.target.checked
                          ? [...(current[order.id] ?? []), item.id]
                          : (current[order.id] ?? []).filter(
                              (id) => id !== item.id,
                            ),
                      }))
                    }
                  />
                  Unavailable
                </label>
              )}
            </li>
          ))}
        </ul>
        {order.changeRequests?.map((change) => (
          <p
            key={change.id}
            className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
          >
            Customer change response: {change.status.toLowerCase()}
            {change.responseNote ? ` — ${change.responseNote}` : ""}
          </p>
        ))}
        {mode === "active" && order.status === "READY_FOR_PICKUP" && (
          <div className="mt-4">
            <Button
              variant="secondary"
              disabled={replaceQr.isPending}
              onClick={() => replaceQr.mutate(order.id)}
            >
              {replaceQr.isPending ? "Replacing QR..." : "Replace pickup QR"}
            </Button>
            {replacementQr?.orderId === order.id && (
              <div className="mt-4 rounded-xl border border-emerald-100 bg-white p-4">
                <p className="text-sm font-medium text-emerald-900">
                  Previous QR revoked. Give this replacement to the customer.
                </p>
                <Image
                  className="mt-3 h-56 w-56"
                  src={replacementQr.qr.qrCodeDataUrl}
                  width={224}
                  height={224}
                  alt="Replacement customer pickup QR code"
                  unoptimized
                />
                <p className="mt-2 text-sm text-slate-600">
                  Valid until{" "}
                  {new Date(
                    replacementQr.qr.qrPickup.expiresAt,
                  ).toLocaleString()}
                  .
                </p>
              </div>
            )}
          </div>
        )}
        {mode === "active" && (
          <div className="mt-4 flex flex-wrap gap-2">
            {order.status === "PENDING" && (
              <>
                <Button
                  disabled={pendingOrderId === order.id}
                  onClick={() =>
                    transition.mutate({ orderId: order.id, action: "accept" })
                  }
                >
                  Accept
                </Button>
                <Button
                  variant="danger"
                  disabled={pendingOrderId === order.id}
                  onClick={() =>
                    transition.mutate({ orderId: order.id, action: "reject" })
                  }
                >
                  Reject
                </Button>
              </>
            )}
            {order.status === "ACCEPTED" && (
              <Button
                disabled={pendingOrderId === order.id}
                onClick={() =>
                  transition.mutate({ orderId: order.id, action: "prepare" })
                }
              >
                Start preparation
              </Button>
            )}
            {order.status === "PREPARING" && (
              <>
                <label className="basis-full text-sm font-medium">
                  Reason for unavailable items (optional)
                  <Input
                    className="mt-1"
                    value={reasons[order.id] ?? ""}
                    onChange={(event) =>
                      setReasons((current) => ({
                        ...current,
                        [order.id]: event.target.value,
                      }))
                    }
                  />
                </label>
                <Button
                  variant="secondary"
                  disabled={
                    createChange.isPending ||
                    pendingChange ||
                    !unavailable[order.id]?.length
                  }
                  onClick={() =>
                    createChange.mutate({
                      orderId: order.id,
                      orderItemIds: unavailable[order.id] ?? [],
                      reason: reasons[order.id] ?? "",
                    })
                  }
                >
                  Request removal of unavailable items
                </Button>
                <Button
                  disabled={pendingOrderId === order.id || pendingChange}
                  onClick={() =>
                    transition.mutate({ orderId: order.id, action: "ready" })
                  }
                >
                  Mark ready
                </Button>
                {pendingChange && (
                  <p className="basis-full text-sm text-amber-900">
                    Wait for the customer to approve or decline the requested
                    item removals.
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </Card>
    );
  };
  return (
    <DashboardShell
      role={["SHOP_OWNER", "SHOP_STAFF"]}
      title={mode === "active" ? "Active orders" : "Order history"}
    >
      <Card className="mb-5">
        <ShopContextPicker
          shops={shops}
          shopId={shopId}
          onChange={(nextShopId) => {
            setReplacementQr(null);
            setShopId(nextShopId);
          }}
          isLoading={shopsLoading}
          error={
            shopsError
              ? (shopsQueryError?.message ?? "Could not load shop access.")
              : undefined
          }
          onRetry={retry}
        />
        {selectedShop && (
          <p className="mt-2 text-sm text-slate-600">
            Orders for {selectedShop.name}
          </p>
        )}
      </Card>
      {orders.isLoading && <LoadingState />}
      {orders.isError && <ErrorState message={orders.error.message} />}
      {orders.data && mode === "active" && (
        <section aria-labelledby="active-orders-heading">
          <h2
            id="active-orders-heading"
            className="mb-3 text-lg font-semibold text-slate-900"
          >
            Active Orders
          </h2>
          {activeOrders.length === 0 ? (
            <p className="text-sm text-slate-600">
              No active orders in the queue.
            </p>
          ) : (
            <div className="grid gap-4">
              {activeOrders.map(renderOrderCard)}
            </div>
          )}
        </section>
      )}
      {orders.data && mode === "history" && (
        <section aria-labelledby="order-history-heading">
          <h2
            id="order-history-heading"
            className="mb-3 text-lg font-semibold text-slate-900"
          >
            Completed and Cancelled Orders
          </h2>
          {historyOrders.length === 0 ? (
            <p className="text-sm text-slate-600">
              No completed or cancelled orders yet.
            </p>
          ) : (
            <div className="grid gap-4">
              {historyOrders.map(renderOrderCard)}
            </div>
          )}
        </section>
      )}
    </DashboardShell>
  );
}
