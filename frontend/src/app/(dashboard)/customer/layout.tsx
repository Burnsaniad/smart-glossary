import type { ReactNode } from "react";
import { CustomerCartProvider } from "@/hooks/use-customer-cart";

export default function CustomerLayout({ children }: { children: ReactNode }) {
  return <CustomerCartProvider>{children}</CustomerCartProvider>;
}
