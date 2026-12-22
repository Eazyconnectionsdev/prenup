import { BadgeCheck, Building2, Check, Lock } from "lucide-react";
import LawyerContactList from "@/components/ila/LawyerContactList";
import LawyerMessageBox from "@/components/ila/LawyerMessageBox";
import { lawyerFirmName, lawyerInitials } from "@/lib/ila";
import type { LawyerOption } from "@/types/dashboard/lawyer-selection";

/**
 * The partner's solicitor once chosen: who they are, that the choice is final,
 * and a box for any further message, all in one place.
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

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E7E7F2] bg-white shadow-[0_10px_25px_-5px_rgba(15,23,42,0.06)]">
      {/* Who */}
      <div className="relative bg-gradient-to-br from-indigo-50 via-white to-violet-50 p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[18px] bg-gradient-to-br from-[#E02693] to-[#8B23E3] text-xl font-bold text-white shadow-md shadow-fuchsia-600/20">
            {lawyerInitials(lawyer.name)}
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
            <p className="mt-2 flex items-center gap-1.5 text-[1.25rem] font-extrabold tracking-tight text-[#1E1B3C]">
              <span className="truncate">{lawyer.name}</span>
              {lawyer.verified && <BadgeCheck className="h-5 w-5 shrink-0 text-[#6D28D9]" />}
            </p>
            {firm && (
              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-[#5B5B75]">
                <Building2 className="h-4 w-4 shrink-0" />
                {firm}
                {selectedAt && (
                  <span className="text-slate-400">
                    {" "}
                    · chosen {new Date(selectedAt).toLocaleDateString()}
                  </span>
                )}
              </p>
            )}
          </div>

          <LawyerContactList lawyer={lawyer} className="sm:max-w-[45%]" />
        </div>

        <p className="mt-5 flex items-start gap-2 rounded-xl bg-white/70 px-3.5 py-2.5 text-[0.825rem] text-slate-600 ring-1 ring-slate-200/70">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
          Your choice is final. If you need a different solicitor, please contact your case
          manager.
        </p>
      </div>

      {/* Further messages */}
      <div className="border-t border-[#E7E7F2] p-6">
        {/* Keyed by lawyer: a draft must not carry over to a new one */}
        <LawyerMessageBox key={lawyer._id} caseId={caseId} lawyerName={lawyer.name} />
      </div>
    </div>
  );
}
