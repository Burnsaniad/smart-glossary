import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CustomerCatalogue } from "./customer-catalogue";
import { CustomerCartProvider } from "@/hooks/use-customer-cart";

const mocks = vi.hoisted(() => ({
  apiRequest: vi.fn(),
  notifySuccess: vi.fn(),
  notifyInfo: vi.fn(),
}));

vi.mock("@/lib/api", () => ({ apiRequest: mocks.apiRequest }));
vi.mock("@/lib/toast", () => ({
  notify: {
    success: mocks.notifySuccess,
    info: mocks.notifyInfo,
  },
}));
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
  CustomerCheckout: ({
    shopId,
    items,
    disabled,
  }: {
    shopId: string;
    items: { productId: string; quantity: number }[];
    disabled?: boolean;
  }) => (
    <div
      data-testid="checkout"
      data-shop-id={shopId}
      data-items={JSON.stringify(items)}
      data-disabled={String(disabled ?? false)}
    >
      Checkout cart
    </div>
  ),
}));

function renderWithQuery(children: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    ...render(
      <QueryClientProvider client={queryClient}>
        <CustomerCartProvider>{children}</CustomerCartProvider>
      </QueryClientProvider>,
    ),
    queryClient,
  };
}

describe("CustomerCatalogue", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("searches and filters available products, then adds a quantity to the cart", async () => {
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
          categories: [
            { id: "category-1", name: "Staples" },
            { id: "category-2", name: "Produce" },
          ],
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
              stockQuantity: 3,
              categoryId: "category-1",
              shopId: "shop-1",
              imageUrl: "https://images.test/rice.png",
              category: { name: "Staples" },
            },
            {
              id: "product-3",
              name: "Beans",
              price: "90",
              unit: "kg",
              isAvailable: true,
              stockQuantity: 12,
              categoryId: "category-2",
              shopId: "shop-1",
              category: { name: "Produce" },
            },
            {
              id: "product-2",
              name: "Unavailable rice",
              price: "180",
              unit: "kg",
              isAvailable: false,
              categoryId: "category-1",
              shopId: "shop-1",
            },
          ],
        };
      }
      return {};
    });

    const user = userEvent.setup();
    renderWithQuery(<CustomerCatalogue shopId="shop-1" />);

    await screen.findByText("Rice");
    expect(await screen.findByText("Available: 3")).toBeVisible();
    expect(screen.queryByText("Unavailable rice")).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Rice" })).toHaveAttribute(
      "data-src",
      "https://images.test/rice.png",
    );
    await user.type(
      screen.getByRole("searchbox", { name: "Search products" }),
      "grain",
    );
    expect(screen.getByText("Rice")).toBeInTheDocument();
    await user.clear(
      screen.getByRole("searchbox", { name: "Search products" }),
    );
    expect(screen.getByText("Beans")).toBeInTheDocument();
    await user.selectOptions(
      screen.getByLabelText("Filter by category"),
      "category-1",
    );
    expect(screen.queryByText("Beans")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Quantity to add for Rice"), {
      target: { value: "30" },
    });
    await user.click(screen.getByRole("button", { name: "Add to cart" }));

    expect(await screen.findByText("3")).toBeVisible();
    expect(screen.getByRole("heading", { name: /Cart/ })).toHaveTextContent(
      "Cart (3 items)",
    );
    expect(screen.getByText(/Total:/)).toHaveTextContent("Total: ৳450.00");
    expect(screen.getByText("Checkout cart")).toBeVisible();
    expect(screen.getByTestId("checkout")).toHaveAttribute(
      "data-shop-id",
      "shop-1",
    );
    expect(screen.getByTestId("checkout")).toHaveAttribute(
      "data-items",
      JSON.stringify([{ productId: "product-1", quantity: 3 }]),
    );
  });

  it("shows an empty state when a shop has no available products", async () => {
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
      if (path === "/shops/shop-1/categories") return { categories: [] };
      if (path === "/shops/shop-1/products") return { products: [] };
      return {};
    });

    renderWithQuery(<CustomerCatalogue shopId="shop-1" />);
    expect(
      await screen.findByText("No available products in this catalogue."),
    ).toBeVisible();
  });

  it("shows out-of-stock products and prevents adding them to the cart", async () => {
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
      if (path === "/shops/shop-1/categories") return { categories: [] };
      if (path === "/shops/shop-1/products") {
        return {
          products: [
            {
              id: "product-1",
              name: "Rice",
              price: "2.50",
              unit: "kg",
              isAvailable: true,
              stockQuantity: 0,
              categoryId: "category-1",
              shopId: "shop-1",
            },
          ],
        };
      }
      return {};
    });

    renderWithQuery(<CustomerCatalogue shopId="shop-1" />);
    await screen.findByText("Rice");

    await waitFor(() => expect(screen.getByText(/Out of Stock/)).toBeVisible());
    expect(screen.getByRole("button", { name: "Add to cart" })).toBeDisabled();
  });

  it("increases, decreases, and removes cart products", async () => {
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
      if (path === "/shops/shop-1/categories") return { categories: [] };
      if (path === "/shops/shop-1/products") {
        return {
          products: [
            {
              id: "product-1",
              name: "Rice",
              price: "2.50",
              unit: "kg",
              isAvailable: true,
              stockQuantity: 10,
              categoryId: "category-1",
              shopId: "shop-1",
            },
          ],
        };
      }
      return {};
    });

    const user = userEvent.setup();
    renderWithQuery(<CustomerCatalogue shopId="shop-1" />);
    await screen.findByText("Rice");
    await user.click(screen.getByRole("button", { name: "Add to cart" }));
    expect(mocks.notifySuccess).toHaveBeenCalledWith("Rice added to cart.");
    await user.click(
      screen.getByRole("button", { name: "Increase Rice quantity" }),
    );
    expect(screen.getByRole("heading", { name: /Cart/ })).toHaveTextContent(
      "Cart (2 items)",
    );
    expect(screen.getByText(/Total:/)).toHaveTextContent("Total: ৳5.00");
    await user.click(
      screen.getByRole("button", { name: "Decrease Rice quantity" }),
    );
    expect(screen.getByRole("heading", { name: /Cart/ })).toHaveTextContent(
      "Cart (1 item)",
    );
    await user.click(screen.getByRole("button", { name: "Remove" }));
    expect(mocks.notifySuccess).toHaveBeenCalledWith(
      "Rice removed from cart.",
    );
    expect(screen.getByRole("heading", { name: /Cart/ })).toHaveTextContent(
      "Cart (0 items)",
    );
    expect(screen.queryByText("Checkout cart")).not.toBeInTheDocument();
  });

  it("requires confirmation and clears the old shop cart when switching shops", async () => {
    mocks.apiRequest.mockImplementation(async (path: string) => {
      if (path === "/shops/shop-1" || path === "/shops/shop-2") {
        const id = path.endsWith("shop-1") ? "shop-1" : "shop-2";
        return {
          shop: {
            id,
            name: id === "shop-1" ? "Green Basket" : "Corner Market",
            address: "Market Road",
            status: "APPROVED",
            ownerId: "owner-1",
          },
        };
      }
      if (path.endsWith("/categories")) return { categories: [] };
      if (path.endsWith("/products")) {
        const id = path.includes("shop-1") ? "shop-1" : "shop-2";
        return {
          products: [
            {
              id: `${id}-product`,
              name: id === "shop-1" ? "Rice" : "Apple",
              price: "2.00",
              unit: "each",
              isAvailable: true,
              stockQuantity: 10,
              categoryId: "category-1",
              shopId: id,
            },
          ],
        };
      }
      return {};
    });

    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    const view = renderWithQuery(<CustomerCatalogue shopId="shop-1" />);
    await screen.findByText("Rice");
    await user.click(screen.getByRole("button", { name: "Add to cart" }));
    view.rerender(
      <QueryClientProvider client={view.queryClient}>
        <CustomerCartProvider>
          <CustomerCatalogue shopId="shop-2" />
        </CustomerCartProvider>
      </QueryClientProvider>,
    );
    await screen.findByText("Apple");
    await user.click(screen.getByRole("button", { name: "Add to cart" }));
    expect(confirm).toHaveBeenCalledWith(
      expect.stringContaining("Green Basket"),
    );
    expect(screen.getByTestId("checkout")).toHaveAttribute(
      "data-shop-id",
      "shop-1",
    );

    confirm.mockReturnValue(true);
    await user.click(screen.getByRole("button", { name: "Add to cart" }));
    expect(screen.getByTestId("checkout")).toHaveAttribute(
      "data-shop-id",
      "shop-2",
    );
    expect(screen.getByTestId("checkout")).toHaveAttribute(
      "data-items",
      JSON.stringify([{ productId: "shop-2-product", quantity: 1 }]),
    );
    expect(screen.queryByText("Rice")).not.toBeInTheDocument();
  });

  it("blocks checkout when a cart product becomes unavailable", async () => {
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
      if (path === "/shops/shop-1/categories") return { categories: [] };
      if (path === "/shops/shop-1/products") {
        return {
          products: [
            {
              id: "product-1",
              name: "Rice",
              price: "2.50",
              unit: "kg",
              isAvailable: true,
              stockQuantity: 10,
              categoryId: "category-1",
              shopId: "shop-1",
            },
          ],
        };
      }
      return {};
    });

    const user = userEvent.setup();
    const view = renderWithQuery(<CustomerCatalogue shopId="shop-1" />);
    await screen.findByText("Rice");
    await user.click(screen.getByRole("button", { name: "Add to cart" }));
    view.queryClient.setQueryData(["products", "shop-1"], {
      products: [
        {
          id: "product-1",
          name: "Rice",
          price: "2.50",
          unit: "kg",
          isAvailable: false,
          categoryId: "category-1",
          shopId: "shop-1",
        },
      ],
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Some cart products are no longer available/,
    );
    expect(screen.getByTestId("checkout")).toHaveAttribute(
      "data-disabled",
      "true",
    );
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
              stockQuantity: 10,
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
