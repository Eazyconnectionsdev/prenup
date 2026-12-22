"use client";

import { useId, useState } from "react";
import { BadgeCheck, Building2, Loader2, Lock, Send } from "lucide-react";
import { Modal } from "@/components/modals/Modal";
import LawyerContactList from "@/components/ila/LawyerContactList";
import { lawyerFirmName, lawyerInitials } from "@/lib/ila";
import type { LawyerOption } from "@/types/dashboard/lawyer-selection";

// The API refuses anything longer.
const MAX_LENGTH = 2000;

function defaultMessage(lawyerName: string, senderFirstName?: string | null) {
  const signOff = senderFirstName?.trim() ? `\n${senderFirstName.trim()}` : "";
  return (
    `Hello ${lawyerName},\n\n` +
    "I have chosen you as my independent solicitor for our agreement. " +
    "I would be grateful if you could get in touch to arrange a time to talk.\n\n" +
    `Kind regards,${signOff}`
  );
}

/**
 * Choosing a solicitor and introducing yourself are one step: the partner
 * reviews the lawyer, writes (or keeps) a short note, and one button records
 * the choice and emails the note to the lawyer. The choice is final.
 */
export default function ChooseLawyerModal({
  lawyer,
  senderFirstName,
  saving,
  onClose,
  onConfirm,
}: {
  lawyer: LawyerOption | null;
  senderFirstName?: string | null;
  saving: boolean;
  onClose: () => void;
  onConfirm: (lawyer: LawyerOption, message: string) => void;
}) {
  const inputId = useId();
  // Each lawyer gets their own draft: a note written to one must not carry over.
  const [draft, setDraft] = useState<{ lawyerId: string; text: string } | null>(null);
  const message =
    lawyer && draft?.lawyerId === lawyer._id
      ? draft.text
      : lawyer
        ? defaultMessage(lawyer.name, senderFirstName)
        : "";
  const text = message.trim();

  if (!lawyer) return null;
  const firm = lawyerFirmName(lawyer);

  return (
    <Modal
      isOpen
      onClose={saving ? () => {} : onClose}
      closeOnBackdrop={!saving}
      size="lg"
      title="Choose your solicitor"
      description="Introduce yourself in the same step. Your message is emailed to them with your case details."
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
            onClick={() => onConfirm(lawyer, text)}
            disabled={!text || saving}
            className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:from-indigo-700 hover:to-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {saving ? "Confirming..." : "Confirm & send message"}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Who they are choosing */}
        <div className="flex items-start gap-4 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/80 via-white to-violet-50/60 p-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] bg-gradient-to-br from-[#E02693] to-[#8B23E3] text-lg font-bold text-white shadow-sm">
            {lawyerInitials(lawyer.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[1.05rem] font-bold text-[#1E1B3C]">
              <span className="truncate">{lawyer.name}</span>
              {lawyer.verified && <BadgeCheck className="h-4 w-4 shrink-0 text-[#6D28D9]" />}
            </p>
            {firm && (
              <p className="mt-0.5 flex items-center gap-1.5 text-[0.85rem] text-[#5B5B75]">
                <Building2 className="h-3.5 w-3.5 shrink-0" />
                {firm}
              </p>
            )}
            {lawyer.priceText && (
              <p className="mt-1 text-[0.85rem] font-semibold text-slate-800">{lawyer.priceText}</p>
            )}
            <LawyerContactList lawyer={lawyer} className="mt-3" />
          </div>
        </div>

        {/* The introduction */}
        <div>
          <label htmlFor={inputId} className="mb-1.5 block text-sm font-semibold text-slate-900">
            Your message to {lawyer.name}
          </label>
          <textarea
            id={inputId}
            value={message}
            onChange={(e) => setDraft({ lawyerId: lawyer._id, text: e.target.value })}
            maxLength={MAX_LENGTH}
            rows={7}
            disabled={saving}
            placeholder="Introduce yourself, ask a question or suggest a time to talk..."
            className="w-full resize-y rounded-[12px] border border-slate-200 bg-white p-3.5 text-sm leading-relaxed text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-600/10 disabled:opacity-60"
          />
          <div className="mt-1.5 flex items-center justify-between gap-3 text-xs text-slate-500">
            <span>Sent by email. Their reply comes to your email address.</span>
            <span className={message.length >= MAX_LENGTH ? "font-semibold text-red-600" : ""}>
              {message.length}/{MAX_LENGTH}
            </span>
          </div>
        </div>

        {/* The choice cannot be undone by the partner */}
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>
            <span className="font-semibold">This choice is final.</span> Once you confirm, you
            can&apos;t switch to another solicitor yourself. If you ever need a different one,
            your case manager can change it for you.
          </p>
        </div>
      </div>
    </Modal>
  );
}
