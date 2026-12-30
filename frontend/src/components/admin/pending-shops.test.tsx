import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PendingShops } from "./pending-shops";

const mocks = vi.hoisted(() => ({
  apiRequest: vi.fn(),
  notifySuccess: vi.fn(),
  notifyError: vi.fn(),
}));

vi.mock("@/lib/api", () => ({ apiRequest: mocks.apiRequest }));
vi.mock("@/lib/toast", () => ({
  notify: { success: mocks.notifySuccess, error: mocks.notifyError },
}));

function renderWithQuery(children: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  );
}

describe("PendingShops", () => {
  afterEach(() => cleanup());
  beforeEach(() => vi.clearAllMocks());

  it("approves a pending shop", async () => {
    mocks.apiRequest
      .mockResolvedValueOnce({
        shops: [{
          id: "shop-1",
          name: "Green Basket",
          address: "14 Market Road",
          status: "PENDING",
          ownerId: "owner-1",
        }],
      })
      .mockResolvedValueOnce({
        shop: { id: "shop-1", status: "APPROVED" },
      })
      .mockResolvedValueOnce({ shops: [] });

    const user = userEvent.setup();
    renderWithQuery(<PendingShops />);
    await user.click(await screen.findByRole("button", { name: "Approve" }));

    await waitFor(() =>
      expect(mocks.apiRequest).toHaveBeenNthCalledWith(
        2,
        "/admin/shops/shop-1/approve",
        { method: "PATCH" },
      ),
    );
    await waitFor(() =>
      expect(mocks.notifySuccess).toHaveBeenCalledWith("Shop approved."),
    );
  });

  it("renders the empty state", async () => {
    mocks.apiRequest.mockResolvedValue({ shops: [] });
    renderWithQuery(<PendingShops />);
    expect(
      await screen.findByText("No pending applications."),
    ).toBeVisible();
  });
});
