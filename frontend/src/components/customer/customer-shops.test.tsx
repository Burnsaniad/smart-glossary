import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CustomerShops } from "./customer-shops";

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn() }));

vi.mock("@/lib/api", () => ({ apiRequest: mocks.apiRequest }));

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

describe("CustomerShops", () => {
  afterEach(() => cleanup());
  beforeEach(() => vi.clearAllMocks());

  it("renders approved shops and catalogue navigation", async () => {
    mocks.apiRequest.mockResolvedValue({
      shops: [
        {
          id: "shop-1",
          name: "Green Basket",
          address: "14 Market Road",
          status: "APPROVED",
          ownerId: "owner-1",
        },
      ],
    });

    renderWithQuery(<CustomerShops />);

    expect(await screen.findByText("Green Basket")).toBeInTheDocument();
    expect(screen.getByText("14 Market Road")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse catalogue" }))
      .toHaveAttribute("href", "/customer/shops/shop-1");
  });

  it("renders the empty state", async () => {
    mocks.apiRequest.mockResolvedValue({ shops: [] });
    renderWithQuery(<CustomerShops />);
    expect(
      await screen.findByText("No approved shops are available."),
    ).toBeVisible();
  });

  it("renders an error state", async () => {
    mocks.apiRequest.mockRejectedValue(new Error("network"));
    renderWithQuery(<CustomerShops />);
    expect(await screen.findByRole("alert"))
      .toHaveTextContent("Could not load shops.");
  });
});
