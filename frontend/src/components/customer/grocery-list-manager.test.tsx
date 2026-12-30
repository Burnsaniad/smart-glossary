import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GroceryListManager } from "./grocery-list-manager";

const mocks = vi.hoisted(() => ({
  apiRequest: vi.fn(),
  confirm: vi.fn(),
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
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>,
  );
}

describe("GroceryListManager", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("confirm", mocks.confirm);
  });

  it("creates a grocery list for the selected approved shop", async () => {
    mocks.apiRequest.mockImplementation(async (path: string, init?: RequestInit) => {
      if (path === "/shops") {
        return {
        shops: [{
          id: "shop-1",
          name: "Green Basket",
          address: "14 Market Road",
          status: "APPROVED",
          ownerId: "owner-1",
        }],
        };
      }
      if (path === "/grocery-lists" && !init) {
        return { lists: [] };
      }
      if (path === "/grocery-lists") {
        return { lists: [] };
      }
      return {
        list: {
          id: "list-1",
          name: "Weekly groceries",
          shopId: "shop-1",
          shop: { id: "shop-1", name: "Green Basket" },
          items: [],
          estimatedTotal: "0",
        },
      };
    });

    const user = userEvent.setup();
    renderWithQuery(<GroceryListManager />);

    await user.type(
      await screen.findByLabelText("List name"),
      "Weekly groceries",
    );
    await user.selectOptions(
      screen.getByLabelText("Shop"),
      "shop-1",
    );
    await user.click(
      screen.getByRole("button", { name: "Create list" }),
    );

    await waitFor(() =>
      expect(mocks.apiRequest).toHaveBeenCalledWith(
        "/grocery-lists",
        {
          method: "POST",
          body: JSON.stringify({
            name: "Weekly groceries",
            shopId: "shop-1",
          }),
        },
      ),
    );
    await waitFor(() =>
      expect(mocks.notifySuccess).toHaveBeenCalledWith("Grocery list created."),
    );
  });

  it("renames a grocery list", async () => {
    mocks.apiRequest.mockImplementation(async (path: string, init?: RequestInit) => {
      if (path === "/shops") return { shops: [] };
      if (path === "/grocery-lists/list-1" && init?.method === "PATCH") {
        return {
          list: {
            id: "list-1",
            name: "New name",
            shopId: "shop-1",
            shop: { id: "shop-1", name: "Green Basket" },
            items: [],
            estimatedTotal: "0",
          },
        };
      }
      if (path === "/grocery-lists") {
        return {
          lists: [{
          id: "list-1",
          name: "Old name",
          shopId: "shop-1",
          shop: { id: "shop-1", name: "Green Basket" },
          items: [],
          estimatedTotal: "0",
          }],
        };
      }
      return { lists: [] };
    });

    const user = userEvent.setup();
    renderWithQuery(<GroceryListManager />);
    await user.click(await screen.findByRole("button", { name: "Rename" }));
    const nameInput = screen.getByDisplayValue("Old name");
    await user.clear(nameInput);
    await user.type(nameInput, "New name");
    await user.click(screen.getByRole("button", { name: "Save name" }));

    await waitFor(() =>
      expect(mocks.apiRequest).toHaveBeenCalledWith(
        "/grocery-lists/list-1",
        {
          method: "PATCH",
          body: JSON.stringify({ name: "New name" }),
        },
      ),
    );
    await waitFor(() =>
      expect(mocks.notifySuccess).toHaveBeenCalledWith("Grocery list updated."),
    );
  });

  it("shows the empty grocery-list state", async () => {
    mocks.apiRequest.mockImplementation(async (path: string) => {
      if (path === "/shops") return { shops: [] };
      if (path === "/grocery-lists") return { lists: [] };
      return {};
    });
    renderWithQuery(<GroceryListManager />);
    const emptyState = await screen.findByText("No grocery lists yet.");
    await waitFor(() => expect(emptyState).toBeVisible());
  });
});
