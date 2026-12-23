"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CircleHelp,
  Lock,
  PencilLine,
  Scale,
} from "lucide-react";
import IlaGateNotice from "@/components/ila/IlaGateNotice";
import LawyerPhoto from "@/components/ila/LawyerPhoto";
import { asLawyer, lawyerFirmName, lawyerInitials } from "@/lib/ila";
import { CASE_MANAGER_SUPPORT_EMAIL, formatIlaDate, ilaProgress } from "@/lib/ilaProgress";
import { useIlaStage } from "@/lib/useIlaStage";

const QUESTIONNAIRE_ROUTE = "/dashboard/lawyer-questionaries";
const SELECTION_ROUTE = "/dashboard/lawyer-selection";

const teal = "#0F766E";

function StatusPill({ tone, children }: { tone: "amber" | "green" | "slate"; children: ReactNode }) {
  const tones = {
    amber: "bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]",
    green: "bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]",
    slate: "bg-[#F8FAFC] text-[#64748B] border-[#E2E8F0]",
  } as const;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

function JourneyTile({
  number,
  title,
  caption,
  state,
}: {
  number: number;
  title: string;
  caption: string;
  state: "active" | "done" | "waiting";
}) {
  return (
    <div
      className={`flex items-center gap-4 rounded-xl border px-5 py-4 ${
        state === "active"
          ? "border-[#99D5C9] bg-[#ECFDF7]"
          : state === "done"
            ? "border-[#BBF7D0] bg-[#F0FDF4]"
            : "border-[#E7E7F2] bg-white"
      }`}
    >
      <span
        aria-hidden="true"
        className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-sm font-bold ${
          state === "done"
            ? "bg-[#16A34A] text-white"
            : state === "active"
              ? "text-white"
              : "bg-[#F1F5F9] text-[#64748B]"
        }`}
        style={state === "active" ? { backgroundColor: teal } : undefined}
      >
        {state === "done" ? <Check className="h-4 w-4" strokeWidth={3} /> : number}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[#1E1B3C]">{title}</p>
        <p className="text-xs text-[#8A8AA0]">{caption}</p>
      </div>
    </div>
  );
}

/** A soft quarter circle in a card's corner, as in the design. */
function CornerShape({ color }: { color: string }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full"
      style={{ backgroundColor: color }}
    />
  );
}

/**
 * Step 5 of the sidebar: where this partner is in their independent legal
 * advice -- the pre-lawyer questionnaire first, then their choice of
 * solicitor, which opens once the questionnaire is submitted.
 */
export default function MyLegalAdviceView() {
  const { caseId, gate, mine, isLoading } = useIlaStage();

  if (!caseId && isLoading) {
    return (
      <div className="min-h-full bg-[#F6F6FB] px-8 py-8">
        <div className="mx-auto max-w-4xl animate-pulse space-y-4">
          <div className="h-4 w-48 rounded bg-[#E7E7F2]" />
          <div className="h-8 w-72 rounded bg-[#E7E7F2]" />
          <div className="h-40 rounded-2xl bg-white" />
        </div>
      </div>
    );
  }

  if (!gate.unlocked) {
    return (
      <IlaGateNotice
        title="My Legal Advice"
        handshakeDone={gate.handshakeDone}
        caseManagerApproved={gate.caseManagerApproved}
        reason={gate.reason}
      />
    );
  }

  const progress = ilaProgress(mine as Record<string, any>);
  const lawyer = asLawyer(mine.selectedLawyer);
  const firm = lawyerFirmName(lawyer);
  const submitted = progress.questionnaire === "submitted";
  const lastSaved = formatIlaDate(mine.draftSavedAt);

  const intro = progress.complete
    ? "Your steps are complete. Your independent solicitor has your questionnaire and will advise you on the agreement."
    : submitted
      ? "Your questionnaire is submitted. Choose your independent solicitor to finish your steps."
      : "You're one step closer to receiving independent legal advice. Complete your questionnaire to unlock your solicitor selection.";

  return (
    <div className="min-h-full bg-[#F6F6FB] px-5 py-8 sm:px-8">
      <div className="mx-auto max-w-4xl">
        <p
          className="text-[11px] font-bold uppercase tracking-[0.18em]"
          style={{ color: teal }}
        >
          Your legal advice journey
        </p>
        <h1 className="mt-2 text-[1.9rem] font-bold tracking-tight text-[#1E1B3C]">
          My Legal Advice
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#6B6B80]">{intro}</p>

        {/* Journey progress */}
        <section className="mt-6 rounded-2xl border border-[#EDEDF5] bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#1E1B3C]">Your journey progress</h2>
            {progress.complete ? (
              <StatusPill tone="green">
                <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                Completed
              </StatusPill>
            ) : (
              <StatusPill tone="amber">
                <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
                In progress
              </StatusPill>
            )}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <JourneyTile
              number={1}
              title="Pre-Lawyer Questionnaire"
              caption={
                submitted
                  ? "Completed"
                  : progress.questionnaire === "in_progress"
                    ? "In progress · your next step"
                    : "Your next step"
              }
              state={submitted ? "done" : "active"}
            />
            <JourneyTile
              number={2}
              title="Lawyer Selection"
              caption={
                progress.solicitor === "chosen"
                  ? "Completed"
                  : submitted
                    ? "Your next step"
                    : "Unlocks after submission"
              }
              state={
                progress.solicitor === "chosen"
                  ? "done"
                  : submitted
                    ? "active"
                    : "waiting"
              }
            />
          </div>
        </section>

        {/* Step 1: the questionnaire */}
        <section className="relative mt-5 overflow-hidden rounded-2xl border border-[#EDEDF5] bg-white p-6 shadow-sm">
          <CornerShape color="#E6F4F1" />
          <div className="relative flex items-start gap-4">
            <span
              aria-hidden="true"
              className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
              style={{ backgroundColor: teal }}
            >
              <PencilLine className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-[#1E1B3C]">Pre-Lawyer Questionnaire</h2>
              <p className="text-sm text-[#8A8AA0]">
                Help your independent solicitor understand your circumstances.
              </p>
            </div>
          </div>

          {submitted ? (
            <div className="relative mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#15803D]">
                <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                Submitted
                {progress.submittedAt ? ` on ${formatIlaDate(progress.submittedAt)}` : ""}
              </p>
              <Link
                href={QUESTIONNAIRE_ROUTE}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#99D5C9] px-4 py-2.5 text-sm font-semibold hover:bg-[#ECFDF7]"
                style={{ color: teal }}
              >
                View your answers
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <>
              <p className="relative mt-5 text-sm font-semibold text-[#1E1B3C]">
                Complete your questionnaire before selecting your solicitor.
              </p>
              <div className="relative mt-3 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="max-w-lg text-sm leading-relaxed text-[#6B6B80]">
                  We&apos;ll ask about your personal circumstances, financial information,
                  understanding of the agreement and any matters you would like your independent
                  solicitor to consider.
                </p>
                <Link
                  href={QUESTIONNAIRE_ROUTE}
                  className="inline-flex flex-shrink-0 items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
                  style={{ backgroundColor: teal }}
                >
                  {progress.questionnaire === "in_progress"
                    ? "Continue questionnaire"
                    : "Start questionnaire"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <p className="relative mt-4 text-sm text-[#6B6B80]">
                Your answers will help prepare for your legal consultation.
                {progress.questionnaire === "in_progress" && lastSaved
                  ? ` Last saved ${lastSaved}.`
                  : ""}
              </p>
            </>
          )}
        </section>

        {/* Step 2: the solicitor */}
        <section className="relative mt-5 overflow-hidden rounded-2xl border border-[#EDEDF5] bg-white p-6 shadow-sm">
          <CornerShape color={progress.solicitor === "locked" ? "#F1EEFB" : "#EEF2FF"} />
          <div className="relative flex items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <span
                aria-hidden="true"
                className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl ${
                  progress.solicitor === "locked"
                    ? "bg-[#F1EEFB] text-[#A89CD8]"
                    : "bg-[#EDE9FE] text-[#5B3FD9]"
                }`}
              >
                <Scale className="h-5 w-5" />
              </span>
              <div>
                <h2
                  className={`text-lg font-bold ${
                    progress.solicitor === "locked" ? "text-[#4B4B63]" : "text-[#1E1B3C]"
                  }`}
                >
                  Choose Your Independent Solicitor
                </h2>
                {progress.solicitor === "chosen" && (
                  <p className="text-sm text-[#8A8AA0]">Your solicitor has been selected.</p>
                )}
              </div>
            </div>
            {progress.solicitor === "locked" && (
              <span className="inline-flex flex-shrink-0 items-center gap-1 rounded-full bg-[#F1EEFB] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#7C6BC4]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Locked
              </span>
            )}
            {progress.solicitor === "chosen" && (
              <span className="inline-flex flex-shrink-0 items-center gap-1 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-semibold text-[#15803D]">
                <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                Completed
              </span>
            )}
          </div>

          {progress.solicitor === "locked" && (
            <div className="relative mt-4 sm:pl-16">
              <p className="text-sm leading-relaxed text-[#6B6B80]">
                This step will become available once you have completed and submitted your
                Pre-Lawyer Questionnaire. You will then be able to choose your own independent
                solicitor.
              </p>
              <p className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-[#7C6BC4]">
                <Lock className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
                Complete Step 1 to unlock Step 2
              </p>
            </div>
          )}

          {progress.solicitor === "open" && (
            <div className="relative mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:pl-16">
              <p className="max-w-lg text-sm leading-relaxed text-[#6B6B80]">
                You can now choose your own independent solicitor. Your solicitor must be at a
                different law firm from your partner&apos;s.
              </p>
              <Link
                href={SELECTION_ROUTE}
                className="inline-flex flex-shrink-0 items-center justify-center gap-2 rounded-lg bg-[#5B3FD9] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4C33B8]"
              >
                Choose your solicitor
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          )}

          {progress.solicitor === "chosen" && lawyer && (
            <div className="relative mt-4 flex items-center gap-4 rounded-xl bg-[#F8F7FF] p-4 sm:ml-16">
              {caseId && lawyer.photoKey ? (
                <LawyerPhoto
                  caseId={caseId}
                  lawyer={lawyer}
                  className="h-14 w-14 flex-shrink-0 rounded-full"
                  initialsClassName="text-base"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full bg-[#EDE9FE] text-base font-semibold text-[#5B3FD9]"
                >
                  {lawyerInitials(lawyer.name)}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-base font-bold text-[#1E1B3C]">{lawyer.name}</p>
                <p className="truncate text-sm text-[#6B6B80]">
                  {lawyer.jobTitle?.trim() || "Solicitor"}
                  {firm ? ` · ${firm}` : ""}
                </p>
                {mine.selectedAt && (
                  <p className="text-xs text-[#8A8AA0]">
                    Selected on {formatIlaDate(mine.selectedAt)}
                  </p>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Help */}
        <section className="mt-5 flex items-start gap-4 rounded-2xl border border-[#E4E7F7] bg-[#F7F8FE] p-5">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[#E0E7FF] text-[#4F46E5]"
          >
            <CircleHelp className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold text-[#1E1B3C]">
              Need help with your questionnaire?
            </p>
            <p className="mt-0.5 text-sm text-[#6B6B80]">
              If you have questions about completing this step, please contact our Case
              Management team at{" "}
              <a
                href={`mailto:${CASE_MANAGER_SUPPORT_EMAIL}`}
                className="font-semibold text-[#4F46E5] hover:underline"
              >
                {CASE_MANAGER_SUPPORT_EMAIL}
              </a>
              .
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
