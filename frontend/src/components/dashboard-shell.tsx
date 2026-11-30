"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { apiRequest } from "@/lib/api";
import { dashboardForRole } from "@/lib/navigation";
import type { UserRole } from "@/lib/types";
import { useAuth } from "@/hooks/use-auth";
import { ErrorState, LoadingState } from "@/components/ui/status";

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
  role: UserRole | UserRole[];
  title: string;
  children: ReactNode;
}) {
  const { user, loading, error, retry } = useAuth();
  const router = useRouter();
  const [logoutPending, setLogoutPending] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const allowedRoles = useMemo(() => Array.isArray(role) ? role : [role], [role]);

  useEffect(() => {
    if (!loading && !error) {
      if (!user) router.replace("/login");
      else if (!allowedRoles.includes(user.role)) router.replace(dashboardForRole(user.role));
    }
  }, [allowedRoles, error, loading, router, user]);

  if (loading) return <LoadingState />;
  if (error) return <div className="mx-auto max-w-xl p-6"><ErrorState message={error} /><button className="mt-3 min-h-11 underline" onClick={retry}>Retry session check</button></div>;
  if (!user || !allowedRoles.includes(user.role)) return null;

  async function logout() {
    setLogoutPending(true);
    setLogoutError("");
    try {
      await apiRequest<{ loggedOut: boolean }>("/auth/logout", { method: "POST" });
      router.replace("/login");
    } catch (requestError) {
      setLogoutError(requestError instanceof Error ? requestError.message : "Could not sign out.");
    } finally {
      setLogoutPending(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <a href={navigation[user.role][0].href} className="font-bold">Smart Grocery</a>
          <button onClick={() => void logout()} disabled={logoutPending} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50">
            {logoutPending ? "Signing out..." : "Sign out"}
          </button>
        </div>
        {logoutError && <p className="mx-auto max-w-6xl px-4 pb-3 text-sm text-red-700" role="alert">{logoutError}</p>}
      </header>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:grid-cols-[220px_1fr]">
        <nav aria-label="Dashboard navigation" className="flex gap-2 overflow-x-auto md:flex-col">
          {navigation[user.role].map((item) => (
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
