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
      className={`rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow duration-200 hover:shadow-md sm:p-6 ${className}`}
    >
      {children}
    </CardMotion>
  );
}
