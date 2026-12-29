import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CustomerCheckout } from "./customer-checkout";

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn() }));

vi.mock("@/lib/api", () => ({ apiRequest: mocks.apiRequest }));

describe("CustomerCheckout", () => {
  afterEach(() => cleanup());
  beforeEach(() => vi.clearAllMocks());

  it("uses the backend-priced preflight and links to the successfully placed order", async () => {
    mocks.apiRequest
      .mockResolvedValueOnce({
        total: "5.00",
        budget: {
          budgetConfigured: false,
          budgetAmount: null,
          spentAmount: "0.00",
          remainingAfterEstimate: "0.00",
          isOverBudget: false,
        },
      })
      .mockResolvedValueOnce({
        order: { id: "order-1", total: "5.00" },
      });
    const onOrderPlaced = vi.fn();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const user = userEvent.setup();

    render(
      <QueryClientProvider client={queryClient}>
        <CustomerCheckout
          shopId="shop-1"
          items={[{ productId: "product-1", quantity: 2 }]}
          onOrderPlaced={onOrderPlaced}
        />
      </QueryClientProvider>,
    );

    await user.click(
      screen.getByRole("button", { name: "Review server-priced total" }),
    );
    expect(
      await screen.findByText(/Server-calculated estimate:/),
    ).toHaveTextContent("Server-calculated estimate: ৳5.00");
    expect(mocks.apiRequest).toHaveBeenNthCalledWith(
      1,
      "/orders/preflight",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          shopId: "shop-1",
          items: [{ productId: "product-1", quantity: 2 }],
          sourceGroceryListId: undefined,
        }),
      }),
    );

    await user.click(screen.getByRole("button", { name: "Place order" }));
    expect(
      await screen.findByRole("link", { name: "View order details" }),
    ).toHaveAttribute("href", "/customer/orders/order-1");
    expect(mocks.apiRequest).toHaveBeenNthCalledWith(
      2,
      "/orders",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          shopId: "shop-1",
          items: [{ productId: "product-1", quantity: 2 }],
          sourceGroceryListId: undefined,
          confirmOverBudget: false,
        }),
      }),
    );
    expect(onOrderPlaced).toHaveBeenCalledWith({
      id: "order-1",
      total: "5.00",
    });
  });

  it("requires a fresh server quote after the cart selection changes", async () => {
    mocks.apiRequest.mockResolvedValueOnce({
      total: "5.00",
      budget: {
        budgetConfigured: false,
        budgetAmount: null,
        spentAmount: "0.00",
        remainingAfterEstimate: "0.00",
        isOverBudget: false,
      },
    });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const user = userEvent.setup();
    const view = render(
      <QueryClientProvider client={queryClient}>
        <CustomerCheckout
          shopId="shop-1"
          items={[{ productId: "product-1", quantity: 1 }]}
        />
      </QueryClientProvider>,
    );

    await user.click(
      screen.getByRole("button", { name: "Review server-priced total" }),
    );
    expect(
      await screen.findByText(/Server-calculated estimate:/),
    ).toBeVisible();

    view.rerender(
      <QueryClientProvider client={queryClient}>
        <CustomerCheckout
          shopId="shop-1"
          items={[{ productId: "product-1", quantity: 2 }]}
        />
      </QueryClientProvider>,
    );

    expect(
      screen.queryByText(/Server-calculated estimate:/),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Review server-priced total" }),
    ).toBeEnabled();
  });

  it("formats negative remaining budget and requires confirmation when over budget", async () => {
    mocks.apiRequest
      .mockResolvedValueOnce({
        total: "900.00",
        budget: {
          budgetConfigured: true,
          budgetAmount: "500.00",
          spentAmount: "0.00",
          remainingAfterEstimate: "-400.00",
          isOverBudget: true,
          requiresConfirmation: true,
        },
      })
      .mockResolvedValueOnce({
        order: { id: "order-2", total: "900.00" },
      });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const user = userEvent.setup();

    render(
      <QueryClientProvider client={queryClient}>
        <CustomerCheckout
          shopId="shop-1"
          sourceGroceryListId="list-1"
          selectionVersion="v1"
        />
      </QueryClientProvider>,
    );

    await user.click(
      screen.getByRole("button", { name: "Review server-priced total" }),
    );
    expect(
      await screen.findByText(/Monthly budget remaining after this order:/),
    ).toHaveTextContent("Monthly budget remaining after this order: -৳400.00");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "This order is over your monthly budget.",
    );

    await user.click(
      screen.getByRole("button", { name: "Confirm over-budget order" }),
    );
    expect(mocks.apiRequest).toHaveBeenNthCalledWith(
      2,
      "/orders",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          shopId: "shop-1",
          sourceGroceryListId: "list-1",
          sourceListChoice: "KEEP",
          confirmOverBudget: true,
        }),
      }),
    );
  });
});
