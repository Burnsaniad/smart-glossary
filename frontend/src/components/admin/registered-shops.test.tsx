import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RegisteredShops } from "./registered-shops";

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

describe("RegisteredShops", () => {
  afterEach(() => cleanup());
  beforeEach(() => vi.clearAllMocks());

  it("shows registered shops and their status", async () => {
    mocks.apiRequest.mockResolvedValue({
      shops: [
        {
          id: "shop-1",
          name: "Green Basket",
          address: "14 Market Road",
          phone: "01700000000",
          status: "APPROVED",
          ownerId: "owner-1",
          owner: { id: "owner-1", name: "Sam Owner", email: "sam@example.com" },
        },
        {
          id: "shop-2",
          name: "Corner Market",
          address: "9 Lake Street",
          status: "PENDING",
          ownerId: "owner-2",
          owner: { id: "owner-2", name: "Pat Owner", email: "pat@example.com" },
        },
      ],
    });

    renderWithQuery(<RegisteredShops />);

    expect(await screen.findByText("Green Basket")).toBeInTheDocument();
    expect(screen.getByText("Corner Market")).toBeInTheDocument();
    expect(screen.getByText("APPROVED")).toBeInTheDocument();
    expect(screen.getByText("PENDING")).toBeInTheDocument();
    expect(screen.getByText("sam@example.com")).toBeInTheDocument();
  });

  it("renders the empty state", async () => {
    mocks.apiRequest.mockResolvedValue({ shops: [] });
    renderWithQuery(<RegisteredShops />);
    expect(
      await screen.findByText("No shops have been registered."),
    ).toBeVisible();
  });
});
