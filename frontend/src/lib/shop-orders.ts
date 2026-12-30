import type { CustomerOrder } from "@/lib/types";

export const ACTIVE_ORDER_STATUSES = new Set([
  "PENDING",
  "ACCEPTED",
  "PREPARING",
  "READY_FOR_PICKUP",
]);

export const HISTORY_ORDER_STATUSES = new Set(["COMPLETED", "CANCELLED"]);

function createdAtValue(order: CustomerOrder): number {
  return order.createdAt ? new Date(order.createdAt).getTime() : 0;
}

export function partitionShopOrders(orders: CustomerOrder[]) {
  const activeOrders = orders
    .filter((order) => ACTIVE_ORDER_STATUSES.has(order.status))
    .sort((left, right) => {
      const timestampDifference = createdAtValue(left) - createdAtValue(right);
      return timestampDifference || left.id.localeCompare(right.id);
    });
  const historyOrders = orders
    .filter((order) => HISTORY_ORDER_STATUSES.has(order.status))
    .sort((left, right) => {
      const timestampDifference = createdAtValue(right) - createdAtValue(left);
      return timestampDifference || right.id.localeCompare(left.id);
    });
  return { activeOrders, historyOrders };
}
