import { forwardRef, type InputHTMLAttributes } from "react";

export const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(function Input(props, ref) {
  return (
    <input
      ref={ref}
      className="min-h-11 w-full rounded-xl border border-emerald-200 bg-white/90 px-3 py-2 text-slate-950 shadow-sm shadow-emerald-950/[0.025] placeholder:text-slate-400 transition focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-100"
      {...props}
    />
  );
});
