// The case workflow statuses and their names, in workflow order. The same
// names as the backend (prenup-backend-new/src/tracking/labels.ts), so the
// admin dashboard, the cases filter and the reports all say the same thing.

export const WORKFLOW_STATUSES: { value: string; label: string }[] = [
  { value: "NOT_PAID", label: "Not Paid" },
  { value: "DRAFT", label: "Draft" },
  { value: "COUPLE_SUBMITTED", label: "Couple Submitted" },
  { value: "CM_APPROVED", label: "CM Approved" },
  { value: "PRE_LAWYER_PENDING", label: "Pre-Lawyer Pending" },
  { value: "PRE_LAWYER_COMPLETED", label: "Pre-Lawyer Completed" },
  { value: "LAWYERS_ASSIGNED", label: "Lawyers Assigned" },
  { value: "LAWYER_REVIEW", label: "Lawyer Review" },
  { value: "LAWYER_REVIEW_COMPLETED", label: "Lawyer Review Completed" },
  { value: "LAWYER_ILA_PENDING", label: "ILA Pending" },
  { value: "LAWYER_SIGNOFF_COMPLETE", label: "Lawyer Sign-off Complete" },
  { value: "LAWYER_CLIENT_CONFIRMATION", label: "Lawyer Client Confirmation" },
  { value: "COMPLETED", label: "Completed" },
  { value: "ARCHIVED", label: "Archived" },
  { value: "CANCELLED", label: "Cancelled" },
];

const LABELS: Record<string, string> = Object.fromEntries(
  WORKFLOW_STATUSES.map((s) => [s.value, s.label]),
);

/** The defined name of a workflow status ("—" when there is none). */
export function workflowStatusLabel(status?: string | null): string {
  if (!status) return "—";
  return LABELS[String(status).toUpperCase()] ?? String(status).replace(/_/g, " ");
}
