"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

export function CardMotion({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.section
      initial={reduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.18 }}
      className={className}
    >
      {children}
    </motion.section>
  );
}
