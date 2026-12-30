"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/toast";

export function DashboardLogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const queryClient = useQueryClient();

  async function logout() {
    setPending(true);
    try {
      await apiRequest<{ loggedOut: boolean }>("/auth/logout", {
        method: "POST",
      });
      queryClient.removeQueries({ queryKey: ["auth", "me"] });
      queryClient.removeQueries({ queryKey: ["myShops"] });
      notify.info("You have signed out.");
      router.replace("/login");
    } catch (requestError) {
      notify.error(requestError, "Could not sign out. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        onClick={() => void logout()}
        disabled={pending}
        className="min-h-11 rounded-xl border border-emerald-100 bg-white/80 px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-900 disabled:opacity-50"
      >
        {pending ? "Signing out..." : "Sign out"}
      </button>
    </>
  );
}
