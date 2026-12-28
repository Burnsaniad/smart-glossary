import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RegisterForm } from "./register-form";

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

describe("RegisterForm", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("registers a customer and redirects to the customer area", async () => {
    mocks.apiRequest.mockResolvedValue({
      user: {
        id: "customer-1",
        name: "Demo",
        email: "demo@example.com",
        role: "CUSTOMER",
        status: "ACTIVE",
      },
    });
    const user = userEvent.setup();
    render(<RegisterForm />);

    await user.type(screen.getByLabelText("Name"), "Demo");
    await user.type(screen.getByLabelText("Email"), "demo@example.com");
    await user.type(screen.getByLabelText(/Phone/), "01700000000");
    await user.type(screen.getByLabelText("Password"), "Password1");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(mocks.apiRequest).toHaveBeenCalledWith("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Demo",
        email: "demo@example.com",
        phone: "01700000000",
        password: "Password1",
      }),
    });
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/customer"));
    expect(mocks.notifySuccess).toHaveBeenCalledWith("Your account is ready.");
  });

  it("omits an empty optional phone number", async () => {
    mocks.apiRequest.mockResolvedValue({});
    const user = userEvent.setup();
    render(<RegisterForm />);

    await user.type(screen.getByLabelText("Name"), "Demo");
    await user.type(screen.getByLabelText("Email"), "demo@example.com");
    await user.type(screen.getByLabelText("Password"), "Password1");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(mocks.apiRequest).toHaveBeenCalledWith("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Demo",
        email: "demo@example.com",
        password: "Password1",
      }),
    });
  });

  it("shows registration failures and allows retry", async () => {
    mocks.apiRequest.mockRejectedValue(new Error("Registration unavailable"));
    const user = userEvent.setup();
    render(<RegisterForm />);

    await user.type(screen.getByLabelText("Name"), "Demo");
    await user.type(screen.getByLabelText("Email"), "demo@example.com");
    await user.type(screen.getByLabelText("Password"), "Password1");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() =>
      expect(mocks.notifyError).toHaveBeenCalledWith(
        expect.any(Error),
        "Registration failed. Check your details and try again.",
      ),
    );
    expect(screen.getByRole("button", { name: "Create account" })).toBeEnabled();
  });
});
