import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuth } from "./use-auth";

const mocks = vi.hoisted(() => ({
  apiRequest: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
  apiRequest: mocks.apiRequest,
  ApiRequestError: class ApiRequestError extends Error {
    constructor(
      message: string,
      readonly status: number,
    ) {
      super(message);
    }
  },
}));

function renderAuthHooks() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    );
  }
  return {
    first: renderHook(() => useAuth(), { wrapper: Wrapper }),
    second: renderHook(() => useAuth(), { wrapper: Wrapper }),
  };
}

describe("useAuth", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deduplicates session rehydration across dashboard consumers", async () => {
    mocks.apiRequest.mockResolvedValue({
      user: {
        id: "customer-1",
        name: "Demo",
        email: "demo@example.com",
        role: "CUSTOMER",
        status: "ACTIVE",
      },
    });

    const hooks = renderAuthHooks();

    await waitFor(() => expect(hooks.first.result.current.loading).toBe(false));
    await waitFor(() => expect(hooks.second.result.current.loading).toBe(false));
    expect(hooks.first.result.current.user?.role).toBe("CUSTOMER");
    expect(hooks.second.result.current.user?.role).toBe("CUSTOMER");
    expect(mocks.apiRequest).toHaveBeenCalledTimes(1);
  });
});
