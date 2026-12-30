"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/toast";
import type { User } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function RegisterForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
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
      notify.success("Your account is ready.");
      router.replace("/customer");
    } catch (requestError) {
      notify.error(
        requestError,
        "Registration failed. Check your details and try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="space-y-2 px-6 py-4 sm:px-8" onSubmit={submit}>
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
  );
}
