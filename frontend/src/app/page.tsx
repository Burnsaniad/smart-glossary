export default function Home() {
  return (
    <main className="relative isolate flex min-h-screen items-center overflow-hidden px-4 py-10 sm:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-12 -z-10 size-72 rounded-full bg-emerald-300/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 bottom-0 -z-10 size-80 rounded-full bg-violet-300/25 blur-3xl"
      />
      <section className="mx-auto grid w-full max-w-7xl items-center gap-10 py-8 md:grid-cols-[1.08fr_.92fr] md:gap-14 md:py-16">
        <div className="py-4">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-200/80 bg-white/75 px-4 py-2 text-xs font-bold uppercase tracking-[0.17em] text-emerald-800 shadow-sm backdrop-blur">
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-gradient-to-r from-lime-500 to-emerald-600"
            />
            Smart Grocery Planner
          </div>
          <h1 className="max-w-3xl text-4xl font-extrabold leading-[1.08] tracking-tight text-slate-950 sm:text-5xl md:text-6xl lg:text-7xl">
            Plan groceries and collect pre-orders with{" "}
            <span className="bg-gradient-to-r from-emerald-700 via-teal-600 to-violet-600 bg-clip-text pb-2 text-transparent">
              less waiting.
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
            Browse local shops, keep your lists in order, and spend less time
            waiting when it is time to pick up.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              className="inline-flex min-h-12 items-center rounded-xl bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-600 px-6 py-3 font-semibold text-white shadow-lg shadow-emerald-900/20 transition hover:-translate-y-0.5 hover:from-emerald-800 hover:to-teal-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              href="/login"
            >
              Sign in
            </a>
            <a
              className="inline-flex min-h-12 items-center rounded-xl border border-emerald-200 bg-white/80 px-6 py-3 font-semibold text-emerald-950 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              href="/register"
            >
              Create account
            </a>
          </div>
          <p className="mt-5 text-sm text-slate-500">
            Simple planning for a smoother shop and pickup.
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-lg">
          <div
            aria-hidden="true"
            className="absolute -right-4 -top-5 size-24 rounded-[2rem] bg-gradient-to-br from-amber-200 to-orange-300 opacity-80 blur-[1px] sm:-right-7 sm:-top-8 sm:size-32"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-5 -left-4 size-28 rounded-full bg-gradient-to-br from-emerald-300 to-teal-500 opacity-70 blur-[1px] sm:-bottom-7 sm:-left-7 sm:size-36"
          />
          <div className="relative overflow-hidden rounded-[2rem] border border-white/80 bg-white/80 p-5 shadow-2xl shadow-emerald-950/10 backdrop-blur-xl sm:p-7">
            <div className="rounded-[1.5rem] bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-700 p-6 text-white shadow-lg shadow-emerald-900/20 sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-100/80">
                    A simpler routine
                  </p>
                  <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                    Your shop, your plan.
                  </h2>
                </div>
                <span
                  aria-hidden="true"
                  className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15 text-xl font-black ring-1 ring-white/20"
                >
                  SG
                </span>
              </div>
              <div className="mt-7 space-y-3">
                {[
                  ["01", "Choose an approved shop"],
                  ["02", "Build a list or place an order"],
                  ["03", "Track preparation and pickup"],
                ].map(([number, label]) => (
                  <div
                    key={number}
                    className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-lime-300 text-xs font-extrabold text-emerald-950">
                      {number}
                    </span>
                    <p className="text-sm font-semibold text-white sm:text-base">
                      {label}
                    </p>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/80 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800/70">
                  Plan
                </p>
                <p className="mt-1 font-bold text-emerald-950">
                  Lists & budget
                </p>
              </div>
              <div className="rounded-2xl border border-violet-100 bg-violet-50/80 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-violet-800/70">
                  Collect
                </p>
                <p className="mt-1 font-bold text-violet-950">QR pickup</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
