import type { Metadata } from "next";
import "./globals.css";
import "react-toastify/dist/ReactToastify.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "Smart Grocery Planner",
  description: "Plan groceries, pre-order, and pick up securely.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
