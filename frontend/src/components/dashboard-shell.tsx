"use client";

import { useEffect, useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { createContext, useContext, type ReactNode } from "react";
import { dashboardForRole } from "@/lib/navigation";
import type { UserRole } from "@/lib/types";
import { useAuth } from "@/hooks/use-auth";
import { ErrorState, LoadingState } from "@/components/ui/status";
import { DashboardLogoutButton } from "@/components/dashboard-logout-button";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";
import type { Shop } from "@/lib/types";

const navigation: Record<UserRole, { href: string; label: string }[]> = {
  CUSTOMER: [
    { href: "/profile", label: "Profile" },
    { href: "/customer", label: "Dashboard" },
    { href: "/customer/shops", label: "Shop Directory" },
    { href: "/customer/register-shop", label: "Register Your Shop" },
    { href: "/customer/register-shop/status", label: "My Shop Application" },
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
    { href: "/shop/orders", label: "Active Orders" },
    { href: "/shop/orders/history", label: "Order History" },
    { href: "/shop/pickup", label: "Pickup" },
    { href: "/shop/staff", label: "Staff" },
  ],
  SHOP_STAFF: [
    { href: "/profile", label: "Profile" },
    { href: "/shop", label: "Dashboard" },
    { href: "/shop/catalogue", label: "Catalogue" },
    { href: "/shop/orders", label: "Active Orders" },
    { href: "/shop/orders/history", label: "Order History" },
    { href: "/shop/pickup", label: "Pickup" },
  ],
  ADMIN: [
    { href: "/profile", label: "Profile" },
    { href: "/admin", label: "Shop approvals" },
  ],
};

const PersistentDashboardContext = createContext(false);
const routeTitle: Record<string, string> = {
  "/profile": "Personal profile",
  "/customer": "Shopping dashboard",
  "/customer/register-shop": "Register your shop",
  "/customer/lists": "Grocery lists",
  "/customer/budget": "Monthly budget",
  "/customer/orders": "My orders",
  "/customer/orders/[orderId]": "Order details",
  "/customer/lists/[listId]": "Grocery list",
  "/customer/shops": "Shop directory",
  "/customer/shops/[shopId]": "Shop catalogue",
  "/customer/notifications": "Notifications",
  "/admin": "Registered shops",
  "/shop": "Shop dashboard",
  "/shop/profile": "Shop profile",
  "/shop/catalogue": "Catalogue",
  "/shop/orders": "Active orders",
  "/shop/orders/history": "Order history",
  "/shop/pickup": "Pickup verification",
  "/shop/staff": "Staff management",
};

function dashboardRolesForPath(pathname: string): UserRole[] | null {
  if (pathname === "/shop/profile" || pathname === "/shop/staff") {
    return ["SHOP_OWNER"];
  }
  if (pathname.startsWith("/shop")) return ["SHOP_OWNER", "SHOP_STAFF"];
  if (pathname.startsWith("/admin")) return ["ADMIN"];
  if (pathname.startsWith("/customer")) return ["CUSTOMER"];
  if (pathname === "/profile") {
    return ["CUSTOMER", "SHOP_OWNER", "SHOP_STAFF", "ADMIN"];
  }
  return null;
}

export function DashboardShell({
  role,
  title,
  children,
}: {
  role?: UserRole | UserRole[];
  title?: string;
  children: ReactNode;
}) {
  const isPersistentShell = useContext(PersistentDashboardContext);
  if (isPersistentShell) return <>{children}</>;
  return (
    <PersistentDashboardShell role={role} title={title}>
      {children}
    </PersistentDashboardShell>
  );
}

function PersistentDashboardShell({
  role,
  title,
  children,
}: {
  role?: UserRole | UserRole[];
  title?: string;
  children: ReactNode;
}) {
  const { user, loading, error, retry } = useAuth();
  const application = useQuery({
    queryKey: ["myShopApplication"],
    enabled: Boolean(user && (user.role === "CUSTOMER" || user.role === "SHOP_OWNER")),
    retry: false,
    queryFn: () =>
      apiRequest<{ shop: Shop }>("/shops/my-application"),
  });
  const router = useRouter();
  const pathname = usePathname();
  const allowedRoles = useMemo(
    () =>
      role
        ? Array.isArray(role)
          ? role
          : [role]
        : dashboardRolesForPath(pathname) ?? [],
    [pathname, role],
  );
  const resolvedTitle =
    title ??
    Object.entries(routeTitle)
      .sort(([left], [right]) => right.length - left.length)
      .find(([href]) => {
        if (href === "/shop") return pathname === href;
        if (href === "/shop/orders") return pathname === href;
        if (href === "/customer/orders/[orderId]") {
          return /^\/customer\/orders\/[^/]+$/.test(pathname);
        }
        if (href === "/customer/lists/[listId]") {
          return /^\/customer\/lists\/[^/]+$/.test(pathname);
        }
        if (href === "/customer/shops") {
          return pathname === href;
        }
        if (href === "/customer/shops/[shopId]") {
          return /^\/customer\/shops\/[^/]+$/.test(pathname);
        }
        return pathname.startsWith(href);
      })?.[1] ??
    "Dashboard";

  useEffect(() => {
    if (!loading && !error) {
      if (!user) router.replace("/login");
      else if (allowedRoles.length > 0 && !allowedRoles.includes(user.role))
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
  if (!user || (allowedRoles.length > 0 && !allowedRoles.includes(user.role))) return null;

  return (
    <PersistentDashboardContext.Provider value={true}>
      <div className="app-backdrop min-h-screen">
      <header className="sticky top-0 z-20 border-b border-emerald-100/80 bg-white/80 shadow-sm shadow-emerald-950/[0.035] backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <Link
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
          </Link>
          <DashboardLogoutButton />
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-6 sm:px-6 lg:gap-8 lg:py-8 md:grid-cols-[220px_1fr]">
        <nav
          aria-label="Dashboard navigation"
          className="flex gap-2 overflow-x-auto rounded-2xl border border-white/80 bg-white/65 p-2 shadow-lg shadow-emerald-950/[0.035] backdrop-blur md:flex-col md:self-start md:p-3"
        >
          <p className="hidden px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-700/70 md:block">
            Workspace
          </p>
          {navigation[user.role]
            .filter((item) => {
              if (item.label !== "My Shop Application") return true;
              const status = application.data?.shop?.status;
              if (user.role === "SHOP_OWNER") return status === "APPROVED";
              return status === "PENDING";
            })
            .map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              className={`whitespace-nowrap rounded-xl border px-3 py-2 text-sm font-semibold transition md:min-h-11 md:flex md:items-center ${
                pathname === item.href
                  ? "border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-900"
                  : "border-transparent text-slate-700 hover:border-emerald-100 hover:bg-gradient-to-r hover:from-emerald-50 hover:to-teal-50 hover:text-emerald-900"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <main className="min-w-0">
          <div className="mb-5 flex items-center gap-3">
            <span
              aria-hidden="true"
              className="h-8 w-1.5 rounded-full bg-gradient-to-b from-emerald-500 via-teal-500 to-violet-400"
            />
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              {resolvedTitle}
            </h1>
          </div>
          {children}
        </main>
      </div>
      </div>
    </PersistentDashboardContext.Provider>
  );
}
