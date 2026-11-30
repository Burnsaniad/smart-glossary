import type { ButtonHTMLAttributes, ReactNode } from "react";

export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: "primary" | "secondary" | "danger";
}) {
  const variants = {
    primary:
      "bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-900/15 hover:from-emerald-800 hover:via-emerald-700 hover:to-teal-700",
    secondary:
      "border border-emerald-200 bg-white/90 text-emerald-950 shadow-sm hover:border-emerald-300 hover:bg-emerald-50",
    danger:
      "bg-gradient-to-r from-rose-700 to-red-600 text-white shadow-md shadow-red-900/10 hover:from-rose-800 hover:to-red-700",
  };
  return (
    <button
      className={`inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold transition duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
