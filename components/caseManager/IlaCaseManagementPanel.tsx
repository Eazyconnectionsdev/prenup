"use client";

import { useState } from "react";
import { Loader2, RotateCcw, Scale } from "lucide-react";
import { toast } from "react-toastify";
import Axios from "@/lib/ApiConfig";
import { getErrorMessage } from "@/lib/api/http-error";
import { Modal } from "@/components/modals/Modal";
import { formatIlaDate, ilaProgress } from "@/lib/ilaProgress";
import { caseLawyers } from "@/lib/caseStages";

// The API refuses anything longer.
const MAX_REASON = 1000;

/** After approval, before the solicitors start their review. */
const RESETTABLE_STAGES = [
  "CM_APPROVED",
  "PRE_LAWYER_PENDING",
  "PRE_LAWYER_COMPLETED",
  "LAWYERS_ASSIGNED",
];

type Side = "P1" | "P2";
type Action = { kind: "lawyer" | "questionnaire"; side: Side };

const lawyerNameOf = (l: any) =>
  l && typeof l === "object"
    ? [l.firstName, l.lastName].filter(Boolean).join(" ").trim() || l.name || "Solicitor"
    : l
      ? "Solicitor"
      : "";
const firmNameOf = (l: any) =>
  l && typeof l === "object" && l.company && typeof l.company === "object" ? l.company.name || "" : "";

const RESET_KIND_LABELS: Record<string, string> = {
  "lawyer-reset": "Solicitor selection reset",
  "questionnaire-reopened": "Questionnaire reopened",
  "lawyer-change": "Solicitor changed",
};

/**
 * Independent Legal Advice – Case Management: where each partner is in their
 * pre-lawyer steps, and the two resets a case manager or admin can make.
 * Each reset needs a reason, emails the partner (and the previous solicitor),
 * and keeps the previous choice in the case history. The server enforces the
 * same rules: before the solicitors start, and only on the partner's own side.
 */
export default function IlaCaseManagementPanel({
  caseData,
  p1Name,
  p2Name,
  onChanged,
}: {
  caseData: any;
  p1Name: string;
  p2Name: string;
  onChanged: () => void;
}) {
  const caseId = caseData?._id;
  const stageOpen = RESETTABLE_STAGES.includes(caseData?.workflowStatus);
  const lawyers = caseLawyers(caseData);
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const nameOf = (side: Side) => (side === "P1" ? p1Name : p2Name);

  const open = (next: Action) => {
    setReason("");
    setAction(next);
  };

  const confirm = async () => {
    if (!action || !reason.trim() || busy) return;
    const isLawyer = action.kind === "lawyer";
    try {
      setBusy(true);
      const { data } = await Axios.post(
        `/case-manager/${caseId}/${isLawyer ? "reset-lawyer-selection" : "reopen-pre-lawyer-questionnaire"}`,
        { side: action.side, reason: reason.trim() },
      );
      const who = nameOf(action.side);
      const told: string[] = [];
      if (data?.notified?.partner) told.push(who);
      if (data?.notified?.lawyer) told.push("the previous solicitor");
      toast.success(
        `${isLawyer ? `${who}'s solicitor selection was reset` : `${who}'s questionnaire was reopened`}.` +
          (told.length ? ` Emailed ${told.join(" and ")}.` : " The email could not be sent; please let them know."),
      );
      setAction(null);
      onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error, isLawyer ? "Couldn't reset the selection." : "Couldn't reopen the questionnaire."));
    } finally {
      setBusy(false);
    }
  };

  const partnerCard = (side: Side) => {
    const n = side === "P1" ? 1 : 2;
    const slot = caseData?.[`preQuestionnaireUser${n}`] ?? {};
    const progress = ilaProgress(slot);
    const lawyer = side === "P1" ? lawyers.p1 : lawyers.p2;
    const lawyerLabel = lawyerNameOf(lawyer);
    const firm = firmNameOf(lawyer);
    // Mirrors the server's "has the solicitor started?" check.
    const started = Boolean(
      caseData?.[`p${n}LawyerApproved`] || caseData?.[`p${n}ILACompleted`] || caseData?.[`p${n}LawyerSigned`],
    );
    const blocked = !stageOpen
      ? "The solicitors have started their review, so this can no longer be reset here. Use Change a Partner's Lawyer instead."
      : started
        ? `${lawyerLabel || "The solicitor"} has already started work for this partner.`
        : "";
    const history: any[] = Array.isArray(slot.resetHistory) ? slot.resetHistory : [];
    const last = history[history.length - 1];

    const status = progress.complete
      ? { label: "Completed", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" }
      : progress.started
        ? { label: "In progress", cls: "bg-amber-50 text-amber-700 ring-amber-200" }
        : { label: "Not started", cls: "bg-slate-100 text-slate-600 ring-slate-200" };
    const questionnaireLine =
      progress.questionnaire === "submitted"
        ? `Completed${progress.submittedAt ? ` · ${formatIlaDate(progress.submittedAt)}` : ""}`
        : progress.questionnaire === "in_progress"
          ? "In progress"
          : "Not started";

    return (
      <div key={side} className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900">
              Partner {n} <span className="font-normal text-slate-500">· {nameOf(side)}</span>
            </p>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${status.cls}`}>
            {status.label}
          </span>
        </div>

        <dl className="mt-3 space-y-1.5 text-xs">
          <div className="flex gap-2">
            <dt className="w-44 shrink-0 text-slate-500">Pre-Lawyer Questionnaire</dt>
            <dd className="text-slate-900">{questionnaireLine}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="w-44 shrink-0 text-slate-500">Solicitor</dt>
            <dd className="text-slate-900">
              {lawyerLabel ? `${lawyerLabel}${firm ? ` – ${firm}` : ""}` : "Not chosen yet"}
            </dd>
          </div>
        </dl>

        {last && (
          <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
            <span className="font-semibold">{RESET_KIND_LABELS[last.kind] || "Reset"}</span>
            {last.at ? ` on ${formatIlaDate(last.at)}` : ""}
            {last.previousLawyerName ? ` (was ${last.previousLawyerName})` : ""}
            {last.reason ? ` — ${last.reason}` : ""}
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => open({ kind: "lawyer", side })}
            disabled={Boolean(blocked) || !lawyer}
            title={blocked || (!lawyer ? "This partner hasn't chosen a solicitor yet." : undefined)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700 ring-1 ring-orange-200 transition hover:bg-orange-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Lawyer Selection
          </button>
          <button
            type="button"
            onClick={() => open({ kind: "questionnaire", side })}
            disabled={Boolean(blocked) || progress.questionnaire !== "submitted"}
            title={
              blocked ||
              (progress.questionnaire !== "submitted" ? "The questionnaire hasn't been submitted, so it is already open." : undefined)
            }
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 ring-1 ring-violet-200 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Questionnaire
          </button>
        </div>
        {blocked && <p className="mt-2 text-[11px] text-slate-500">{blocked}</p>}
      </div>
    );
  };

  const actionLawyer = action ? (action.side === "P1" ? lawyers.p1 : lawyers.p2) : null;
  const isLawyerAction = action?.kind === "lawyer";

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm" aria-labelledby="ila-cm-heading">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <h3 id="ila-cm-heading" className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Scale className="h-4 w-4 text-indigo-600" />
          Independent Legal Advice – Case Management
        </h3>
        <span className="text-[11px] text-slate-500">Each partner&apos;s steps, reset one side at a time</span>
      </div>
      <div className="grid grid-cols-1 gap-3 p-5 md:grid-cols-2">
        {partnerCard("P1")}
        {partnerCard("P2")}
      </div>
      <p className="px-5 pb-4 text-[11px] leading-relaxed text-slate-500">
        A reset needs a reason. The partner is emailed, the previous solicitor is told they are no longer
        instructed, and the previous choice stays in the case history and audit trail. A new solicitor must
        be at a different firm from the other partner&apos;s solicitor.
      </p>

      <Modal
        isOpen={Boolean(action)}
        onClose={busy ? () => {} : () => setAction(null)}
        closeOnBackdrop={!busy}
        size="md"
        title={
          action
            ? isLawyerAction
              ? `Reset ${nameOf(action.side)}'s solicitor selection?`
              : `Reopen ${nameOf(action.side)}'s questionnaire?`
            : ""
        }
        description={action ? `Partner ${action.side === "P1" ? 1 : 2}` : undefined}
        footer={
          <>
            <button
              type="button"
              onClick={() => setAction(null)}
              disabled={busy}
              className="cursor-pointer rounded-[10px] border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirm}
              disabled={busy || !reason.trim()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {isLawyerAction ? "Reset Selection" : "Reopen Questionnaire"}
            </button>
          </>
        }
      >
        {action && (
          <div className="space-y-4 text-sm text-slate-700">
            <ul className="list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed">
              {isLawyerAction ? (
                <>
                  <li>
                    {lawyerNameOf(actionLawyer) || "Their solicitor"} will no longer act for {nameOf(action.side)}, and
                    is emailed to say so.
                  </li>
                  <li>{nameOf(action.side)} is emailed and can choose a solicitor again themselves.</li>
                  <li>Their questionnaire and the other partner&apos;s solicitor are not changed.</li>
                </>
              ) : (
                <>
                  <li>{nameOf(action.side)} can change their answers and must submit the questionnaire again.</li>
                  <li>Their answers and chosen solicitor are kept.</li>
                  <li>{nameOf(action.side)} is emailed with your reason.</li>
                </>
              )}
            </ul>
            <div>
              <label htmlFor="ila-reset-reason" className="mb-1.5 block text-sm font-semibold text-slate-900">
                Reason <span className="text-red-600">*</span>
              </label>
              <textarea
                id="ila-reset-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={MAX_REASON}
                rows={4}
                disabled={busy}
                placeholder={
                  isLawyerAction
                    ? "Why the solicitor selection is being reset. The partner will see this."
                    : "What needs changing. The partner will see this."
                }
                className="w-full resize-y rounded-[12px] border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-600/10"
              />
              <p className="mt-1 text-xs text-slate-500">
                Required. Sent to the partner and kept in the case history
                {isLawyerAction ? "; the previous solicitor is not told the reason" : ""}.
              </p>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
