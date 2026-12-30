import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShopDashboardContext } from "./shop-dashboard-context";

const mocks = vi.hoisted(() => ({ shopContext: vi.fn() }));

vi.mock("@/hooks/use-shop-context", () => ({
  useShopContext: mocks.shopContext,
}));

describe("ShopDashboardContext", () => {
  afterEach(() => cleanup());
  beforeEach(() => vi.clearAllMocks());

  it("shows the selected shop", () => {
    mocks.shopContext.mockReturnValue({
      shops: [{
        id: "shop-1",
        name: "Green Basket",
        address: "14 Market Road",
        status: "APPROVED",
        ownerId: "owner-1",
      }],
      shopId: "shop-1",
      setShopId: vi.fn(),
      isLoading: false,
      isError: false,
      error: null,
      retry: vi.fn(),
    });

    render(<ShopDashboardContext />);
    expect(screen.getByText(/Green Basket/)).toBeInTheDocument();
  });
});
