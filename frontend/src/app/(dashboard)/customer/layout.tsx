import type { ReactNode } from "react";
import { CustomerCartProvider } from "@/hooks/use-customer-cart";

export const instant = false;

export default function CustomerLayout({ children }: { children: ReactNode }) {
  return <CustomerCartProvider>{children}</CustomerCartProvider>;
}
