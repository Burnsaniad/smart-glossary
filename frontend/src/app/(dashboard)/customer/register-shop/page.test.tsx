import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Shop } from "@/lib/types";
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
    await user.type(screen.getByLabelText("Shop description"), "Fresh groceries and household essentials");
    await user.selectOptions(screen.getByLabelText("Shop category"), "Grocery Store");
    await user.type(screen.getByLabelText(/Shop phone/), "+880 1700-000000");
    await user.type(screen.getByLabelText("Country"), "Bangladesh");
    await user.type(screen.getByLabelText("Division / state"), "Dhaka");
    await user.type(screen.getByLabelText("District / city"), "Dhaka");
    await user.type(screen.getByLabelText("Area / locality"), "Mirpur");
    await user.type(screen.getByLabelText("Full street address"), "14 Market Road");
    await user.click(screen.getByRole("checkbox", { name: /I confirm/ }));
  }

  it("submits shop details and confirms approval is pending", async () => {
    let resolveRequest: ((value: { shop: Shop }) => void) | undefined;
    mocks.apiRequest.mockReturnValue(
      new Promise<{ shop: Shop }>((resolve) => {
        resolveRequest = resolve;
      }),
    );
    const user = userEvent.setup();
    renderPage(<RegisterShopPage />);
    await fillRequiredFields(user);
    await user.click(screen.getByRole("button", { name: "Submit for approval" }));

    expect(screen.getByRole("button", { name: "Submitting…" })).toBeDisabled();
    expect(mocks.apiRequest).toHaveBeenCalledWith(
      "/shops",
      expect.objectContaining({ method: "POST", body: expect.any(FormData) }),
    );

    await act(async () => resolveRequest?.({
      shop: { id: "shop-1", name: "Green Basket", address: "14 Market Road", status: "PENDING", ownerId: "customer-1" },
    }));
    expect(mocks.notifySuccess).toHaveBeenCalledWith(
      "Shop application submitted.",
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "submitted for admin approval",
    );
  });

  it("allows optional fields to be omitted", async () => {
    mocks.apiRequest.mockResolvedValue({
      shop: { id: "shop-1", name: "Green Basket", address: "14 Market Road", status: "PENDING", ownerId: "customer-1" },
    });
    const user = userEvent.setup();
    renderPage(<RegisterShopPage />);
    await fillRequiredFields(user);
    await user.click(screen.getByRole("button", { name: "Submit for approval" }));

    await screen.findByRole("status");
    expect(mocks.apiRequest).toHaveBeenCalledWith(
      "/shops",
      expect.objectContaining({ method: "POST", body: expect.any(FormData) }),
    );
  });

  it("rejects whitespace-only required values without calling the API", async () => {
    const user = userEvent.setup();
    renderPage(<RegisterShopPage />);
    await user.type(screen.getByLabelText("Shop name"), "  ");
    await user.type(screen.getByLabelText("Full street address"), "     ");
    await user.click(screen.getByRole("button", { name: "Submit for approval" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Shop name must contain at least 3 characters.",
    );
    expect(mocks.apiRequest).not.toHaveBeenCalled();
  });

  it("previews and removes selected shop image and document files", async () => {
    const user = userEvent.setup();
    renderPage(<RegisterShopPage />);
    const logo = new File(["logo"], "shop-logo.png", { type: "image/png" });
    const license = new File(["license"], "business-license.pdf", {
      type: "application/pdf",
    });

    await user.upload(screen.getByLabelText(/Shop logo/), logo);
    await user.upload(screen.getByLabelText(/Business license/), license);

    expect(screen.getByAltText("Selected shop logo preview")).toBeInTheDocument();
    expect(screen.getByText("business-license.pdf")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Remove selected shop logo" }));
    await user.click(screen.getByRole("button", { name: "Remove selected business license" }));

    expect(screen.queryByAltText("Selected shop logo preview")).not.toBeInTheDocument();
    expect(screen.queryByText("business-license.pdf")).not.toBeInTheDocument();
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
