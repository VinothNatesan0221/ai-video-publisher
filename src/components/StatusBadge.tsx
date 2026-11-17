const map: Record<string, string> = {
  draft: "badge-draft",
  pending_review: "badge-pending",
  approved: "badge-approved",
  rejected: "badge-rejected",
  publishing: "badge-publishing",
  published: "badge-published",
};

const label: Record<string, string> = {
  draft: "Draft",
  pending_review: "Pending Review",
  approved: "Approved",
  rejected: "Rejected",
  publishing: "Publishing",
  published: "Published",
};

export default function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`badge ${map[status] || "badge-draft"}`}>
      {label[status] || status}
    </span>
  );
}