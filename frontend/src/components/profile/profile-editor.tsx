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
        <Card>
          <div className="mb-6 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-slate-600">Email</p>
              <p className="mt-1 break-words font-semibold text-slate-950">
                {profile.data.user.email}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Email cannot be changed here.
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-600">Role</p>
              <p className="mt-1 font-semibold text-slate-950">
                {profile.data.user.role.replaceAll("_", " ")}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-600">
                Account status
              </p>
              <p className="mt-1 font-semibold text-slate-950">
                {profile.data.user.status}
              </p>
            </div>
          </div>

          {validationError && (
            <ErrorState message={validationError} />
          )}
          {update.isError && (
            <ErrorState message={update.error.message} />
          )}
          {update.isSuccess && (
            <p
              className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
              role="status"
            >
              Profile updated.
            </p>
          )}

          <form
            key={`${profile.data.user.id}-${profile.data.user.name}-${profile.data.user.phone ?? ""}`}
            className="space-y-4"
            onSubmit={submit}
          >
            <label
              className="block text-sm font-medium text-slate-800"
              htmlFor="profile-name"
            >
              Name
              <Input
                className="mt-2"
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
              className="block text-sm font-medium text-slate-800"
              htmlFor="profile-phone"
            >
              Phone number
              <Input
                className="mt-2"
                id="profile-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                maxLength={30}
                defaultValue={profile.data.user.phone ?? ""}
                disabled={update.isPending}
              />
            </label>
            <Button
              type="submit"
              disabled={update.isPending || profile.isFetching}
            >
              {update.isPending ? "Saving…" : "Save profile"}
            </Button>
          </form>
        </Card>
      )}
    </>
  );
}
