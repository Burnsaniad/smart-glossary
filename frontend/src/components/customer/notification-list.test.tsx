import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationList } from "./notification-list";

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn() }));

vi.mock("@/lib/api", () => ({ apiRequest: mocks.apiRequest }));

function renderWithQuery(children: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  );
}

describe("NotificationList", () => {
  afterEach(() => cleanup());
  beforeEach(() => vi.clearAllMocks());

  it("marks an unread notification as read", async () => {
    mocks.apiRequest
      .mockResolvedValueOnce({
        notifications: [{
          id: "notification-1",
          type: "ORDER_ACCEPTED",
          status: "UNREAD",
          title: "Order accepted",
          message: "The shop accepted your order.",
          createdAt: "2026-12-01T10:00:00Z",
        }],
      })
      .mockResolvedValueOnce({
        notification: {
          id: "notification-1",
          type: "ORDER_ACCEPTED",
          status: "READ",
          title: "Order accepted",
          message: "The shop accepted your order.",
          createdAt: "2026-12-01T10:00:00Z",
        },
      })
      .mockResolvedValueOnce({
        notifications: [{
          id: "notification-1",
          type: "ORDER_ACCEPTED",
          status: "READ",
          title: "Order accepted",
          message: "The shop accepted your order.",
          createdAt: "2026-12-01T10:00:00Z",
        }],
      });

    const user = userEvent.setup();
    renderWithQuery(<NotificationList />);
    await user.click(await screen.findByRole("button", { name: "Mark read" }));

    await waitFor(() =>
      expect(mocks.apiRequest).toHaveBeenNthCalledWith(
        2,
        "/notifications/notification-1/read",
        { method: "PATCH" },
      ),
    );
  });
});
