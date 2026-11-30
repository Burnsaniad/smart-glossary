export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl items-center px-6">
      <section className="grid w-full gap-8 py-16 md:grid-cols-[1.2fr_.8fr] md:items-center">
        <div>
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Smart Grocery Planner</p>
          <h1 className="max-w-xl text-4xl font-bold tracking-tight text-slate-950 md:text-6xl">
            Plan groceries and collect pre-orders with less waiting.
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-8 text-slate-600">
            Browse approved shops, manage grocery lists, track pickup, and complete orders securely.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a className="inline-flex min-h-11 items-center rounded-lg bg-slate-900 px-5 py-2 font-semibold text-white" href="/login">Sign in</a>
            <a className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-5 py-2 font-semibold" href="/register">Create account</a>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold">How it works</h2>
          <ol className="mt-4 space-y-3 text-sm text-slate-600">
            <li>1. Choose an approved shop.</li>
            <li>2. Build a list or place an order.</li>
            <li>3. Track preparation and pickup.</li>
          </ol>
        </div>
      </section>
    </main>
  );
}
