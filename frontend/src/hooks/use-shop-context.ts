"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/api";
import type { Shop } from "@/lib/types";

export function useShopContext() {
  const { user } = useAuth();
  const [requestedShopId, setRequestedShopId] = useState("");
  const shops = useQuery({
    queryKey: ["myShops", user?.id],
    enabled: Boolean(user && (user.role === "SHOP_OWNER" || user.role === "SHOP_STAFF")),
    queryFn: () => apiRequest<{ shops: Shop[] }>("/shops/mine"),
  });
  const selectedShop =
    shops.data?.shops.find((shop) => shop.id === requestedShopId) ?? shops.data?.shops[0] ?? null;

  return {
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
}
