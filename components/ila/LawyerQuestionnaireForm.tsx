"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { ClipboardList } from "lucide-react";
import Axios from "@/lib/ApiConfig";
import { getErrorMessage } from "@/lib/api/http-error";
import IlaGateNotice from "@/components/ila/IlaGateNotice";
import { useIlaStage } from "@/lib/useIlaStage";
import { FormShell, Notice } from "@/components/questionnaire/QuestionnaireUI";
import PreLawyerQuestionnaireForm from "@/components/questionnaire/forms/PreLawyerQuestionnaireForm";
import type {
  LawyerQuestionnaireFormProps,
  QuestionnaireData,
} from "@/types/dashboard/lawyer-questionaries";

/** How long after the last change the answers are saved. */
const AUTOSAVE_DELAY_MS = 1200;
/** After a failed save, how long before trying again. */
const RETRY_DELAY_MS = 5000;

type SaveState = "idle" | "saving" | "saved" | "error";

/**
 * The partner's own pre-lawyer questionnaire page: the shared
 * PreLawyerQuestionnaireForm, saved as they go and submitted once.
 *
 * "partner" is the other partner's questionnaire: their answers are private
 * between them and their own solicitor, so only where they are is shown.
 */
export default function LawyerQuestionnaireForm({
  onContinue,
  viewer = "mine",
}: LawyerQuestionnaireFormProps & { viewer?: "mine" | "partner" } = {}) {
  const { caseId, agreementType, gate, mine, partner, reload } = useIlaStage();
  const isPartnerView = viewer === "partner";
  const isPostnup = Boolean(agreementType?.startsWith("postnup"));

  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");

  // Each partner's slot is their own: once submitted (or locked by the
  // backend) it is read-only with no Submit.
  const alreadySubmitted = Boolean(mine.submitted || mine.locked || submitted);
  const submittedOn = mine.submittedAt
    ? new Date(mine.submittedAt as string).toLocaleString("en-GB", {
        dateStyle: "long",
        timeStyle: "short",
      })
    : null;

  // ── Autosave ──────────────────────────────────────────────────────────
  const pending = useRef<QuestionnaireData | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const caseIdRef = useRef(caseId);
  useEffect(() => {
    caseIdRef.current = caseId;
  });

  // Answers not yet confirmed saved by the server. Kept until a save succeeds,
  // so a failed save is tried again rather than lost.
  const unsaved = useRef(false);
  // A failed save is retried only while this page is open.
  const mounted = useRef(true);
  const retry = useRef<() => void>(() => {});

  /** Saves the latest answers now. Resolves true once they are stored. */
  const flush = useCallback(async (): Promise<boolean> => {
    const answers = pending.current;
    const id = caseIdRef.current;
    if (!answers || !id) return !unsaved.current;
    if (timer.current) clearTimeout(timer.current);
    setSaveState("saving");
    try {
      await Axios.put(`/cases/${id}/pre-lawyer-questionnaire/draft`, { responses: answers });
      // Only clear what was sent: a change made meanwhile is still to save.
      if (pending.current === answers) {
        pending.current = null;
        unsaved.current = false;
        setSaveState("saved");
      }
      return pending.current === null;
    } catch {
      if (!mounted.current) return false;
      setSaveState("error");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => retry.current(), RETRY_DELAY_MS);
      return false;
    }
  }, []);
  useEffect(() => {
    retry.current = () => void flush();
  }, [flush]);

  const handleChange = (answers: QuestionnaireData) => {
    if (alreadySubmitted) return;
    pending.current = answers;
    unsaved.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), AUTOSAVE_DELAY_MS);
  };

  // Leaving within the app saves what has not been saved yet.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (timer.current) clearTimeout(timer.current);
      void flush();
    };
  }, [flush]);

  // Closing the tab or reloading with answers not yet saved: ask first.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (!unsaved.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  /** "Save & Exit": save now, and leave only once the answers are stored. */
  const handleSaveExit = async () => {
    const saved = await flush();
    if (!saved) {
      toast.error(
        "Your latest answers could not be saved yet. Please stay on this page and try again in a moment.",
      );
      return;
    }
    toast.success("Your answers are saved. You can come back and finish later.");
    window.location.href = "/dashboard";
  };

  const handleSubmit = async (answers: QuestionnaireData) => {
    if (!caseId || alreadySubmitted) return;
    // The submission carries every answer, so a pending autosave is not needed.
    if (timer.current) clearTimeout(timer.current);
    pending.current = null;
    unsaved.current = false;
    try {
      setSaving(true);
      // Goes to the per-party slot (preQuestionnaireUser1/2).
      await Axios.post(`/cases/${caseId}/pre-lawyer-questionnaire`, { responses: answers });
      setSubmitted(true);
      reload();
      toast.success(
        "Your questionnaire has been submitted and will be shared with your independent solicitor.",
      );
      onContinue?.();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to submit your questionnaire."));
    } finally {
      setSaving(false);
    }
  };

  if (!gate.unlocked) {
    return (
      <IlaGateNotice
        title={isPartnerView ? "Partner's Pre-Lawyer Questionnaire" : "My Pre-Lawyer Questionnaire"}
        handshakeDone={gate.handshakeDone}
        caseManagerApproved={gate.caseManagerApproved}
        reason={gate.reason}
      />
    );
  }

  if (isPartnerView) {
    const started = Boolean((partner as { started?: boolean }).started || partner.submitted);
    return (
      <FormShell
        title="Partner's Pre-Lawyer Questionnaire"
        stepLabel="Independent legal advice"
        readOnly
        compact
        icon={<ClipboardList className="h-5 w-5" />}
        description="Your partner completes their own questionnaire."
      >
        <Notice tone="info">
          {partner.submitted
            ? "Your partner has completed their questionnaire."
            : started
              ? "Your partner has started their questionnaire."
              : "Your partner has not started their questionnaire yet."}{" "}
          Their answers are private between them and their own independent solicitor.
        </Notice>
      </FormShell>
    );
  }

  // Reopened by the case manager: say why, until it is submitted again.
  const resets = Array.isArray(mine.resetHistory) ? mine.resetHistory : [];
  const lastReset = resets[resets.length - 1];
  const reopened = lastReset?.kind === "questionnaire-reopened" ? lastReset : null;

  const notice = alreadySubmitted ? (
    <Notice tone="info">
      Submitted{submittedOn ? ` on ${submittedOn}` : ""}. Your questionnaire is now read-only
      and has been shared with your independent solicitor.
    </Notice>
  ) : (
    <>
    {reopened && (
      <Notice tone="warning">
        <strong>Your case manager has reopened your questionnaire.</strong> Your earlier answers are kept.
        Please review them, make any changes and submit the questionnaire again.
        {reopened.reason ? <span className="mt-1 block">Reason: {reopened.reason}</span> : null}
      </Notice>
    )}
    <div className="mb-5 mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-[12px] text-slate-600">
      <span>Your answers are saved automatically, so you can come back and finish later.</span>
      <span
        aria-live="polite"
        className={
          saveState === "error" ? "font-semibold text-[#B3261E]" : "font-semibold text-slate-500"
        }
      >
        {saveState === "saving"
          ? "Saving…"
          : saveState === "saved"
            ? "All changes saved"
            : saveState === "error"
              ? "Not saved yet. Trying again…"
              : ""}
      </span>
    </div>
    </>
  );

  return (
    <PreLawyerQuestionnaireForm
      initialValues={mine.responses as Partial<QuestionnaireData> | undefined}
      readOnly={alreadySubmitted}
      isPostnup={isPostnup}
      description={
        alreadySubmitted
          ? "You have submitted your questionnaire. Your answers are shown below for reference and have been shared with your independent solicitor."
          : "Please complete this questionnaire before meeting with your independent solicitor. Your answers will help your solicitor understand your circumstances and provide tailored legal advice."
      }
      notice={notice}
      onChange={handleChange}
      onSaveExit={alreadySubmitted ? undefined : handleSaveExit}
      onSubmit={alreadySubmitted ? undefined : handleSubmit}
      saving={saving}
    />
  );
}
