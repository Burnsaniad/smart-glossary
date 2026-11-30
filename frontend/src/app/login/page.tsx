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
      setError(requestError instanceof Error ? requestError.message : "Login failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-6">
      <Card className="w-full">
        <h1 className="text-2xl font-bold">Sign in</h1>
        <form className="mt-6 space-y-4" onSubmit={submit}>
          {error && <ErrorState message={error} />}
          <label className="block text-sm font-medium">Email
            <Input className="mt-1" name="email" type="email" autoComplete="email" required />
          </label>
          <label className="block text-sm font-medium">Password
            <Input className="mt-1" name="password" type="password" autoComplete="current-password" required />
          </label>
          <Button className="w-full" type="submit" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</Button>
        </form>
        <p className="mt-5 text-sm text-slate-600">New customer? <a className="font-semibold underline" href="/register">Create an account</a></p>
      </Card>
    </main>
  );
}
