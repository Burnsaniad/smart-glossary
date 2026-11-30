"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.section
      initial={reduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.18 }}
      className={`rounded-2xl border border-emerald-100/90 bg-gradient-to-br from-white via-white to-emerald-50/70 p-5 shadow-lg shadow-emerald-950/[0.045] ring-1 ring-white/80 transition-shadow duration-200 hover:shadow-xl hover:shadow-emerald-950/[0.08] ${className}`}
    >
      {children}
    </motion.section>
  );
}
