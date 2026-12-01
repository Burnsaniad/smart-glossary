"use client";

import { useQuery } from "@tanstack/react-query";
import { apiRequest, ApiRequestError } from "@/lib/api";
import type { User } from "@/lib/types";

export function useAuth() {
  const session = useQuery({
    queryKey: ["auth", "me"],
    retry: false,
    queryFn: async () => {
      try {
        return await apiRequest<{ user: User }>("/auth/me");
      } catch (requestError: unknown) {
        if (
          requestError instanceof ApiRequestError &&
          requestError.status === 401
        ) {
          return { user: null };
        }
        throw requestError;
      }
    },
  });

  return {
    user: session.data?.user ?? null,
    loading: session.isLoading,
    error: session.isError
      ? session.error instanceof Error
        ? session.error.message
        : "Could not verify session."
      : null,
    retry: () => void session.refetch(),
  };
}
