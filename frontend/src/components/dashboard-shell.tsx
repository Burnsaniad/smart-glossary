"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { apiRequest } from "@/lib/api";
import type { UserRole } from "@/lib/types";
import { useAuth } from "@/hooks/use-auth";
import { LoadingState } from "@/components/ui/status";

const navigation: Record<UserRole, { href: string; label: string }[]> = {
  CUSTOMER: [
    { href: "/customer", label: "Shops" },
    { href: "/customer/lists", label: "Grocery Lists" },
    { href: "/customer/orders", label: "Orders" },
    { href: "/customer/budget", label: "Budget" },
    { href: "/customer/notifications", label: "Notifications" },
  ],
  SHOP_OWNER: [
    { href: "/shop", label: "Dashboard" },
    { href: "/shop/catalogue", label: "Catalogue" },
    { href: "/shop/orders", label: "Orders" },
    { href: "/shop/pickup", label: "Pickup" },
    { href: "/shop/staff", label: "Staff" },
  ],
  SHOP_STAFF: [
    { href: "/shop", label: "Dashboard" },
    { href: "/shop/catalogue", label: "Catalogue" },
    { href: "/shop/orders", label: "Orders" },
    { href: "/shop/pickup", label: "Pickup" },
  ],
  ADMIN: [
    { href: "/admin", label: "Shop approvals" },
  ],
};

export function DashboardShell({
  role,
  title,
  children,
}: {
  role: UserRole;
  title: string;
  children: ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();

  if (loading) return <LoadingState />;
  if (!user) {
    router.replace("/login");
    return null;
  }
  if (user.role !== role) {
    router.replace(role === "CUSTOMER" ? "/customer" : role === "ADMIN" ? "/admin" : "/shop");
    return null;
  }

  async function logout() {
    await apiRequest<{ loggedOut: boolean }>("/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <a href={navigation[role][0].href} className="font-bold">Smart Grocery</a>
          <button onClick={logout} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-slate-700 hover:bg-slate-100">
            Sign out
          </button>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:grid-cols-[220px_1fr]">
        <nav aria-label="Dashboard navigation" className="flex gap-2 overflow-x-auto md:flex-col">
          {navigation[role].map((item) => (
            <a key={item.href} href={item.href} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-white md:min-h-11 md:flex md:items-center">
              {item.label}
            </a>
          ))}
        </nav>
        <main>
          <h1 className="mb-5 text-2xl font-bold">{title}</h1>
          {children}
        </main>
      </div>
    </div>
  );
}
