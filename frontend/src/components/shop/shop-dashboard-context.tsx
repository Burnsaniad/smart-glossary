"use client";

import { Card } from "@/components/ui/card";
import { ShopContextPicker } from "@/components/shop-context-picker";
import { useShopContext } from "@/hooks/use-shop-context";

export function ShopDashboardContext() {
  const {
    shops,
    shopId,
    setShopId,
    isLoading,
    isError,
    error,
    retry,
  } = useShopContext();

  return (
    <Card className="mb-5">
      <ShopContextPicker
        shops={shops}
        shopId={shopId}
        onChange={setShopId}
        isLoading={isLoading}
        error={
          isError
            ? error?.message ?? "Could not load shop access."
            : undefined
        }
        onRetry={retry}
      />
    </Card>
  );
}
