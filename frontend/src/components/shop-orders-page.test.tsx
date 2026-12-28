import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShopOrdersPage } from "./shop-orders-page";

const mocks = vi.hoisted(() => ({
  apiRequest: vi.fn(),
  notifySuccess: vi.fn(),
  notifyError: vi.fn(),
}));

vi.mock("@/lib/api", () => ({ apiRequest: mocks.apiRequest }));
vi.mock("@/lib/toast", () => ({
  notify: { success: mocks.notifySuccess, error: mocks.notifyError },
}));
vi.mock("@/hooks/use-shop-context", () => ({
  useShopContext: () => ({
    shops: [{ id: "shop-1", name: "Green Basket", status: "APPROVED" }],
    selectedShop: { id: "shop-1", name: "Green Basket", status: "APPROVED" },
    shopId: "shop-1",
    setShopId: vi.fn(),
    isLoading: false,
    isError: false,
    error: null,
    retry: vi.fn(),
  }),
}));
vi.mock("@/components/dashboard-shell", () => ({
  DashboardShell: ({ children }: { children: ReactNode }) => (
    <main>{children}</main>
  ),
}));
vi.mock("@/components/shop-context-picker", () => ({
  ShopContextPicker: () => <div>Shop picker</div>,
}));

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ShopOrdersPage mode="active" />
    </QueryClientProvider>,
  );
}

describe("ShopOrdersPage notifications", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    vi.clearAllMocks();
    const order = {
      id: "order-1",
      status: "PENDING",
      total: "500.00",
      items: [],
    };
    mocks.apiRequest.mockImplementation(async (path: string) => {
      if (path === "/shops/shop-1/orders") {
        return { orders: [order], activeOrders: [order], historyOrders: [] };
      }
      return { order };
    });
  });

  it("notifies after a shop accepts an order", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole("button", { name: "Accept" }));

    await waitFor(() =>
      expect(mocks.apiRequest).toHaveBeenCalledWith(
        "/shops/shop-1/orders/order-1/accept",
        { method: "PATCH" },
      ),
    );
    await waitFor(() =>
      expect(mocks.notifySuccess).toHaveBeenCalledWith("Order accepted."),
    );
  });
});
