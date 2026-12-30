import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard-shell";
import { ShopContextProvider } from "@/hooks/use-shop-context";

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ShopContextProvider>
      <DashboardShell>{children}</DashboardShell>
    </ShopContextProvider>
  );
}
