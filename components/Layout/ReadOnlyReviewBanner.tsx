"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Info } from "lucide-react";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";

// Every questionnaire form the reviewing partner can open from the dashboard's
// "Review (Read-only)" buttons. Final Review is where they act, so it has its
// own message instead.
const FORM_PAGES = [
  "personal-info",
  "legal-declaration",
  "family",
  "individual_assets",
  "income_revenue",
  "liabilities_debts",
  "partner-personal-info",
  "partner-legal-declaration",
  "partner-family",
  "partner-individual_assets",
  "partner-income_revenue",
  "partner-liabilities_debts",
  "joint-assets",
  "joint-income-revenue",
  "joint-liabilities-debts",
  "matrimonial-agreement",
];

/**
 * Shown to the partner reviewing the agreement (their partner has submitted
 * it). Every form is read-only for them until they press "Make Changes" on
 * Final Review & Confirmation, which ends the review.
 */
export default function ReadOnlyReviewBanner() {
  const pathname = usePathname();
  const { isMyTurnToApprove } = useJointSectionStatus();

  const page = pathname.replace(/^\/dashboard\//, "").split("/")[0];
  if (!isMyTurnToApprove || !FORM_PAGES.includes(page)) return null;

  return (
    <div className="bg-[#F8FAFC] px-4 pt-6 sm:px-8 lg:px-12">
      <div
        role="note"
        className="mx-auto max-w-5xl rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] text-slate-600 shadow-xs"
      >
        <p className="flex items-center gap-1.5 font-semibold text-slate-800">
          <Info className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
          Read-only review
        </p>
        <p className="mt-1.5">
          You are viewing the information submitted for this agreement. You cannot
          edit these details in this section.
        </p>
        <p className="mt-1.5">
          To make changes or approve the agreement, go to{" "}
          <Link
            href="/dashboard/final-review-confirmation"
            className="font-semibold text-slate-800 underline-offset-2 hover:text-indigo-700 hover:underline"
          >
            Final Review &amp; Confirmation
          </Link>{" "}
          on your dashboard.
        </p>
      </div>
    </div>
  );
}
