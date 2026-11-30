"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api";
import type { User } from "@/lib/types";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/status";

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest<{ user: User }>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: String(form.get("name")),
          email: String(form.get("email")),
          phone: String(form.get("phone") || "") || undefined,
          password: String(form.get("password")),
        }),
      });
      router.replace("/customer");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Registration failed",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="auth-backdrop relative isolate flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-20 top-10 -z-10 size-64 rounded-full bg-emerald-300/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 bottom-4 -z-10 size-72 rounded-full bg-violet-300/30 blur-3xl"
      />
      <Card className="!p-0 w-full max-w-sm overflow-hidden rounded-3xl border border-white/80 bg-white shadow-2xl shadow-emerald-950/10">
        <header className="bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-700 px-6 py-4 text-white sm:px-8">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-white backdrop-blur">
            <span
              aria-hidden="true"
              className="grid size-5 place-items-center rounded-full bg-lime-300 text-[10px] text-emerald-950"
            >
              S
            </span>
            SMART GROCERY
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Create customer account
          </h1>
          <p className="mt-2 text-sm leading-6 text-emerald-50/90">
            Set up your account to save lists and manage grocery orders.
          </p>
        </header>
        <form className="space-y-2 px-6 py-4 sm:px-8" onSubmit={submit}>
          {error && <ErrorState message={error} />}
          <label className="block text-sm font-medium text-slate-800">
            Name
            <Input
              className="mt-2 block min-h-9 w-full rounded-xl border-2 border-black px-4 placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-slate-400"
              name="name"
              autoComplete="name"
              placeholder="Your name"
              minLength={2}
              required
            />
          </label>
          <label className="block text-sm font-medium text-slate-800">
            Email
            <Input
              className="mt-2 block min-h-9 w-full rounded-xl border-2 border-black px-4 placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-slate-400"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
            />
          </label>
          <label className="block text-sm font-medium text-slate-800">
            Phone <span className="font-normal text-slate-500">(optional)</span>
            <Input
              className="mt-2 block min-h-9 w-full rounded-xl border-2 border-black px-4 placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-slate-400"
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder="Your phone number"
            />
          </label>
          <label className="block text-sm font-medium text-slate-800">
            Password
            <Input
              className="mt-2 block min-h-9 w-full rounded-xl border-2 border-black px-4 placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-slate-400"
              name="password"
              type="password"
              autoComplete="new-password"
              aria-describedby="password-hint"
              placeholder="Create a password"
              minLength={8}
              required
            />
          </label>
          <p id="password-hint" className="text-xs leading-5 text-slate-600">
            Use at least 8 characters, including an uppercase letter, a
            lowercase letter, and a number.
          </p>
          <Button
            className="w-full rounded-xl py-3"
            type="submit"
            disabled={pending}
          >
            {pending ? "Creating…" : "Create account"}
          </Button>
        </form>
        <footer className="border-t border-emerald-100 bg-gradient-to-r from-emerald-50/80 via-white to-violet-50/60 px-6 py-5 text-center text-sm text-slate-600 sm:px-8">
          Already have an account?{" "}
          <a
            className="rounded-sm font-semibold text-emerald-800 underline decoration-emerald-300 underline-offset-4 hover:text-teal-800 hover:decoration-teal-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            href="/login"
          >
            Sign in
          </a>
        </footer>
      </Card>
    </main>
  );
}
