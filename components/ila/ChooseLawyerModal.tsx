"use client";

import { useId, useState } from "react";
import { ArrowRight, BadgeCheck, Loader2, Lock } from "lucide-react";
import { Modal } from "@/components/modals/Modal";
import LawyerPhoto from "@/components/ila/LawyerPhoto";
import { describeFee } from "@/lib/lawyerFees";
import { lawyerFirmName } from "@/lib/ila";
import type { LawyerOption } from "@/types/dashboard/lawyer-selection";

// The API refuses anything longer.
const MAX_LENGTH = 2000;

/**
 * Choosing a solicitor and introducing yourself are one step: the partner
 * checks the lawyer and their fee, optionally writes a note, and one button
 * records the choice and emails the note to the lawyer. The choice is final.
 */
export default function ChooseLawyerModal({
  caseId,
  lawyer,
  saving,
  onClose,
  onConfirm,
}: {
  caseId: string | null | undefined;
  lawyer: LawyerOption | null;
  saving: boolean;
  onClose: () => void;
  onConfirm: (lawyer: LawyerOption, message: string) => void;
}) {
  const inputId = useId();
  const hintId = useId();
  // Each lawyer gets their own draft: a note written to one must not carry over.
  const [draft, setDraft] = useState<{ lawyerId: string; text: string } | null>(null);
  const message = lawyer && draft?.lawyerId === lawyer._id ? draft.text : "";

  if (!lawyer) return null;
  const firm = lawyerFirmName(lawyer);
  const fee = describeFee(lawyer);
  const role = [lawyer.jobTitle, firm].filter(Boolean).join(" · ");

  return (
    <Modal
      isOpen
      onClose={saving ? () => {} : onClose}
      closeOnBackdrop={!saving}
      size="lg"
      title="Confirm Your Solicitor Selection"
      description="Review your selection and optionally send a message to introduce yourself."
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="cursor-pointer rounded-[10px] border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(lawyer, message.trim())}
            disabled={saving}
            className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:from-indigo-700 hover:to-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {saving ? "Confirming..." : "Confirm Selection"}
            {!saving && <ArrowRight className="h-4 w-4" />}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {/* The same details as on the list */}
        <div className="overflow-hidden rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/80 via-white to-violet-50/60">
          <div className="flex items-center gap-4 p-4">
            <LawyerPhoto caseId={caseId} lawyer={lawyer} className="h-16 w-16 rounded-2xl" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[1.05rem] font-bold text-[#1E1B3C]">{lawyer.name}</p>
              {role && <p className="truncate text-[0.82rem] text-[#5B5B75]">{role}</p>}
              {lawyer.verified && (
                <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  <BadgeCheck className="h-3 w-3" />
                  Verified solicitor
                </span>
              )}
            </div>
          </div>

          <div className="border-t border-indigo-100 bg-white/70 px-4 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[0.82rem] font-semibold text-slate-700">
                {lawyer.feeBasis === "fixed" ? "Legal advice fee (fixed)" : "Hourly legal advice fee"}
              </span>
              <span className="text-right text-[0.9rem] font-bold text-slate-900">
                {fee ? (
                  <>
                    {fee.amount}{" "}
                    <span
                      className={`font-semibold ${
                        fee.vatLabel === "VAT to be confirmed" ? "text-amber-700" : "text-indigo-700"
                      }`}
                    >
                      {fee.vatLabel}
                    </span>
                  </>
                ) : (
                  lawyer.priceText || "Fee on request"
                )}
              </span>
            </div>
            {fee && <p className="mt-0.5 text-right text-[0.72rem] text-slate-500">{fee.detail}</p>}
            <p className="mt-2 text-[0.75rem] leading-relaxed text-slate-500">
              Legal advice fees are payable directly to your selected solicitor. They are not collected by
              Let&apos;s Prenup.
            </p>
          </div>
        </div>

        {/* The optional introduction */}
        <div>
          <label htmlFor={inputId} className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-slate-900">
            Your message to {lawyer.name}
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-indigo-700">
              Optional
            </span>
          </label>
          <textarea
            id={inputId}
            aria-describedby={hintId}
            value={message}
            onChange={(e) => setDraft({ lawyerId: lawyer._id, text: e.target.value })}
            maxLength={MAX_LENGTH}
            rows={5}
            disabled={saving}
            placeholder="Introduce yourself and let your solicitor know about anything they should be aware of before contacting you..."
            className="w-full resize-y rounded-[12px] border border-slate-200 bg-white p-3.5 text-sm leading-relaxed text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-600/10 disabled:opacity-60"
          />
          <div className="mt-1.5 flex items-start justify-between gap-3 text-xs text-slate-500">
            <span id={hintId}>
              Your message will be emailed to your solicitor. Replies will come to your registered email address.
            </span>
            <span className={`shrink-0 ${message.length >= MAX_LENGTH ? "font-semibold text-red-600" : ""}`}>
              {message.length} / {MAX_LENGTH.toLocaleString("en-GB")}
            </span>
          </div>
        </div>

        {/* The choice cannot be undone by the partner */}
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-[0.82rem] text-amber-900">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>
            <span className="font-semibold">This choice is final.</span> Once you confirm, you can&apos;t
            switch to another solicitor yourself. If you ever need a different one, your case manager can
            change it for you.
          </p>
        </div>
      </div>
    </Modal>
  );
}
