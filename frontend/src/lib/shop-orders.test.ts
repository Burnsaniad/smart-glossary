import { describe, expect, it } from "vitest";
import { partitionShopOrders } from "./shop-orders";
import type { CustomerOrder } from "./types";

function order(id: string, status: string, createdAt: string): CustomerOrder {
  return {
    id,
    customerId: "customer-1",
    shopId: "shop-1",
    status,
    createdAt,
    subtotal: "10.00",
    total: "10.00",
    items: [],
  };
}

describe("partitionShopOrders", () => {
  it("orders active orders oldest-first and recent history newest-first", () => {
    const result = partitionShopOrders([
      order("completed-new", "COMPLETED", "2026-12-28T10:00:00Z"),
      order("active-new", "PENDING", "2026-12-28T09:05:00Z"),
      order("cancelled", "CANCELLED", "2026-12-28T09:30:00Z"),
      order("active-old", "ACCEPTED", "2026-12-28T09:00:00Z"),
      order("rejected", "REJECTED", "2026-12-28T10:30:00Z"),
      order("expired", "EXPIRED", "2026-12-28T10:45:00Z"),
    ]);

    expect(result.activeOrders.map((item) => item.id)).toEqual([
      "active-old",
      "active-new",
    ]);
    expect(result.historyOrders.map((item) => item.id)).toEqual([
      "completed-new",
      "cancelled",
    ]);
  });
});
