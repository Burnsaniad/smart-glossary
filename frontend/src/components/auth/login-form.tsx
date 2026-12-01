"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api";
import { dashboardForRole } from "@/lib/navigation";
import type { User } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/status";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const data = await apiRequest<{ user: User }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: String(form.get("email")),
          password: String(form.get("password")),
        }),
      });
      router.replace(dashboardForRole(data.user.role));
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Login failed",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="space-y-5 px-6 py-7 sm:px-8" onSubmit={submit}>
      {error && <ErrorState message={error} />}
      <label className="block text-sm font-medium text-slate-800">
        Email
        <Input
          className="mt-2 block min-h-11 w-full rounded-xl border-2 border-black px-4 placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-slate-400"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
        />
      </label>
      <label className="block text-sm font-medium text-slate-800">
        Password
        <Input
          className="mt-2 block min-h-11 w-full rounded-xl border-2 border-black px-4 placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-slate-400"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          required
        />
      </label>
      <Button
        className="w-full rounded-xl py-3"
        type="submit"
        disabled={pending}
      >
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
