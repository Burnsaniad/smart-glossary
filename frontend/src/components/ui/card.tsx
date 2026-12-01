import type { ReactNode } from "react";
import { CardMotion } from "@/components/ui/card-motion";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <CardMotion
      className={`rounded-2xl border border-emerald-100/90 bg-gradient-to-br from-white via-white to-emerald-50/70 p-5 shadow-lg shadow-emerald-950/[0.045] ring-1 ring-white/80 transition-shadow duration-200 hover:shadow-xl hover:shadow-emerald-950/[0.08] ${className}`}
    >
      {children}
    </CardMotion>
  );
}
