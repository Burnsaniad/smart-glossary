export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return <p className="py-8 text-center text-sm text-slate-500" role="status">{label}</p>;
}

export function ErrorState({ message }: { message: string }) {
  return <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{message}</p>;
}
