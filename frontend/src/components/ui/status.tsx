import { Skeleton } from "@/components/ui/skeleton";

export function LoadingState({ label = "Loading" }: { label?: string }) {
  return (
    <div className="space-y-3 py-4" role="status" aria-label={label}>
      <span className="sr-only">{label}</span>
      <Skeleton className="h-6 w-2/5" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-12 w-3/5" />
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{message}</p>;
}
