import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="app-backdrop min-h-screen" aria-busy="true">
      <header className="border-b border-emerald-100/80 bg-white/70 px-4 py-3">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Skeleton className="h-9 w-44" />
          <Skeleton className="h-11 w-24" />
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-6 md:grid-cols-[220px_1fr] sm:px-6">
        <aside className="space-y-2 rounded-2xl border border-white/80 bg-white/65 p-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </aside>
        <section className="space-y-5">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-36 w-full" />
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        </section>
      </div>
    </main>
  );
}
