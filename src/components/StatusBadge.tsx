export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    approved: "bg-emerald-100 text-emerald-800 border-emerald-200",
    published: "bg-emerald-100 text-emerald-800 border-emerald-200",
    pending: "bg-amber-100 text-amber-800 border-amber-200",
    changes_required: "bg-orange-100 text-orange-800 border-orange-200",
    rejected: "bg-red-100 text-red-800 border-red-200",
    suspended: "bg-red-100 text-red-800 border-red-200",
    draft: "bg-stone-100 text-stone-700 border-stone-200",
  };

  const labels: Record<string, string> = {
    approved: "Approved · Active",
    published: "Published Live",
    pending: "Pending Review",
    changes_required: "Changes Required",
    rejected: "Rejected",
    suspended: "Suspended",
    draft: "Draft",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${
        styles[status] || "bg-stone-100 text-stone-700 border-stone-200"
      }`}
    >
      {labels[status] || status}
    </span>
  );
}
