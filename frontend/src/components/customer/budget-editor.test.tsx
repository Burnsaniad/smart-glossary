import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BudgetEditor } from "./budget-editor";

const mocks = vi.hoisted(() => ({
  apiRequest: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
  apiRequest: mocks.apiRequest,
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

describe("BudgetEditor", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("retrieves the current budget and saves an amount", async () => {
    mocks.apiRequest.mockImplementation(
      async (path: string, init?: RequestInit) => {
        if (path === "/budgets/current") {
          return {
            month: "2026-12",
            budget: { amount: "5000" },
          };
        }
        if (path === "/budgets" && init?.method === "PUT") {
          return { budget: { amount: "6500" } };
        }
        return {};
      },
    );

    const user = userEvent.setup();
    renderWithQuery(<BudgetEditor />);

    await screen.findByDisplayValue("5000");
    const amount = screen.getByLabelText("Monthly amount (৳)");
    await waitFor(() =>
      expect((amount as HTMLInputElement).value).toBe("5000"),
    );
    await user.clear(amount);
    await user.type(amount, "6500");
    await user.click(
      screen.getByRole("button", { name: "Save budget" }),
    );

    await waitFor(() =>
      expect(mocks.apiRequest).toHaveBeenCalledWith("/budgets", {
        method: "PUT",
        body: JSON.stringify({
          month: "2026-12",
          amount: "6500",
        }),
      }),
    );
    expect(
      await screen.findByRole("status"),
    ).toHaveTextContent("Budget saved for 2026-12");
  });

  it("loads a selected month", async () => {
    mocks.apiRequest.mockImplementation(async (path: string) => {
      if (path === "/budgets/2027-01") {
        return {
          month: "2027-01",
          budget: null,
        };
      }
      if (path === "/budgets/current") {
        return {
          month: "2026-12",
          budget: { amount: "5000" },
        };
      }
      return {};
    });

    renderWithQuery(<BudgetEditor />);

    await screen.findByLabelText("Monthly amount (৳)");
    const monthInput = screen.getByLabelText("Budget month");
    fireEvent.change(monthInput, { target: { value: "2027-01" } });

    expect(
      await screen.findByText("No budget has been set for 2027-01."),
    ).toBeVisible();
  });

  it("shows retrieval errors", async () => {
    mocks.apiRequest.mockRejectedValue(new Error("Budget unavailable"));
    renderWithQuery(<BudgetEditor />);
    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent("Budget unavailable");
  });
});
