"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api";
import { dashboardForRole } from "@/lib/navigation";
import type { User } from "@/lib/types";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/status";

export default function LoginPage() {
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
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <Card className="!p-0 w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5">
        <header className="border-b border-slate-200 px-6 py-7 sm:px-8">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold tracking-wide text-slate-700">
            <span
              aria-hidden="true"
              className="grid size-5 place-items-center rounded-full bg-slate-900 text-[10px] text-white"
            >
              S
            </span>
            SMART GROCERY
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Sign in
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Welcome back. Sign in to plan your next shop.
          </p>
        </header>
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
        <footer className="border-t border-slate-200 bg-slate-50/70 px-6 py-5 text-center text-sm text-slate-600 sm:px-8">
          New to Smart Grocery?{" "}
          <a
            className="rounded-sm font-semibold text-slate-950 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700"
            href="/register"
          >
            Create an account
          </a>
        </footer>
      </Card>
    </main>
  );
}
