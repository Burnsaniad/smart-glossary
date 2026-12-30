"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { OrderStatusBadge } from "@/components/ui/order-status-badge";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import type { CustomerOrder } from "@/lib/types";

export function CustomerOrdersList() {
  const orders = useQuery({
    queryKey: ["orders"],
    queryFn: () => apiRequest<{ orders: CustomerOrder[] }>("/orders"),
  });

  return (
    <>
      {orders.isLoading && <LoadingState />}
      {orders.isError && (
        <ErrorState message="Could not load orders." />
      )}
      {orders.data?.orders.length === 0 && (
        <Card>
          <p className="text-sm font-medium text-slate-700">No orders yet.</p>
          <p className="mt-1 text-sm text-slate-500">
            Browse an approved shop to place your first grocery pre-order.
          </p>
        </Card>
      )}
      <div className="grid gap-4">
        {orders.data?.orders.map((order) => (
          <Card key={order.id}>
            <div className="flex flex-wrap justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500">{order.id}</p>
                <h2 className="font-semibold">
                  {order.shop?.name ?? "Shop order"}
                </h2>
              </div>
              <OrderStatusBadge status={order.status} />
            </div>
            <p className="mt-3 text-sm text-slate-600">
              {order.items.length} {order.items.length === 1 ? "item" : "items"} · Total ৳{order.total}
            </p>
            <Link
              href={`/customer/orders/${order.id}`}
              className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-emerald-700 transition-colors hover:text-emerald-800 hover:underline"
            >
              View order details and actions
            </Link>
          </Card>
        ))}
      </div>
    </>
  );
}
