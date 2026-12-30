import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CustomerAnalyticsDashboard,
  ShopOwnerAnalyticsDashboard,
} from "./analytics-dashboard";

const mocks = vi.hoisted(() => ({
  apiRequest: vi.fn(),
  shopContext: vi.fn(),
}));

vi.mock("@/lib/api", () => ({ apiRequest: mocks.apiRequest }));
vi.mock("@/hooks/use-shop-context", () => ({
  useShopContext: mocks.shopContext,
}));

function renderWithQuery(element: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{element}</QueryClientProvider>,
  );
}

describe("analytics dashboards", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.shopContext.mockReturnValue({
      shopId: "shop-1",
      selectedShop: { id: "shop-1", name: "Green Basket" },
    });
  });

  it("shows owner shop sales analytics from the selected shop endpoint", async () => {
    mocks.apiRequest.mockResolvedValue({
      period: "THIS_MONTH",
      summary: {
        totalOrders: 9,
        completedOrders: 6,
        totalProductsSold: 20,
        totalSalesRevenue: "850.00",
      },
      categories: [
        {
          id: "category-1",
          name: "Rice, Grains & Pulses",
          unitsSold: 12,
          amount: "500.00",
          percentage: 57.1,
        },
        {
          id: "category-2",
          name: "Meat, Fish & Poultry",
          unitsSold: 9,
          amount: "350.00",
          percentage: 42.9,
        },
      ],
      topCustomers: [
        {
          id: "customer-1",
          name: "A Customer",
          completedOrders: 3,
          quantityPurchased: 8,
          totalSpent: "340.00",
        },
      ],
    });

    renderWithQuery(<ShopOwnerAnalyticsDashboard />);

    expect(await screen.findByText("Business overview")).toBeVisible();
    expect(screen.getByText("Completed Orders")).toBeInTheDocument();
    expect(screen.getByText("A Customer")).toBeInTheDocument();
    const categoryBars = screen.getAllByRole("img");
    expect(categoryBars).toHaveLength(2);
    expect(categoryBars[0]?.firstElementChild?.getAttribute("style")).toContain(
      "57.1%",
    );
    expect(categoryBars[1]?.firstElementChild?.getAttribute("style")).toContain(
      "42.9%",
    );
    expect(mocks.apiRequest).toHaveBeenCalledWith(
      "/analytics/shops/shop-1?period=THIS_MONTH",
    );
  });

  it("shows customer spending history and requests the chosen date range", async () => {
    const customerAnalytics = (monthlyActivity: {
      month: string;
      totalSpent: string;
      completedOrders: number;
    }[]) => ({
      period: "THIS_MONTH",
      summary: {
        totalOrders: 2,
        totalProductsPurchased: 3,
        totalAmountSpent: "45.00",
        mostPurchasedCategory: { id: "category-1", name: "Fruit" },
      },
      monthlyActivity,
      categories: [
        {
          id: "category-1",
          name: "Fruit",
          unitsSold: 3,
          quantityPurchased: 3,
          amount: "45.00",
          totalSpent: "45.00",
          percentage: 100,
        },
      ],
      recentOrders: [
        {
          id: "order-12345678",
          status: "COMPLETED",
          total: "45.00",
          createdAt: "2026-12-10T10:00:00.000Z",
          completedAt: "2026-12-10T11:00:00.000Z",
        },
      ],
    });
    mocks.apiRequest.mockImplementation((path: string) =>
      Promise.resolve(
        path.includes("LAST_3_MONTHS")
          ? customerAnalytics([
              { month: "2026-10", totalSpent: "0.00", completedOrders: 0 },
              { month: "2026-11", totalSpent: "430.50", completedOrders: 2 },
              { month: "2026-12", totalSpent: "8880.00", completedOrders: 4 },
            ])
          : customerAnalytics([
              { month: "2026-12", totalSpent: "8880.00", completedOrders: 4 },
            ]),
      ),
    );

    renderWithQuery(<CustomerAnalyticsDashboard />);

    expect(await screen.findByText("Monthly Shopping Activity")).toBeInTheDocument();
    expect(screen.getByText("Track your grocery spending over time.")).toBeInTheDocument();
    expect(screen.getAllByTestId("monthly-chart-grid-line")).toHaveLength(5);
    expect(screen.getByText("Dec")).toBeInTheDocument();
    expect(screen.getByText("2026")).toBeInTheDocument();
    expect(Number(screen.getByTestId("monthly-bar-rect-2026-12").getAttribute("width"))).toBeLessThan(60);
    expect(screen.getByTestId("monthly-bar-rect-2026-12")).toHaveAttribute(
      "fill",
      "#047857",
    );
    fireEvent.mouseEnter(screen.getByTestId("monthly-bar-2026-12"));
    expect(await screen.findByRole("status")).toHaveTextContent("December 2026");
    expect(screen.getByRole("status")).toHaveTextContent("Amount spent: ৳8,880.00");
    expect(screen.getByRole("status")).toHaveTextContent("Completed orders: 4");
    expect(screen.getByText("Order #12345678")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View all orders" })).toHaveAttribute(
      "href",
      "/customer/orders",
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Analytics period" }), {
      target: { value: "LAST_3_MONTHS" },
    });
    await waitFor(() =>
      expect(mocks.apiRequest).toHaveBeenCalledWith(
        "/analytics/customer?period=LAST_3_MONTHS",
      ),
    );
    expect(await screen.findByTestId("monthly-bar-2026-10")).toBeInTheDocument();
    expect(screen.getByTestId("monthly-bar-rect-2026-11")).toHaveAttribute(
      "fill",
      "#10b981",
    );
    expect(screen.getByTestId("monthly-bar-rect-2026-12")).toHaveAttribute(
      "fill",
      "#047857",
    );
    fireEvent.mouseEnter(screen.getByTestId("monthly-bar-2026-10"));
    expect(await screen.findByRole("status")).toHaveTextContent("October 2026");
    expect(screen.getByRole("status")).toHaveTextContent("Amount spent: ৳0.00");
    expect(screen.getByRole("status")).toHaveTextContent("Completed orders: 0");
  });

  it("shows an empty state instead of a zero-only chart", async () => {
    mocks.apiRequest.mockResolvedValue({
      period: "THIS_MONTH",
      summary: {
        totalOrders: 0,
        totalProductsPurchased: 0,
        totalAmountSpent: "0.00",
        mostPurchasedCategory: null,
      },
      monthlyActivity: [
        { month: "2026-12", totalSpent: "0.00", completedOrders: 0 },
      ],
      categories: [],
      recentOrders: [],
    });

    renderWithQuery(<CustomerAnalyticsDashboard />);

    expect(
      await screen.findByText("No completed purchases in this period yet."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: /Monthly spending chart/ }),
    ).not.toBeInTheDocument();
  });
});
