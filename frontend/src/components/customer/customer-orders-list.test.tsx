import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CustomerOrdersList } from "./customer-orders-list";

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn() }));

vi.mock("@/lib/api", () => ({ apiRequest: mocks.apiRequest }));

function renderWithQuery(children: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  );
}

describe("CustomerOrdersList", () => {
  afterEach(() => cleanup());
  beforeEach(() => vi.clearAllMocks());

  it("renders order details and navigation", async () => {
    mocks.apiRequest.mockResolvedValue({
      orders: [{
        id: "order-1",
        customerId: "customer-1",
        shopId: "shop-1",
        status: "READY_FOR_PICKUP",
        subtotal: "500",
        total: "500",
        items: [{ id: "item-1" }],
        shop: { id: "shop-1", name: "Green Basket" },
      }],
    });
    renderWithQuery(<CustomerOrdersList />);

    expect(await screen.findByText("Green Basket")).toBeInTheDocument();
    expect(screen.getByText("1 item · Total ৳500")).toBeInTheDocument();
    expect(screen.getByText("READY FOR PICKUP")).toHaveClass(
      "bg-purple-100 text-purple-900",
    );
    expect(screen.getByRole("link", { name: "View order details and actions" }))
      .toHaveAttribute("href", "/customer/orders/order-1");
  });

  it("renders the empty state", async () => {
    mocks.apiRequest.mockResolvedValue({ orders: [] });
    renderWithQuery(<CustomerOrdersList />);
    await waitFor(() => expect(screen.getByText("No orders yet.")).toBeVisible());
  });
});
