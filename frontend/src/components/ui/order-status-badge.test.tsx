import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OrderStatusBadge } from "./order-status-badge";

describe("OrderStatusBadge", () => {
  it.each([
    ["PENDING", "bg-amber-100 text-amber-900"],
    ["ACCEPTED", "bg-blue-100 text-blue-900"],
    ["PREPARING", "bg-indigo-100 text-indigo-900"],
    ["READY_FOR_PICKUP", "bg-purple-100 text-purple-900"],
    ["COMPLETED", "bg-emerald-100 text-emerald-900"],
    ["CANCELLED", "bg-red-100 text-red-900"],
    ["REJECTED", "bg-red-200 text-red-950"],
    ["EXPIRED", "bg-slate-100 text-slate-800"],
  ])("styles %s status", (status, colorClasses) => {
    render(<OrderStatusBadge status={status} />);
    const badge = screen.getByText(status.replaceAll("_", " "));

    expect(badge).toHaveClass(colorClasses);
  });

  it("uses a neutral style for unknown statuses", () => {
    render(<OrderStatusBadge status="AWAITING_PAYMENT" />);
    const badge = screen.getByText("AWAITING PAYMENT");

    expect(badge).toHaveClass("bg-slate-100 text-slate-800");
  });
});
