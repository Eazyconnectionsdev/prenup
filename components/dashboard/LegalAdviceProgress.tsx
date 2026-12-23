"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, Clock3, FileText, Lock, PartyPopper, Scale } from "lucide-react";
import { asLawyer, lawyerFirmName } from "@/lib/ila";
import { formatIlaDate, ilaProgress, type IlaProgress } from "@/lib/ilaProgress";

type Slot = Record<string, any> | undefined;

const QUESTIONNAIRE_ROUTE = "/dashboard/lawyer-questionaries";
const SELECTION_ROUTE = "/dashboard/lawyer-selection";

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

type Tone = "green" | "amber" | "slate" | "purple";

const PILL_TONES: Record<Tone, string> = {
  green: "bg-[#DCFCE7] text-[#15803D]",
  amber: "bg-[#FEF3C7] text-[#B45309]",
  slate: "bg-[#F1F5F9] text-[#64748B]",
  purple: "bg-[#EDE9FE] text-[#5B3FD9]",
};

function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex flex-shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${PILL_TONES[tone]}`}
    >
      {children}
    </span>
  );
}

const controlBase =
  "inline-flex min-w-[112px] flex-shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors";

/** A finished step: shown as a button, but it does nothing. */
function DoneControl() {
  return (
    <button
      type="button"
      disabled
      className={`${controlBase} cursor-default bg-[#DCFCE7] text-[#15803D]`}
    >
      <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
      Completed
    </button>
  );
}

function LockedControl({ title }: { title: string }) {
  return (
    <button
      type="button"
      disabled
      title={title}
      className={`${controlBase} cursor-not-allowed bg-[#F1F1F6] text-[#9494AA]`}
    >
      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
      Locked
    </button>
  );
}

function StepIcon({ done, locked, icon }: { done: boolean; locked?: boolean; icon: ReactNode }) {
  if (done) {
    return (
      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-[#16A34A]">
        <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span
      className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full ${
        locked ? "bg-[#F1F5F9] text-[#94A3B8]" : "bg-[#EDE9FE] text-[#6D28D9]"
      }`}
    >
      {locked ? <Lock className="h-4 w-4" aria-hidden="true" /> : icon}
    </span>
  );
}

function StepRow({
  icon,
  title,
  detail,
  control,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
  control: ReactNode;
}) {
  return (
    <li className="flex items-center gap-3 py-3.5">
      {icon}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[#1E1B3C]">{title}</p>
        <p className="mt-0.5 truncate text-xs text-[#6B6B80]" title={detail}>
          {detail}
        </p>
      </div>
      {control}
    </li>
  );
}

function CardHeader({
  badge,
  badgeClass,
  title,
  name,
  status,
}: {
  badge: string;
  badgeClass: string;
  title: string;
  name: string;
  status: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-[#EDEDF5] pb-4">
      <span
        aria-hidden="true"
        className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${badgeClass}`}
      >
        {badge}
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-[15px] font-bold tracking-tight text-[#1E1B3C]">{title}</h3>
        <p className="truncate text-xs text-[#8A8AA0]">{name}</p>
      </div>
      {status}
    </div>
  );
}

function overallPill(progress: IlaProgress, idleLabel: string) {
  if (progress.complete) {
    return (
      <Pill tone="green">
        <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
        Completed
      </Pill>
    );
  }
  if (progress.started) return <Pill tone="amber">In progress</Pill>;
  return <Pill tone="slate">{idleLabel}</Pill>;
}

/* ------------------------------------------------------------------ */
/* The two cards                                                       */
/* ------------------------------------------------------------------ */

function YourProgressCard({
  slot,
  badge,
  name,
}: {
  slot: Slot;
  badge: string;
  name: string;
}) {
  const router = useRouter();
  const progress = ilaProgress(slot);
  const lawyer = asLawyer(slot?.selectedLawyer);
  const firm = lawyerFirmName(lawyer);

  const questionnaireDetail =
    progress.questionnaire === "submitted"
      ? `Submitted${progress.submittedAt ? ` on ${formatIlaDate(progress.submittedAt)}` : ""}`
      : progress.questionnaire === "in_progress"
        ? "Started. Your answers are saved as you go"
        : "Please complete your questionnaire";

  const solicitorDetail =
    progress.solicitor === "chosen"
      ? lawyer
        ? `${lawyer.name}${firm ? ` · ${firm}` : ""}`
        : "Independent solicitor selected"
      : progress.solicitor === "open"
        ? "Choose your independent solicitor"
        : "Unlocks once your questionnaire is submitted";

  return (
    <section className="rounded-2xl border border-[#EDEDF5] bg-white p-5 shadow-sm">
      <CardHeader
        badge={badge}
        badgeClass="bg-gradient-to-br from-[#14B8A6] to-[#0F766E]"
        title="Your Progress"
        name={name}
        status={overallPill(progress, "Not started")}
      />
      <ul className="divide-y divide-[#F1F1F6]">
        <StepRow
          icon={
            <StepIcon
              done={progress.questionnaire === "submitted"}
              icon={<FileText className="h-4 w-4" aria-hidden="true" />}
            />
          }
          title="Pre-Lawyer Questionnaire"
          detail={questionnaireDetail}
          control={
            progress.questionnaire === "submitted" ? (
              <DoneControl />
            ) : progress.questionnaire === "in_progress" ? (
              <button
                type="button"
                onClick={() => router.push(QUESTIONNAIRE_ROUTE)}
                title="Continue your questionnaire"
                className={`${controlBase} border border-[#FCD34D] bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7]`}
              >
                <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                In Progress
              </button>
            ) : (
              <button
                type="button"
                onClick={() => router.push(QUESTIONNAIRE_ROUTE)}
                className={`${controlBase} bg-[#5B3FD9] text-white shadow-sm hover:bg-[#4C33B8]`}
              >
                Start
              </button>
            )
          }
        />
        <StepRow
          icon={
            <StepIcon
              done={progress.solicitor === "chosen"}
              locked={progress.solicitor === "locked"}
              icon={<Scale className="h-4 w-4" aria-hidden="true" />}
            />
          }
          title="Solicitor Selection"
          detail={solicitorDetail}
          control={
            progress.solicitor === "chosen" ? (
              <DoneControl />
            ) : progress.solicitor === "open" ? (
              <button
                type="button"
                onClick={() => router.push(SELECTION_ROUTE)}
                className={`${controlBase} bg-[#5B3FD9] text-white shadow-sm hover:bg-[#4C33B8]`}
              >
                Choose Lawyer
              </button>
            ) : (
              <LockedControl title="Available once your questionnaire is submitted" />
            )
          }
        />
      </ul>
    </section>
  );
}

function PartnerProgressCard({
  slot,
  badge,
  name,
}: {
  slot: Slot;
  badge: string;
  name: string;
}) {
  const progress = ilaProgress(slot);

  const questionnaire =
    progress.questionnaire === "submitted"
      ? { detail: "Your partner has submitted it", pill: <Pill tone="green">Completed</Pill> }
      : progress.questionnaire === "in_progress"
        ? { detail: "Your partner has started it", pill: <Pill tone="amber">In Progress</Pill> }
        : { detail: "Waiting for your partner to complete it", pill: <Pill tone="slate">Awaiting</Pill> };

  const solicitor =
    progress.solicitor === "chosen"
      ? { detail: "Independent solicitor selected", control: <DoneControl /> }
      : progress.solicitor === "open"
        ? {
            detail: "Waiting for your partner to choose a solicitor",
            control: <Pill tone="slate">Awaiting</Pill>,
          }
        : {
            detail: "Available after questionnaire completion",
            control: <LockedControl title="Opens once your partner submits their questionnaire" />,
          };

  return (
    <section className="rounded-2xl border border-[#EDEDF5] bg-white p-5 shadow-sm">
      <CardHeader
        badge={badge}
        badgeClass="bg-gradient-to-br from-[#FBBF24] to-[#D97706]"
        title="Partner's Progress"
        name={name}
        status={overallPill(progress, "Awaiting")}
      />
      <ul className="divide-y divide-[#F1F1F6]">
        <StepRow
          icon={
            <StepIcon
              done={progress.questionnaire === "submitted"}
              icon={<FileText className="h-4 w-4" aria-hidden="true" />}
            />
          }
          title="Pre-Lawyer Questionnaire"
          detail={questionnaire.detail}
          control={questionnaire.pill}
        />
        <StepRow
          icon={
            <StepIcon
              done={progress.solicitor === "chosen"}
              locked={progress.solicitor === "locked"}
              icon={<Scale className="h-4 w-4" aria-hidden="true" />}
            />
          }
          title="Solicitor Selection"
          detail={solicitor.detail}
          control={solicitor.control}
        />
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* The section                                                         */
/* ------------------------------------------------------------------ */

/**
 * The dashboard once the case manager has approved the case: where each
 * partner is with their pre-lawyer questionnaire and their choice of
 * solicitor. Only this user's own steps can be opened from here; the
 * partner's are shown as status only.
 */
export default function LegalAdviceProgress({
  myPre,
  partnerPre,
  isUser2,
  myName,
  partnerName,
}: {
  myPre: Slot;
  partnerPre: Slot;
  isUser2: boolean;
  myName: string;
  partnerName: string;
}) {
  const mine = ilaProgress(myPre);
  const theirs = ilaProgress(partnerPre);

  return (
    <section aria-labelledby="ila-heading" className="mt-8">
      <h2 id="ila-heading" className="text-lg font-bold tracking-tight text-[#1E1B3C]">
        Independent Legal Advice
      </h2>
      <p className="mt-1 text-sm text-[#6B6B80]">
        Each of you completes two steps before independent legal advice can begin.
      </p>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <YourProgressCard slot={myPre} badge={isUser2 ? "P2" : "P1"} name={myName} />
        <PartnerProgressCard
          slot={partnerPre}
          badge={isUser2 ? "P1" : "P2"}
          name={partnerName}
        />
      </div>

      {mine.complete && !theirs.complete && (
        <div
          role="status"
          className="mt-4 flex items-start gap-3 rounded-xl border border-[#FCD9B6] bg-[#FFF7ED] px-4 py-3.5"
        >
          <Clock3 className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#C2410C]" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-[#9A3412]">Waiting for your partner</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#9A3412]/90">
              Your steps are complete. Your partner needs to{" "}
              {theirs.questionnaire === "submitted"
                ? "select a solicitor from a different law firm."
                : "complete their Pre-Lawyer Questionnaire and select a solicitor from a different law firm."}
            </p>
          </div>
        </div>
      )}

      {mine.complete && theirs.complete && (
        <div
          role="status"
          className="mt-4 flex items-start gap-3 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3.5"
        >
          <PartyPopper className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#15803D]" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-[#166534]">Both of you have chosen a solicitor</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#166534]/90">
              Each solicitor has been notified and can see their own client&apos;s questionnaire,
              so your independent legal advice can begin.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
