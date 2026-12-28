"use client";

import Link from "next/link";
import { ShopOwnerAnalyticsDashboard } from "@/components/analytics/analytics-dashboard";
import { ShopDashboardContext } from "@/components/shop/shop-dashboard-context";
import { Card } from "@/components/ui/card";
import { useShopContext } from "@/hooks/use-shop-context";

function StaffDashboardShortcuts() {
  const shortcuts = [
    {
      href: "/shop/catalogue",
      title: "Catalogue",
      description: "Browse the shop catalogue.",
      action: "Open catalogue",
    },
    {
      href: "/shop/orders",
      title: "Orders",
      description: "Review and prepare incoming orders.",
      action: "Open orders",
    },
    {
      href: "/shop/pickup",
      title: "Pickup",
      description: "Verify QR or use Order ID fallback.",
      action: "Verify pickup",
    },
  ];
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {shortcuts.map((shortcut) => (
        <Card key={shortcut.href}>
          <h2 className="font-semibold">{shortcut.title}</h2>
          <p className="mt-2 text-sm text-slate-600">{shortcut.description}</p>
          <Link
            className="mt-4 inline-flex min-h-11 items-center font-semibold underline"
            href={shortcut.href}
          >
            {shortcut.action}
          </Link>
        </Card>
      ))}
    </div>
  );
}

export function ShopDashboardView() {
  const { user } = useShopContext();
  return (
    <div className="space-y-5">
      <ShopDashboardContext />
      {user?.role === "SHOP_OWNER" ? (
        <ShopOwnerAnalyticsDashboard />
      ) : (
        <StaffDashboardShortcuts />
      )}
    </div>
  );
}
