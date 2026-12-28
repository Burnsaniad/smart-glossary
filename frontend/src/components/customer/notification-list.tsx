"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/toast";
import type { Notification } from "@/lib/types";

export function NotificationList() {
  const queryClient = useQueryClient();
  const notifications = useQuery({
    queryKey: ["notifications"],
    queryFn: () =>
      apiRequest<{ notifications: Notification[] }>("/notifications"),
  });
  const read = useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ notification: Notification }>(
        `/notifications/${id}/read`,
        { method: "PATCH" },
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
      notify.success("Notification marked as read.");
    },
    onError: (error) =>
      notify.error(error, "Could not mark the notification as read."),
  });

  return (
    <>
      {notifications.isLoading && <LoadingState />}
      {notifications.isError && (
        <ErrorState message="Could not load notifications." />
      )}
      <div className="grid gap-3">
        {notifications.data?.notifications.map((item) => (
          <Card key={item.id}>
            <h2 className="font-semibold">{item.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{item.message}</p>
            {item.status !== "READ" && (
              <button
                onClick={() => read.mutate(item.id)}
                disabled={read.isPending}
                className="mt-3 min-h-11 text-sm font-semibold underline disabled:opacity-50"
              >
                Mark read
              </button>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
