"use client";

import { Building2, Check, Lock } from "lucide-react";
import LawyerPhoto from "@/components/ila/LawyerPhoto";
import { BLOCK_LABELS, type BlockReason } from "@/components/ila/useLawyerChoice";
import { describeFee } from "@/lib/lawyerFees";
import { lawyerFirmName } from "@/lib/ila";
import type { LawyerOption } from "@/types/dashboard/lawyer-selection";

// Soft banner tints, picked per lawyer so neighbouring cards differ.
const BANNERS = [
  "from-sky-100 via-indigo-50 to-white",
  "from-slate-200 via-slate-100 to-white",
  "from-teal-100 via-emerald-50 to-white",
  "from-violet-100 via-fuchsia-50 to-white",
  "from-amber-100 via-orange-50 to-white",
];

function bannerFor(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return BANNERS[h % BANNERS.length];
}

/** The lawyer's own website or profile page, as an absolute link (null if none). */
export function lawyerWebsite(lawyer: { profileLink?: string | null; website?: string | null }) {
  const raw = (lawyer.profileLink || lawyer.website || "").trim();
  if (!raw) return null;
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
}

export function profileHref(lawyerId: string) {
  return `/dashboard/lawyer-selection/${lawyerId}`;
}

/**
 * One solicitor in the list: photo, name, firm and fee (with or without VAT),
 * "View" for their full profile and "Connect" to choose them.
 */
export default function LawyerCard({
  caseId,
  lawyer,
  selected,
  selectedLabel,
  block,
  saving,
  readOnly = false,
  onConnect,
}: {
  caseId: string | null | undefined;
  lawyer: LawyerOption;
  selected: boolean;
  selectedLabel: string;
  block: BlockReason;
  saving: boolean;
  // The partner's view: same cards, nothing to choose
  readOnly?: boolean;
  onConnect: () => void;
}) {
  const firm = lawyerFirmName(lawyer);
  const fee = describeFee(lawyer);
  const websiteUrl = lawyerWebsite(lawyer);
  const blocked = block === "partner" || block === "partnersFirm";
  const specialisms = (lawyer.specialisations ?? []).slice(0, 2);

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-[22px] border bg-white shadow-[0_12px_30px_-12px_rgba(15,23,42,0.18)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_20px_40px_-16px_rgba(79,70,229,0.28)] ${
        selected ? "border-indigo-500 ring-4 ring-indigo-600/10" : "border-[#E7E7F2]"
      } ${blocked ? "opacity-70" : ""}`}
    >
      {/* Portrait on a tinted banner */}
      <div className={`relative flex justify-center bg-gradient-to-b ${bannerFor(lawyer._id)} px-5 pb-5 pt-7`}>
        {selected && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
            <Check className="h-3 w-3" strokeWidth={3} />
            {selectedLabel}
          </span>
        )}
        <div className="rounded-[22px] bg-white p-1.5 shadow-[0_10px_24px_-10px_rgba(15,23,42,0.35)]">
          <LawyerPhoto
            caseId={caseId}
            lawyer={lawyer}
            className="h-28 w-28 rounded-[18px]"
            initialsClassName="text-3xl"
          />
        </div>
      </div>

      {/* Who and what it costs */}
      <div className="flex flex-1 flex-col px-5 pb-5 pt-4">
        <h3 className="flex items-center gap-1.5 text-[1.05rem] font-extrabold tracking-tight text-[#1E1B3C]">
          <span className="truncate">{lawyer.name}</span>
        </h3>
        {lawyer.jobTitle && <p className="mt-0.5 truncate text-[0.8rem] text-slate-500">{lawyer.jobTitle}</p>}
        {firm && (
          <p className="mt-1 flex items-center gap-1.5 truncate text-[0.85rem] font-medium text-[#5B5B75]">
            <Building2 className="h-3.5 w-3.5 shrink-0" />
            {firm}
          </p>
        )}

        {specialisms.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {specialisms.map((s) => (
              <span key={s} className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700">
                {s}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto pt-4">
          <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 ring-1 ring-slate-100">
            {fee ? (
              <>
                <p className="text-[0.95rem] font-bold text-slate-900">
                  {fee.amount} <span className="text-[0.8rem] font-medium text-slate-500">{fee.basis}</span>
                  <span
                    className={`ml-1.5 text-[0.75rem] font-semibold ${
                      fee.vatLabel === "VAT to be confirmed" ? "text-amber-700" : "text-indigo-700"
                    }`}
                  >
                    {fee.vatLabel}
                  </span>
                </p>
                <p className="mt-0.5 text-[0.72rem] text-slate-500">{fee.detail}</p>
              </>
            ) : (
              <p className="text-[0.85rem] font-semibold text-slate-700">{lawyer.priceText || "Fee on request"}</p>
            )}
          </div>

          <div className={`mt-4 grid gap-2.5 ${websiteUrl ? "grid-cols-2" : "grid-cols-1"}`}>
            {websiteUrl ? (
              <a
                href={websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`rounded-[12px] border border-slate-200 bg-white px-3 py-2.5 text-center text-sm font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700 ${
                  readOnly && !selected ? "col-span-2" : ""
                }`}
              >
                View
              </a>
            ) : null}
            {readOnly && !selected ? null : selected ? (
              <span className="flex items-center justify-center gap-1 rounded-[12px] bg-emerald-50 px-3 py-2.5 text-center text-xs font-semibold text-emerald-700">
                <Check className="h-3.5 w-3.5" strokeWidth={3} />
                {selectedLabel}
              </span>
            ) : block ? (
              <span
                title={BLOCK_LABELS[block].title}
                className="flex items-center justify-center gap-1 rounded-[12px] bg-slate-100 px-2 py-2 text-center text-[11px] font-semibold leading-tight text-slate-500"
              >
                <Lock className="h-3 w-3 shrink-0" />
                {BLOCK_LABELS[block].button}
              </span>
            ) : (
              <button
                type="button"
                onClick={onConnect}
                disabled={saving}
                className="cursor-pointer rounded-[12px] bg-[#1E1B3C] px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Connect
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
