import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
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
  notifySuccess: vi.fn(),
  notifyError: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
  apiRequest: mocks.apiRequest,
}));
vi.mock("@/lib/toast", () => ({
  notify: { success: mocks.notifySuccess, error: mocks.notifyError },
}));

function renderWithQuery(children: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    ...render(
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>,
    ),
    queryClient,
  };
}

function overview(
  month: string,
  budget: { amount: string } | null,
  orders: object[] = [],
  summary = {
    budgetAmount: budget?.amount ?? null,
    totalSpent: "0.00",
    remainingBudget: budget?.amount ?? null,
    overspentAmount: budget ? "0.00" : null,
    usagePercentage: budget ? 0 : null,
  },
) {
  return { month, budget, summary, orders };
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
          return overview(
            "2026-12",
            { amount: "5000" },
            [
              {
                id: "12345678",
                status: "PENDING",
                total: "850.00",
                createdAt: "2026-12-28T10:30:00.000Z",
                completedAt: null,
                countsTowardBudget: false,
              },
              {
                id: "87654321",
                status: "COMPLETED",
                total: "1250.00",
                createdAt: "2026-12-27T16:15:00.000Z",
                completedAt: "2026-12-28T11:00:00.000Z",
                countsTowardBudget: true,
              },
            ],
            {
              budgetAmount: "5000.00",
              totalSpent: "1250.00",
              remainingBudget: "3750.00",
              overspentAmount: "0.00",
              usagePercentage: 25,
            },
          );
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
    expect(screen.getByText("৳5,000.00")).toBeVisible();
    expect(screen.getAllByText("৳1,250.00")).toHaveLength(2);
    expect(screen.getByText("৳3,750.00")).toBeVisible();
    expect(screen.getByText("25%")).toBeVisible();
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "25",
    );
    const orderRows = screen.getAllByRole("row");
    expect(orderRows[1]).toHaveTextContent("#12345678");
    expect(orderRows[1]).toHaveTextContent("PENDING");
    expect(orderRows[2]).toHaveTextContent("#87654321");
    expect(orderRows[2]).toHaveTextContent("COMPLETED");
    expect(orderRows[2]).toHaveTextContent("Counts toward this month");
    expect(screen.getAllByRole("time")[0]).toHaveAttribute(
      "dateTime",
      "2026-12-28T10:30:00.000Z",
    );
    expect(screen.getAllByRole("time")[2]).toHaveAttribute(
      "dateTime",
      "2026-12-28T11:00:00.000Z",
    );
    const amount = screen.getByLabelText("Monthly amount (৳)");
    await waitFor(() =>
      expect((amount as HTMLInputElement).value).toBe("5000"),
    );
    await user.clear(amount);
    await user.type(amount, "6500");
    await user.click(screen.getByRole("button", { name: "Save budget" }));

    await waitFor(() =>
      expect(mocks.apiRequest).toHaveBeenCalledWith("/budgets", {
        method: "PUT",
        body: JSON.stringify({
          month: "2026-12",
          amount: "6500",
        }),
      }),
    );
    await waitFor(() =>
      expect(mocks.notifySuccess).toHaveBeenCalledWith("Monthly budget saved."),
    );
  });

  it("loads a selected month", async () => {
    mocks.apiRequest.mockImplementation(async (path: string) => {
      if (path === "/budgets/2027-01") {
        return overview("2027-01", null);
      }
      if (path === "/budgets/current") {
        return overview("2026-12", { amount: "5000" });
      }
      return {};
    });

    renderWithQuery(<BudgetEditor />);

    await screen.findByLabelText("Monthly amount (৳)");
    const monthInput = screen.getByLabelText("Budget month");
    fireEvent.change(monthInput, { target: { value: "2027-01" } });

    await waitFor(() => {
      expect(
        screen.getByText("No budget has been set for 2027-01."),
      ).toBeVisible();
      expect(screen.getByText("Set a budget to see what remains.")).toBeVisible();
      expect(
        screen.getByText("No orders were placed or completed in 2027-01."),
      ).toBeVisible();
    });
  });

  it("refreshes the summary after order completion", async () => {
    const pending = overview("2026-12", { amount: "100.00" }, [], {
      budgetAmount: "100.00",
      totalSpent: "0.00",
      remainingBudget: "100.00",
      overspentAmount: "0.00",
      usagePercentage: 0,
    });
    const completed = overview("2026-12", { amount: "100.00" }, [], {
      budgetAmount: "100.00",
      totalSpent: "60.00",
      remainingBudget: "40.00",
      overspentAmount: "0.00",
      usagePercentage: 60,
    });
    let requestCount = 0;
    mocks.apiRequest.mockImplementation(async (path: string) => {
      if (path === "/budgets/current") {
        requestCount += 1;
        return requestCount === 1 ? pending : completed;
      }
      return {};
    });

    const { queryClient } = renderWithQuery(<BudgetEditor />);
    await waitFor(() => expect(screen.getByText("৳0.00")).toBeVisible());
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ["budget", "current"] });
    });

    await waitFor(() => {
      expect(screen.getByText("৳60.00")).toBeVisible();
      expect(screen.getByText("৳40.00")).toBeVisible();
    });
  });

  it("paginates longer order history", async () => {
    mocks.apiRequest.mockImplementation(async (path: string) => {
      if (path === "/budgets/current") {
        return overview(
          "2026-12",
          { amount: "5000" },
          Array.from({ length: 11 }, (_, index) => ({
            id: `order-${String(index).padStart(8, "0")}`,
            status: "CANCELLED",
            total: "10.00",
            createdAt: new Date(
              Date.UTC(2026, 11, 28, 12, 0, 0) - index * 60_000,
            ).toISOString(),
            completedAt: null,
            countsTowardBudget: false,
          })),
        );
      }
      return {};
    });

    const user = userEvent.setup();
    renderWithQuery(<BudgetEditor />);
    expect(await screen.findByText("Page 1 of 2")).toBeVisible();
    expect(screen.getAllByRole("row")).toHaveLength(11);
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("Page 2 of 2")).toBeVisible();
    expect(screen.getAllByRole("row")).toHaveLength(2);
  });

  it("shows retrieval errors", async () => {
    mocks.apiRequest.mockRejectedValue(new Error("Budget unavailable"));
    renderWithQuery(<BudgetEditor />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Budget unavailable",
    );
  });
});
