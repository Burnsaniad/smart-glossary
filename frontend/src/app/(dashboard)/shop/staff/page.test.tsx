import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ShopStaffPage from "./page";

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
      <ShopStaffPage />
    </QueryClientProvider>,
  );
}

describe("ShopStaffPage notifications", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.apiRequest.mockImplementation(async (path: string) => {
      if (path === "/shops/shop-1/staff") return { staff: [] };
      return {};
    });
  });

  it("notifies after staff access is assigned", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(
      screen.getByLabelText("Existing account email"),
      "staff@example.com",
    );
    await user.click(screen.getByRole("button", { name: "Assign staff" }));

    await waitFor(() =>
      expect(mocks.apiRequest).toHaveBeenCalledWith("/shops/shop-1/staff", {
        method: "POST",
        body: JSON.stringify({ email: "staff@example.com" }),
      }),
    );
    await waitFor(() =>
      expect(mocks.notifySuccess).toHaveBeenCalledWith("Staff member assigned."),
    );
  });
});
