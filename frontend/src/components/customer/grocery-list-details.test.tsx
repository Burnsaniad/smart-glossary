import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GroceryListDetails } from "./grocery-list-details";

const mocks = vi.hoisted(() => ({
  apiRequest: vi.fn(),
}));

vi.mock("@/lib/api", () => ({ apiRequest: mocks.apiRequest }));
vi.mock("@/components/dashboard-shell", () => ({
  DashboardShell: ({ children, title }: {
    children: ReactNode;
    title: string;
  }) => (
    <main>
      <h1>{title}</h1>
      {children}
    </main>
  ),
}));
vi.mock("@/components/customer-checkout", () => ({
  CustomerCheckout: () => <div>Checkout this list</div>,
}));

function renderWithQuery(children: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>,
  );
}

describe("GroceryListDetails", () => {
  afterEach(() => cleanup());
  beforeEach(() => vi.clearAllMocks());

  it("adds, updates, and removes grocery-list items", async () => {
    mocks.apiRequest.mockImplementation(async (path: string, init?: RequestInit) => {
      if (path === "/grocery-lists/list-1" && !init) {
        return {
          list: {
          id: "list-1",
          name: "Weekly groceries",
          shopId: "shop-1",
          shop: { id: "shop-1", name: "Green Basket" },
          estimatedTotal: "300",
          items: [{
            id: "item-1",
            productId: "product-1",
            quantity: 2,
            product: { name: "Rice", price: "150" },
          }],
          },
        };
      }
      if (path === "/shops/shop-1/products") {
        return {
          products: [{
            id: "product-1",
            name: "Rice",
            price: "150",
            unit: "kg",
            isAvailable: true,
            categoryId: "category-1",
            shopId: "shop-1",
          }],
        };
      }
      return { success: true };
    });

    const user = userEvent.setup();
    renderWithQuery(<GroceryListDetails listId="list-1" />);

    await screen.findByText("Rice");
    const quantity = screen.getByDisplayValue("2");
    fireEvent.change(quantity, { target: { value: "3" } });
    fireEvent.blur(quantity);

    await waitFor(() =>
      expect(mocks.apiRequest).toHaveBeenCalledWith(
        "/grocery-lists/list-1/items/item-1",
        {
          method: "PATCH",
          body: JSON.stringify({ quantity: 3 }),
        },
      ),
    );

    await user.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() =>
      expect(mocks.apiRequest).toHaveBeenCalledWith(
        "/grocery-lists/list-1/items/item-1",
        { method: "DELETE" },
      ),
    );
  });

  it("renders an empty list state", async () => {
    mocks.apiRequest.mockImplementation(async (path: string) => {
      if (path === "/grocery-lists/list-1") {
        return {
          list: {
          id: "list-1",
          name: "Empty list",
          shopId: "shop-1",
          shop: { id: "shop-1", name: "Green Basket" },
          estimatedTotal: "0",
          items: [],
          },
        };
      }
      if (path === "/shops/shop-1/products") return { products: [] };
      return {};
    });

    renderWithQuery(<GroceryListDetails listId="list-1" />);
    expect(
      await screen.findByText("This grocery list has no items."),
    ).toBeVisible();
  });
});
