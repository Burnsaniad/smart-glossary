import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ProfilePage from "./page";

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

const customer = {
  id: "customer-1",
  name: "Demo Customer",
  email: "customer@demo.example",
  phone: "01700000000",
  role: "CUSTOMER" as const,
  status: "ACTIVE",
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ProfilePage />
    </QueryClientProvider>,
  );
}

describe("ProfilePage", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("displays personal and read-only account information", async () => {
    mocks.apiRequest.mockResolvedValue({ user: customer });
    renderPage();

    expect(await screen.findByDisplayValue("Demo Customer")).toBeVisible();
    expect(screen.getByText("customer@demo.example")).toBeVisible();
    expect(screen.getByDisplayValue("01700000000")).toBeVisible();
    expect(screen.getByText("CUSTOMER")).toBeVisible();
    expect(screen.getByText("ACTIVE")).toBeVisible();
    expect(mocks.apiRequest).toHaveBeenCalledWith("/auth/me");
  });

  it("updates the authenticated profile and displays success feedback", async () => {
    mocks.apiRequest
      .mockResolvedValueOnce({ user: customer })
      .mockResolvedValueOnce({
        user: { ...customer, name: "Updated Customer", phone: null },
      });
    const user = userEvent.setup();
    renderPage();

    const nameInput = await screen.findByLabelText("Name");
    await user.clear(nameInput);
    await user.type(nameInput, "Updated Customer");
    await user.clear(screen.getByLabelText("Phone number"));
    await user.click(screen.getByRole("button", { name: "Save profile" }));

    expect(mocks.apiRequest).toHaveBeenNthCalledWith(2, "/auth/me", {
      method: "PATCH",
      body: JSON.stringify({ name: "Updated Customer", phone: null }),
    });
    await waitFor(() =>
      expect(mocks.notifySuccess).toHaveBeenCalledWith("Profile updated."),
    );
    expect(screen.getByDisplayValue("Updated Customer")).toBeVisible();
    expect(screen.getByLabelText("Phone number")).toHaveValue("");
  });

  it("rejects a whitespace-only name before making an update request", async () => {
    mocks.apiRequest.mockResolvedValue({ user: customer });
    const user = userEvent.setup();
    renderPage();

    const nameInput = await screen.findByLabelText("Name");
    await user.clear(nameInput);
    await user.type(nameInput, "  ");
    await user.click(screen.getByRole("button", { name: "Save profile" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Name must contain at least 2 non-whitespace characters.",
    );
    expect(mocks.apiRequest).toHaveBeenCalledTimes(1);
  });

  it("surfaces API errors without losing the profile form", async () => {
    mocks.apiRequest
      .mockResolvedValueOnce({ user: customer })
      .mockRejectedValueOnce(new Error("Profile could not be saved"));
    const user = userEvent.setup();
    renderPage();

    await screen.findByLabelText("Name");
    await user.click(screen.getByRole("button", { name: "Save profile" }));

    await waitFor(() =>
      expect(mocks.notifyError).toHaveBeenCalledWith(
        expect.any(Error),
        "Could not update your profile.",
      ),
    );
    await waitFor(() => expect(screen.getByRole("button", { name: "Save profile" })).toBeEnabled());
  });
});
