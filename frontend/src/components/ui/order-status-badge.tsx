const statusColors: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-900",
  ACCEPTED: "bg-blue-100 text-blue-900",
  PREPARING: "bg-indigo-100 text-indigo-900",
  READY_FOR_PICKUP: "bg-purple-100 text-purple-900",
  COMPLETED: "bg-emerald-100 text-emerald-900",
  CANCELLED: "bg-red-100 text-red-900",
  REJECTED: "bg-red-200 text-red-950",
  EXPIRED: "bg-slate-100 text-slate-800",
};

const neutralStatusColor = "bg-slate-100 text-slate-800";

export function OrderStatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${statusColors[status] ?? neutralStatusColor}`}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}
