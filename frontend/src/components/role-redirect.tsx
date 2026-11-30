"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { dashboardForRole } from "@/lib/navigation";
import { LoadingState } from "@/components/ui/status";

export function RoleRedirect() {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading) router.replace(user ? dashboardForRole(user.role) : "/login");
  }, [loading, user, router]);
  return <LoadingState />;
}
