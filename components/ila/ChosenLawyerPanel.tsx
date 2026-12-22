import Link from "next/link";
import { BadgeCheck, Building2, Check, Lock } from "lucide-react";
import LawyerClientContact from "@/components/ila/LawyerClientContact";
import LawyerMessageBox from "@/components/ila/LawyerMessageBox";
import LawyerPhoto from "@/components/ila/LawyerPhoto";
import { profileHref } from "@/components/ila/LawyerCard";
import { describeFee } from "@/lib/lawyerFees";
import { lawyerFirmName } from "@/lib/ila";
import type { LawyerOption } from "@/types/dashboard/lawyer-selection";

/**
 * The partner's solicitor once chosen: who they are and what they charge, who
 * to contact at the firm, that the choice is final, and a box for any further
 * message, all in one place.
 */
export default function ChosenLawyerPanel({
  lawyer,
  caseId,
  selectedAt,
}: {
  lawyer: LawyerOption;
  caseId: string;
  selectedAt?: string | null;
}) {
  const firm = lawyerFirmName(lawyer);
  const fee = describeFee(lawyer);

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E7E7F2] bg-white shadow-[0_10px_25px_-5px_rgba(15,23,42,0.06)]">
      {/* Who */}
      <div className="relative bg-gradient-to-br from-indigo-50 via-white to-violet-50 p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="rounded-[22px] bg-white p-1.5 shadow-[0_10px_24px_-10px_rgba(15,23,42,0.35)]">
            <LawyerPhoto caseId={caseId} lawyer={lawyer} className="h-24 w-24 rounded-[18px]" initialsClassName="text-2xl" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                <Check className="h-3 w-3" strokeWidth={3} />
                Your solicitor
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                <Lock className="h-3 w-3" />
                Final
              </span>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-[1.3rem] font-extrabold tracking-tight text-[#1E1B3C]">
              <span className="truncate">{lawyer.name}</span>
              {lawyer.verified && <BadgeCheck className="h-5 w-5 shrink-0 text-[#6D28D9]" />}
            </p>
            {lawyer.jobTitle && <p className="text-sm text-slate-500">{lawyer.jobTitle}</p>}
            {firm && (
              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-[#5B5B75]">
                <Building2 className="h-4 w-4 shrink-0" />
                {firm}
                {selectedAt && (
                  <span className="text-slate-400"> · chosen {new Date(selectedAt).toLocaleDateString("en-GB")}</span>
                )}
              </p>
            )}
            <Link href={profileHref(lawyer._id)} className="mt-2 inline-block text-sm font-semibold text-indigo-600 hover:underline">
              View full profile
            </Link>
          </div>

          {(fee || lawyer.priceText) && (
            <div className="rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200 sm:min-w-[210px]">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Legal advice fee</p>
              {fee ? (
                <>
                  <p className="mt-0.5 text-lg font-extrabold text-slate-900">
                    {fee.amount} <span className="text-sm font-medium text-slate-500">{fee.basis}</span>
                  </p>
                  <p className="text-xs font-semibold text-indigo-700">{fee.vatLabel}</p>
                  <p className="text-[0.72rem] text-slate-500">{fee.detail}</p>
                </>
              ) : (
                <p className="mt-0.5 text-sm font-semibold text-slate-800">{lawyer.priceText}</p>
              )}
              <p className="mt-1.5 text-[0.7rem] leading-snug text-slate-400">Paid directly to the solicitor.</p>
            </div>
          )}
        </div>

        <p className="mt-5 flex items-start gap-2 rounded-xl bg-white/70 px-3.5 py-2.5 text-[0.825rem] text-slate-600 ring-1 ring-slate-200/70">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
          Your choice is final. If you need a different solicitor, please contact your case manager.
        </p>
      </div>

      {/* Who to contact at the firm */}
      <div className="border-t border-[#E7E7F2] p-6 pb-0">
        <LawyerClientContact lawyer={lawyer} />
      </div>

      {/* Further messages */}
      <div className="p-6">
        {/* Keyed by lawyer: a draft must not carry over to a new one */}
        <LawyerMessageBox key={lawyer._id} caseId={caseId} lawyerName={lawyer.name} />
      </div>
    </div>
  );
}
