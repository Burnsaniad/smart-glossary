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
    { href: "/profile", label: "Profile" },
    { href: "/customer", label: "Shops" },
    { href: "/customer/register-shop", label: "Register Your Shop" },
    { href: "/customer/lists", label: "Grocery Lists" },
    { href: "/customer/orders", label: "Orders" },
    { href: "/customer/budget", label: "Budget" },
    { href: "/customer/notifications", label: "Notifications" },
  ],
  SHOP_OWNER: [
    { href: "/profile", label: "Profile" },
    { href: "/shop", label: "Dashboard" },
    { href: "/shop/profile", label: "Shop profile" },
    { href: "/shop/catalogue", label: "Catalogue" },
    { href: "/shop/orders", label: "Orders" },
    { href: "/shop/pickup", label: "Pickup" },
    { href: "/shop/staff", label: "Staff" },
  ],
  SHOP_STAFF: [
    { href: "/profile", label: "Profile" },
    { href: "/shop", label: "Dashboard" },
    { href: "/shop/catalogue", label: "Catalogue" },
    { href: "/shop/orders", label: "Orders" },
    { href: "/shop/pickup", label: "Pickup" },
  ],
  ADMIN: [
    { href: "/profile", label: "Profile" },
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
  const allowedRoles = useMemo(
    () => (Array.isArray(role) ? role : [role]),
    [role],
  );

  useEffect(() => {
    if (!loading && !error) {
      if (!user) router.replace("/login");
      else if (!allowedRoles.includes(user.role))
        router.replace(dashboardForRole(user.role));
    }
  }, [allowedRoles, error, loading, router, user]);

  if (loading) return <LoadingState />;
  if (error)
    return (
      <div className="mx-auto max-w-xl p-6">
        <ErrorState message={error} />
        <button className="mt-3 min-h-11 underline" onClick={retry}>
          Retry session check
        </button>
      </div>
    );
  if (!user || !allowedRoles.includes(user.role)) return null;

  async function logout() {
    setLogoutPending(true);
    setLogoutError("");
    try {
      await apiRequest<{ loggedOut: boolean }>("/auth/logout", {
        method: "POST",
      });
      router.replace("/login");
    } catch (requestError) {
      setLogoutError(
        requestError instanceof Error
          ? requestError.message
          : "Could not sign out.",
      );
    } finally {
      setLogoutPending(false);
    }
  }

  return (
    <div className="app-backdrop min-h-screen">
      <header className="sticky top-0 z-20 border-b border-emerald-100/80 bg-white/80 shadow-sm shadow-emerald-950/[0.035] backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <a
            href={navigation[user.role][0].href}
            className="group inline-flex items-center gap-2.5 font-bold tracking-tight text-slate-950"
          >
            <span
              aria-hidden="true"
              className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-sm font-black text-white shadow-md shadow-emerald-900/20 transition-transform group-hover:-rotate-3"
            >
              S
            </span>
            <span>
              Smart <span className="text-emerald-700">Grocery</span>
            </span>
          </a>
          <button
            onClick={() => void logout()}
            disabled={logoutPending}
            className="min-h-11 rounded-xl border border-emerald-100 bg-white/80 px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-900 disabled:opacity-50"
          >
            {logoutPending ? "Signing out..." : "Sign out"}
          </button>
        </div>
        {logoutError && (
          <p
            className="mx-auto max-w-6xl px-4 pb-3 text-sm text-red-700"
            role="alert"
          >
            {logoutError}
          </p>
        )}
      </header>
      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-6 sm:px-6 lg:gap-8 lg:py-8 md:grid-cols-[220px_1fr]">
        <nav
          aria-label="Dashboard navigation"
          className="flex gap-2 overflow-x-auto rounded-2xl border border-white/80 bg-white/65 p-2 shadow-lg shadow-emerald-950/[0.035] backdrop-blur md:flex-col md:self-start md:p-3"
        >
          <p className="hidden px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-700/70 md:block">
            Workspace
          </p>
          {navigation[user.role].map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap rounded-xl border border-transparent px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-emerald-100 hover:bg-gradient-to-r hover:from-emerald-50 hover:to-teal-50 hover:text-emerald-900 md:min-h-11 md:flex md:items-center"
            >
              {item.label}
            </a>
          ))}
        </nav>
        <main className="min-w-0">
          <div className="mb-5 flex items-center gap-3">
            <span
              aria-hidden="true"
              className="h-8 w-1.5 rounded-full bg-gradient-to-b from-emerald-500 via-teal-500 to-violet-400"
            />
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              {title}
            </h1>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
