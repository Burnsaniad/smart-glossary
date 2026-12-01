import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ShopContextProvider,
  useShopContext,
} from "./use-shop-context";

const mocks = vi.hoisted(() => ({
  apiRequest: vi.fn(),
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({
    user: {
      id: "owner-1",
      name: "Owner",
      email: "owner@example.com",
      role: "SHOP_OWNER",
      status: "ACTIVE",
    },
  }),
}));

vi.mock("@/lib/api", () => ({
  apiRequest: mocks.apiRequest,
}));

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <ShopContextProvider>{children}</ShopContextProvider>
      </QueryClientProvider>
    );
  };
}

describe("useShopContext", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads assigned shops and allows selection changes", async () => {
    mocks.apiRequest.mockResolvedValue({
      shops: [
        {
          id: "shop-1",
          name: "First Shop",
          address: "One Road",
          status: "APPROVED",
          ownerId: "owner-1",
        },
        {
          id: "shop-2",
          name: "Second Shop",
          address: "Two Road",
          status: "APPROVED",
          ownerId: "owner-1",
        },
      ],
    });

    const { result } = renderHook(() => useShopContext(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.shopId).toBe("shop-1");

    act(() => result.current.setShopId("shop-2"));
    expect(result.current.shopId).toBe("shop-2");
    expect(result.current.selectedShop?.name).toBe("Second Shop");
  });
});
