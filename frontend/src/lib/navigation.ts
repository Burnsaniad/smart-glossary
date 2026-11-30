import type { UserRole } from "@/lib/types";

export function dashboardForRole(role: UserRole): string {
  if (role === "CUSTOMER") return "/customer";
  if (role === "ADMIN") return "/admin";
  return "/shop";
}
