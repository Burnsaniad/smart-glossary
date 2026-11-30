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
      setError(requestError instanceof Error ? requestError.message : "Registration failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-6">
      <Card className="w-full">
        <h1 className="text-2xl font-bold">Create customer account</h1>
        <form className="mt-6 space-y-4" onSubmit={submit}>
          {error && <ErrorState message={error} />}
          <label className="block text-sm font-medium">Name<Input className="mt-1" name="name" minLength={2} required /></label>
          <label className="block text-sm font-medium">Email<Input className="mt-1" name="email" type="email" required /></label>
          <label className="block text-sm font-medium">Phone <span className="text-slate-500">(optional)</span><Input className="mt-1" name="phone" type="tel" /></label>
          <label className="block text-sm font-medium">Password<Input className="mt-1" name="password" type="password" minLength={8} required /></label>
          <p className="text-xs text-slate-500">Use 8+ characters with uppercase, lowercase, and a number.</p>
          <Button className="w-full" type="submit" disabled={pending}>{pending ? "Creating…" : "Create account"}</Button>
        </form>
      </Card>
    </main>
  );
}
