"use client";

import type { Shop } from "@/lib/types";
import { ErrorState, LoadingState } from "@/components/ui/status";

export function ShopContextPicker({
  shops,
  shopId,
  onChange,
  isLoading,
  error,
  onRetry,
}: {
  shops: Shop[];
  shopId: string;
  onChange: (shopId: string) => void;
  isLoading: boolean;
  error?: string;
  onRetry: () => void;
}) {
  if (isLoading) return <LoadingState label="Loading your shop access..." />;
  if (error) return <div><ErrorState message={error} /><button className="mt-2 min-h-11 underline" onClick={onRetry}>Retry</button></div>;
  if (shops.length === 0) {
    return <p className="text-sm text-slate-600">No shop is assigned to this account.</p>;
  }
  if (shops.length === 1) {
    return <p className="text-sm font-medium">{shops[0]?.name} <span className="text-slate-500">({shops[0]?.status.toLowerCase()})</span></p>;
  }
  return (
    <label className="block text-sm font-medium">
      Shop
      <select
        className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3"
        value={shopId}
        onChange={(event) => onChange(event.target.value)}
      >
        {shops.map((shop) => <option key={shop.id} value={shop.id}>{shop.name} ({shop.status.toLowerCase()})</option>)}
      </select>
    </label>
  );
}
