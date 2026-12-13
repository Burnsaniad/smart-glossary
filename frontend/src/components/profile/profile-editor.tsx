"use client";

import { useState, type FormEvent } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState, LoadingState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import type { User } from "@/lib/types";

const PROFILE_QUERY_KEY = ["auth", "me"];

export function ProfileEditor() {
  const queryClient = useQueryClient();
  const [validationError, setValidationError] = useState("");
  const profile = useQuery({
    queryKey: PROFILE_QUERY_KEY,
    queryFn: () =>
      apiRequest<{ user: User }>("/auth/me"),
  });
  const update = useMutation({
    mutationFn: (input: { name: string; phone: string | null }) =>
      apiRequest<{ user: User }>("/auth/me", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(PROFILE_QUERY_KEY, data);
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError("");
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const phone = String(form.get("phone") ?? "").trim();

    if (name.length < 2) {
      setValidationError(
        "Name must contain at least 2 non-whitespace characters.",
      );
      return;
    }
    if (name.length > 100) {
      setValidationError("Name cannot be longer than 100 characters.");
      return;
    }
    if (phone.length > 30) {
      setValidationError(
        "Phone number cannot be longer than 30 characters.",
      );
      return;
    }

    update.mutate({ name, phone: phone || null });
  }

  return (
    <>
      {profile.isLoading && (
        <LoadingState label="Loading your profile…" />
      )}
      {profile.isError && (
        <ErrorState message={profile.error.message} />
      )}
      {profile.data?.user && (
        <Card className="p-5 sm:p-7 lg:p-8">
          <div className="mb-7 border-b border-emerald-100 pb-6">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
              Account
            </p>
            <h2 className="mt-2 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
              Personal information
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              Review your account details and update your name or phone number.
            </p>
          </div>

          <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200/80 bg-white/75 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Email
              </p>
              <p className="mt-2 break-words font-semibold text-slate-950">
                {profile.data.user.email}
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Email cannot be changed here.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white/75 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Role
              </p>
              <p className="mt-2 font-semibold text-slate-950">
                {profile.data.user.role.replaceAll("_", " ")}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white/75 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Account status
              </p>
              <p className="mt-2 font-semibold text-slate-950">
                {profile.data.user.status}
              </p>
            </div>
          </div>

          <form
            key={`${profile.data.user.id}-${profile.data.user.name}-${profile.data.user.phone ?? ""}`}
            className="grid gap-5 sm:grid-cols-2"
            onSubmit={submit}
          >
            <div className="space-y-3 sm:col-span-2">
              {validationError && <ErrorState message={validationError} />}
              {update.isError && (
                <ErrorState message={update.error.message} />
              )}
              {update.isSuccess && (
                <p
                  className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
                  role="status"
                >
                  Profile updated.
                </p>
              )}
            </div>
            <label
              className="grid gap-2 text-sm font-semibold text-slate-700"
              htmlFor="profile-name"
            >
              <span>Name</span>
              <Input
                id="profile-name"
                name="name"
                autoComplete="name"
                minLength={2}
                maxLength={100}
                defaultValue={profile.data.user.name}
                required
                disabled={update.isPending}
              />
            </label>
            <label
              className="grid gap-2 text-sm font-semibold text-slate-700"
              htmlFor="profile-phone"
            >
              <span>Phone number</span>
              <Input
                id="profile-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                maxLength={30}
                defaultValue={profile.data.user.phone ?? ""}
                disabled={update.isPending}
              />
            </label>
            <div className="flex flex-col gap-3 border-t border-emerald-100 pt-5 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-500">
                Email, role, and account status are managed separately.
              </p>
              <Button
                className="w-full sm:w-auto"
                type="submit"
                disabled={update.isPending || profile.isFetching}
              >
                {update.isPending ? "Saving…" : "Save profile"}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </>
  );
}
