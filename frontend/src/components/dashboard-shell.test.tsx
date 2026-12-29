import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardShell } from "./dashboard-shell";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  auth: vi.fn(),
  apiRequest: vi.fn(),
  notifyInfo: vi.fn(),
  notifyError: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
  usePathname: () => "/shop",
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: mocks.auth,
}));

vi.mock("@/lib/api", () => ({
  apiRequest: mocks.apiRequest,
}));
vi.mock("@/lib/toast", () => ({
  notify: { info: mocks.notifyInfo, error: mocks.notifyError },
}));

function renderShell(children: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>,
  );
}

describe("DashboardShell", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirects a mismatched route to the authenticated user's dashboard", async () => {
    mocks.auth.mockReturnValue({ user: { role: "CUSTOMER" }, loading: false, error: null, retry: vi.fn() });
    renderShell(<DashboardShell role="ADMIN" title="Admin"><p>Private admin content</p></DashboardShell>);

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/customer"));
    expect(screen.queryByText("Private admin content")).not.toBeInTheDocument();
  });

  it("does not redirect a user away from a matching nested dashboard route", async () => {
    mocks.auth.mockReturnValue({ user: { role: "CUSTOMER" }, loading: false, error: null, retry: vi.fn() });
    renderShell(<DashboardShell role="CUSTOMER" title="Orders"><p>Customer orders</p></DashboardShell>);

    expect(screen.getByText("Customer orders")).toBeVisible();
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("href", "/customer");
    expect(screen.getByRole("link", { name: "Shop Directory" })).toHaveAttribute("href", "/customer/shops");
    expect(screen.getByRole("link", { name: "Register Your Shop" })).toHaveAttribute("href", "/customer/register-shop");
    expect(screen.queryByRole("link", { name: "Shop profile" })).not.toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("redirects an unauthenticated user to login", async () => {
    mocks.auth.mockReturnValue({
      user: null,
      loading: false,
      error: null,
      retry: vi.fn(),
    });

    renderShell(
      <DashboardShell role="CUSTOMER" title="Orders">
        <p>Private customer content</p>
      </DashboardShell>,
    );

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/login"),
    );
    expect(screen.queryByText("Private customer content")).not.toBeInTheDocument();
  });

  it("composes server-like children only after authorization", () => {
    mocks.auth.mockReturnValue({
      user: { role: "ADMIN" },
      loading: false,
      error: null,
      retry: vi.fn(),
    });

    renderShell(
      <DashboardShell role="ADMIN" title="Admin">
        <article>
          <h2>Server-rendered approval content</h2>
        </article>
      </DashboardShell>,
    );

    expect(
      screen.getByRole("heading", { name: "Server-rendered approval content" }),
    ).toBeVisible();
  });

  it("shows shop profile navigation only to owners", () => {
    mocks.auth.mockReturnValue({ user: { role: "SHOP_OWNER" }, loading: false, error: null, retry: vi.fn() });
    renderShell(<DashboardShell role="SHOP_OWNER" title="Profile"><p>Owner profile</p></DashboardShell>);

    expect(screen.getByRole("link", { name: "Shop profile" })).toHaveAttribute("href", "/shop/profile");
    expect(screen.getByRole("link", { name: "Active Orders" })).toHaveAttribute("href", "/shop/orders");
    expect(screen.getByRole("link", { name: "Order History" })).toHaveAttribute("href", "/shop/orders/history");
    expect(screen.queryByRole("link", { name: "Register Your Shop" })).not.toBeInTheDocument();
  });

  it("does not expose shop profile navigation to shop staff", () => {
    mocks.auth.mockReturnValue({ user: { role: "SHOP_STAFF" }, loading: false, error: null, retry: vi.fn() });
    renderShell(<DashboardShell role="SHOP_STAFF" title="Orders"><p>Staff orders</p></DashboardShell>);

    expect(screen.getByText("Staff orders")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Shop profile" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Active Orders" })).toHaveAttribute("href", "/shop/orders");
    expect(screen.getByRole("link", { name: "Order History" })).toHaveAttribute("href", "/shop/orders/history");
  });

  it.each(["CUSTOMER", "SHOP_OWNER", "SHOP_STAFF", "ADMIN"] as const)(
    "shows the personal profile link to %s",
    (role) => {
      mocks.auth.mockReturnValue({ user: { role }, loading: false, error: null, retry: vi.fn() });
      renderShell(<DashboardShell role={role} title="Dashboard"><p>Dashboard content</p></DashboardShell>);

      expect(screen.getByRole("link", { name: "Profile" })).toHaveAttribute("href", "/profile");
    },
  );

  it("notifies about logout failures and allows another attempt", async () => {
    mocks.auth.mockReturnValue({ user: { role: "CUSTOMER" }, loading: false, error: null, retry: vi.fn() });
    mocks.apiRequest.mockImplementation((path: string) => {
      if (path === "/shops/my-application") {
        return Promise.reject(new Error("No application"));
      }
      return Promise.reject(new Error("Network unavailable"));
    });
    renderShell(<DashboardShell role="CUSTOMER" title="Orders"><p>Customer orders</p></DashboardShell>);

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() =>
      expect(mocks.notifyError).toHaveBeenCalledWith(
        expect.any(Error),
        "Could not sign out. Please try again.",
      ),
    );
    expect(screen.getByRole("button", { name: "Sign out" })).toBeEnabled();
  });

  it("logs out successfully and redirects to login", async () => {
    mocks.auth.mockReturnValue({
      user: { role: "CUSTOMER" },
      loading: false,
      error: null,
      retry: vi.fn(),
    });
    mocks.apiRequest.mockImplementation((path: string) =>
      Promise.resolve(
        path === "/shops/my-application"
          ? { shop: { status: "PENDING" } }
          : { loggedOut: true },
      ),
    );

    renderShell(
      <DashboardShell role="CUSTOMER" title="Orders">
        <p>Customer orders</p>
      </DashboardShell>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

    await waitFor(() =>
      expect(mocks.apiRequest).toHaveBeenCalledWith("/auth/logout", {
        method: "POST",
      }),
    );
    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/login"),
    );
    expect(mocks.notifyInfo).toHaveBeenCalledWith("You have signed out.");
  });
});
