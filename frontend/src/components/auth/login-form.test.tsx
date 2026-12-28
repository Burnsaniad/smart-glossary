import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LoginForm } from "./login-form";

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

describe("LoginForm", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("submits credentials and redirects by role", async () => {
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
    render(<LoginForm />);

    await user.type(screen.getByLabelText("Email"), "demo@example.com");
    await user.type(screen.getByLabelText("Password"), "Password1");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(mocks.apiRequest).toHaveBeenCalledWith("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "demo@example.com",
        password: "Password1",
      }),
    });
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/customer"));
    expect(mocks.notifySuccess).toHaveBeenCalledWith("Welcome back.");
  });

  it("shows API errors and re-enables the submit button", async () => {
    mocks.apiRequest.mockRejectedValue(new Error("Invalid credentials"));
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.type(screen.getByLabelText("Email"), "demo@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() =>
      expect(mocks.notifyError).toHaveBeenCalledWith(
        expect.any(Error),
        "Sign in failed. Check your details and try again.",
      ),
    );
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });
});
