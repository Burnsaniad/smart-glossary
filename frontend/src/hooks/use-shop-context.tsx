"use client";

import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/api";
import type { Shop } from "@/lib/types";

interface ShopContextValue {
  user: ReturnType<typeof useAuth>["user"];
  shops: Shop[];
  selectedShop: Shop | null;
  shopId: string;
  setShopId: (shopId: string) => void;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  retry: () => void;
}

const ShopContext = createContext<ShopContextValue | null>(null);

export function ShopContextProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [requestedShopId, setRequestedShopId] = useState("");
  const shops = useQuery({
    queryKey: ["myShops", user?.id],
    enabled: Boolean(user && (user.role === "SHOP_OWNER" || user.role === "SHOP_STAFF")),
    queryFn: () => apiRequest<{ shops: Shop[] }>("/shops/mine"),
  });
  const selectedShop =
    shops.data?.shops.find((shop) => shop.id === requestedShopId) ?? shops.data?.shops[0] ?? null;

  const value: ShopContextValue = {
    user,
    shops: shops.data?.shops ?? [],
    selectedShop,
    shopId: selectedShop?.id ?? "",
    setShopId: setRequestedShopId,
    isLoading: shops.isLoading,
    isError: shops.isError,
    error: shops.error,
    retry: () => void shops.refetch(),
  };

  return (
    <ShopContext.Provider value={value}>
      {children}
    </ShopContext.Provider>
  );
}

export function useShopContext() {
  const context = useContext(ShopContext);
  if (!context) {
    throw new Error("useShopContext must be used within ShopContextProvider");
  }
  return context;
}
