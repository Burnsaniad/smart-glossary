import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CustomerCatalogue } from "./customer-catalogue";

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn() }));

vi.mock("@/lib/api", () => ({ apiRequest: mocks.apiRequest }));
vi.mock("next/image", () => ({
  default: ({ alt, src }: { alt: string; src: string }) => (
    <div role="img" aria-label={alt} data-src={src} />
  ),
}));
vi.mock("@/components/dashboard-shell", () => ({
  DashboardShell: ({
    children,
    title,
  }: {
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
  CustomerCheckout: () => <div>Checkout cart</div>,
}));

function renderWithQuery(children: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  );
}

describe("CustomerCatalogue", () => {
  afterEach(() => cleanup());
  beforeEach(() => vi.clearAllMocks());

  it("filters categories and adds a quantity to the cart", async () => {
    mocks.apiRequest.mockImplementation(async (path: string) => {
      if (path === "/shops/shop-1") {
        return {
          shop: {
            id: "shop-1",
            name: "Green Basket",
            address: "14 Market Road",
            status: "APPROVED",
            ownerId: "owner-1",
          },
        };
      }
      if (path === "/shops/shop-1/categories") {
        return {
          categories: [{ id: "category-1", name: "Staples" }],
        };
      }
      if (path === "/shops/shop-1/products") {
        return {
          products: [
            {
              id: "product-1",
              name: "Rice",
              description: "Long grain rice",
              price: "150",
              unit: "kg",
              isAvailable: true,
              categoryId: "category-1",
              shopId: "shop-1",
              imageUrl: "https://images.test/rice.png",
              category: { name: "Staples" },
            },
          ],
        };
      }
      return {};
    });

    const user = userEvent.setup();
    renderWithQuery(<CustomerCatalogue shopId="shop-1" />);

    await screen.findByText("Rice");
    expect(screen.getByRole("img", { name: "Rice" })).toHaveAttribute(
      "data-src",
      "https://images.test/rice.png",
    );
    await user.selectOptions(
      screen.getByLabelText("Filter by category"),
      "category-1",
    );
    fireEvent.change(screen.getByLabelText("Quantity"), {
      target: { value: "3" },
    });
    await user.click(screen.getByRole("button", { name: "Add to cart" }));

    expect(await screen.findByText(/Rice · Quantity 3/)).toBeVisible();
    expect(screen.getByText("Checkout cart")).toBeVisible();
  });

  it("shows a placeholder when a product has no image", async () => {
    mocks.apiRequest.mockImplementation(async (path: string) => {
      if (path === "/shops/shop-1") {
        return {
          shop: {
            id: "shop-1",
            name: "Green Basket",
            address: "14 Market Road",
            status: "APPROVED",
            ownerId: "owner-1",
          },
        };
      }
      if (path === "/shops/shop-1/products") {
        return {
          products: [
            {
              id: "product-1",
              name: "Rice",
              price: "150",
              unit: "kg",
              isAvailable: true,
              categoryId: "category-1",
              shopId: "shop-1",
            },
          ],
        };
      }
      if (path === "/shops/shop-1/categories") return { categories: [] };
      return {};
    });

    renderWithQuery(<CustomerCatalogue shopId="shop-1" />);

    expect(await screen.findByLabelText("No image for Rice")).toHaveAttribute(
      "aria-label",
      "No image for Rice",
    );
  });
});
