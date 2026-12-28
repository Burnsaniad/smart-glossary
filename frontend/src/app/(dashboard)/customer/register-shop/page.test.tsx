import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RegisterShopPage from "./page";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  apiRequest: vi.fn(),
  notifySuccess: vi.fn(),
  notifyError: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock("@/lib/api", () => ({
  apiRequest: mocks.apiRequest,
}));
vi.mock("@/lib/toast", () => ({
  notify: { success: mocks.notifySuccess, error: mocks.notifyError },
}));

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

function renderPage(children: ReactNode) {
  return render(
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>,
  );
}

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

describe("RegisterShopPage", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  async function fillRequiredFields(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText("Shop name"), "Green Basket");
    await user.type(screen.getByLabelText("Address"), "14 Market Road");
  }

  it("submits shop details, confirms approval is pending, then redirects to the owner dashboard", async () => {
    let resolveRequest: (() => void) | undefined;
    mocks.apiRequest.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveRequest = resolve;
      }),
    );
    const user = userEvent.setup();
    renderPage(<RegisterShopPage />);
    await fillRequiredFields(user);
    await user.type(screen.getByLabelText(/Phone/), "+880 1700-000000");
    await user.click(screen.getByRole("button", { name: "Submit for approval" }));

    expect(screen.getByRole("button", { name: "Submitting…" })).toBeDisabled();
    expect(mocks.apiRequest).toHaveBeenCalledWith("/shops", {
      method: "POST",
      body: JSON.stringify({
        name: "Green Basket",
        address: "14 Market Road",
        phone: "+880 1700-000000",
      }),
    });

    await act(async () => resolveRequest?.());
    expect(mocks.notifySuccess).toHaveBeenCalledWith(
      "Shop application submitted.",
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "submitted for admin approval",
    );
    await waitFor(
      () => expect(mocks.replace).toHaveBeenCalledWith("/shop"),
      { timeout: 2000 },
    );
  });

  it("omits an empty optional phone number", async () => {
    mocks.apiRequest.mockResolvedValue({});
    const user = userEvent.setup();
    renderPage(<RegisterShopPage />);
    await fillRequiredFields(user);
    await user.click(screen.getByRole("button", { name: "Submit for approval" }));

    await screen.findByRole("status");
    expect(mocks.apiRequest).toHaveBeenCalledWith("/shops", {
      method: "POST",
      body: JSON.stringify({
        name: "Green Basket",
        address: "14 Market Road",
      }),
    });
  });

  it("rejects whitespace-only required values without calling the API", async () => {
    const user = userEvent.setup();
    renderPage(<RegisterShopPage />);
    await user.type(screen.getByLabelText("Shop name"), "  ");
    await user.type(screen.getByLabelText("Address"), "     ");
    await user.click(screen.getByRole("button", { name: "Submit for approval" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Shop name must contain at least 2 non-whitespace characters.",
    );
    expect(mocks.apiRequest).not.toHaveBeenCalled();
  });

  it("shows API failures and allows the form to be retried", async () => {
    mocks.apiRequest.mockRejectedValueOnce(new Error("Registration is unavailable"));
    const user = userEvent.setup();
    renderPage(<RegisterShopPage />);
    await fillRequiredFields(user);
    await user.click(screen.getByRole("button", { name: "Submit for approval" }));

    await waitFor(() =>
      expect(mocks.notifyError).toHaveBeenCalledWith(
        expect.any(Error),
        "Shop registration failed. Please try again.",
      ),
    );
    expect(screen.getByRole("button", { name: "Submit for approval" })).toBeEnabled();
    await waitFor(() => expect(mocks.apiRequest).toHaveBeenCalledTimes(1));
  });
});
