"use client";

import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import {
  Check,
  ClipboardList,
  Copy,
  Info,
  Landmark,
  Mail,
  Scale,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
// The same building blocks the questionnaire forms use, so this page reads
// like the rest of the journey rather than like a form of its own.
import {
  BoxedField,
  FormShell,
  Notice,
  SectionTitle,
  SubmitBar,
  WrappedInput,
  boxedTextareaClasses,
  getBadgeGradient,
} from "@/components/questionnaire/QuestionnaireUI";
import type { QuestionnaireData } from "@/types/dashboard/lawyer-questionaries";
import { CASE_MANAGER_SUPPORT_EMAIL } from "@/lib/ilaProgress";

export const PRE_LAWYER_INITIAL_DATA: QuestionnaireData = {
  complianceParticipation: "",
  compliancePurpose: "",
  complianceFreeWill: "",
  compliancePressure: "",
  complianceConditions: "",
  complianceLegalOpportunity: "",
  complianceRoleUnderstanding: "",
  complianceTimeToConsider: "",
  complianceSupportNeeded: "",
  complianceUpdateObligation: "",
  weddingTimingAssessment: "",
  weddingCeremonyDate: "",

  complianceRadmacherUnderstanding: "",
  complianceCourtDiscretion: "",
  complianceFinancialImpact: "",
  compliancePodeUtilization: "",

  userAge: "",
  partnerAge: "",
  relationshipDuration: "",
  cohabitationDuration: "",
  medicalExists: "",
  medicalDetails: "",
  childrenNeeds: "",
  childrenDetails: "",
  housingNeeds: "",
  incomeNeeds: "",
  pensionNeeds: "",
  financialDependenceNeeds: "",

  complianceDisclosureScope: "",
  complianceDigitalAssets: "",
  complianceDigitalAssetsDetails: "",
  complianceBusinessOwnership: "",
  complianceCorporateRestrictions: "",
  complianceCorporateRestrictionsDetails: "",
  complianceWorldwideScope: "",
  complianceDataAccuracy: "",
  finalDeclarationSignature: false,
};

export { CASE_MANAGER_SUPPORT_EMAIL };

/** Browser number spin buttons hidden to keep boxed age inputs clean. */
const noSpinnerClass =
  "[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

type OptionTone =
  | "green"
  | "rose"
  | "amber"
  | "orange"
  | "peach"
  | "lavender"
  | "blue"
  | "neutral"
  | "grey"
  | "brand";

interface ButtonOption {
  value: string;
  label: string;
  tone: OptionTone;
}

const SELECTED_TONE_STYLES: Record<
  OptionTone,
  {
    unselected: string;
    hover: string;
    selected: string;
    radioUnselected: string;
    radioSelected: string;
    checkColor: string;
  }
> = {
  green: {
    unselected: "bg-[#E6F6EC] text-[#17643E] border-[#9AD5B4]",
    hover: "hover:bg-[#D5EFE0] hover:border-[#168653]",
    selected:
      "bg-[#CDEBD9] text-[#114B2E] border-[#168653] ring-2 ring-[#168653]/25 font-semibold shadow-sm",
    radioUnselected: "border-[#168653]/70 bg-white",
    radioSelected: "border-[#168653] bg-[#168653]",
    checkColor: "text-[#114B2E]",
  },
  rose: {
    unselected: "bg-[#FDF2F1] text-[#A52822] border-[#E8B4B0]",
    hover: "hover:bg-[#FAE3E0] hover:border-[#C53028]",
    selected:
      "bg-[#F6D5D2] text-[#7F1D17] border-[#B3261E] ring-2 ring-[#B3261E]/25 font-semibold shadow-sm",
    radioUnselected: "border-[#B3261E]/70 bg-white",
    radioSelected: "border-[#B3261E] bg-[#B3261E]",
    checkColor: "text-[#7F1D17]",
  },
  amber: {
    unselected: "bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]",
    hover: "hover:bg-[#FDE68A] hover:border-[#F59E0B]",
    selected:
      "bg-[#FDE68A] text-[#78350F] border-[#D97706] ring-2 ring-[#D97706]/25 font-semibold shadow-sm",
    radioUnselected: "border-[#D97706]/70 bg-white",
    radioSelected: "border-[#B45309] bg-[#B45309]",
    checkColor: "text-[#78350F]",
  },
  peach: {
    unselected: "bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]",
    hover: "hover:bg-[#FED7AA] hover:border-[#EA580C]",
    selected:
      "bg-[#FED7AA] text-[#7C2D12] border-[#EA580C] ring-2 ring-[#EA580C]/25 font-semibold shadow-sm",
    radioUnselected: "border-[#EA580C]/70 bg-white",
    radioSelected: "border-[#C2410C] bg-[#C2410C]",
    checkColor: "text-[#7C2D12]",
  },
  orange: {
    unselected: "bg-[#FFF0E3] text-[#A65320] border-[#FDBA74]",
    hover: "hover:bg-[#FFE4CC] hover:border-[#EA580C]",
    selected:
      "bg-[#FED7AA] text-[#7C2D12] border-[#EA580C] ring-2 ring-[#EA580C]/25 font-semibold shadow-sm",
    radioUnselected: "border-[#EA580C]/70 bg-white",
    radioSelected: "border-[#C2410C] bg-[#C2410C]",
    checkColor: "text-[#7C2D12]",
  },
  lavender: {
    unselected: "bg-[#F1ECFA] text-[#5B3E8C] border-[#C9B6EB]",
    hover: "hover:bg-[#E4DAF6] hover:border-[#7C5AC2]",
    selected:
      "bg-[#E2D6F6] text-[#3F2768] border-[#654A91] ring-2 ring-[#654A91]/25 font-semibold shadow-sm",
    radioUnselected: "border-[#654A91]/70 bg-white",
    radioSelected: "border-[#654A91] bg-[#654A91]",
    checkColor: "text-[#3F2768]",
  },
  blue: {
    unselected: "bg-[#DBEAFE] text-[#1E40AF] border-[#93C5FD]",
    hover: "hover:bg-[#BFDBFE] hover:border-[#3B82F6]",
    selected:
      "bg-[#BFDBFE] text-[#1E3A8A] border-[#2563EB] ring-2 ring-[#2563EB]/25 font-semibold shadow-sm",
    radioUnselected: "border-[#2563EB]/70 bg-white",
    radioSelected: "border-[#2563EB] bg-[#2563EB]",
    checkColor: "text-[#1E3A8A]",
  },
  neutral: {
    unselected: "bg-white text-slate-800 border-slate-300",
    hover: "hover:bg-slate-50 hover:border-slate-400",
    selected:
      "bg-[#EEF2FF] text-[#312E81] border-[#4F46E5] ring-2 ring-[#4F46E5]/25 font-semibold shadow-sm",
    radioUnselected: "border-slate-400 bg-white",
    radioSelected: "border-[#4F46E5] bg-[#4F46E5]",
    checkColor: "text-[#312E81]",
  },
  grey: {
    unselected: "bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]",
    hover: "hover:bg-[#E2E8F0] hover:border-[#94A3B8]",
    selected:
      "bg-[#E2E8F0] text-[#1E293B] border-[#475569] ring-2 ring-[#475569]/25 font-semibold shadow-sm",
    radioUnselected: "border-[#475569]/70 bg-white",
    radioSelected: "border-[#475569] bg-[#475569]",
    checkColor: "text-[#1E293B]",
  },
  brand: {
    unselected: "bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]",
    hover: "hover:bg-[#E0E7FF] hover:border-[#6366F1]",
    selected:
      "bg-[#E0E7FF] text-[#312E81] border-[#4F46E5] ring-2 ring-[#4F46E5]/25 font-semibold shadow-sm",
    radioUnselected: "border-[#4F46E5]/70 bg-white",
    radioSelected: "border-[#4F46E5] bg-[#4F46E5]",
    checkColor: "text-[#312E81]",
  },
};


// ── Review mode (case manager, admin, lawyer) ────────────────────────────────
// The same questions, showing only the answer given. A green answer is plain
// text marked "Confirmed"; any other answer keeps its colour and a tag, so
// what needs the solicitor's attention stands out.

const ReviewModeContext = createContext(false);
/** Flagged answers per section number, measured after render (review mode). */
const ReviewCountsContext = createContext<Record<number, number> | null>(null);

const REVIEW_TONES: Partial<Record<OptionTone, { tag: string; box: string; pill: string }>> = {
  rose: {
    tag: "Potential concern",
    box: "border-[#E8B4B0] bg-[#FDF2F1] text-[#7F1D17]",
    pill: "bg-[#F6D5D2] text-[#7F1D17]",
  },
  orange: {
    tag: "Clarification",
    box: "border-[#FDBA74] bg-[#FFF0E3] text-[#7C2D12]",
    pill: "bg-[#FED7AA] text-[#7C2D12]",
  },
  amber: {
    tag: "Clarification",
    box: "border-[#FCD34D] bg-[#FEF3C7] text-[#78350F]",
    pill: "bg-[#FDE68A] text-[#78350F]",
  },
  peach: {
    tag: "Clarification",
    box: "border-[#FDBA74] bg-[#FFEDD5] text-[#7C2D12]",
    pill: "bg-[#FED7AA] text-[#7C2D12]",
  },
  lavender: {
    tag: "Private discussion",
    box: "border-[#C9B6EB] bg-[#F1ECFA] text-[#3F2768]",
    pill: "bg-[#E2D6F6] text-[#3F2768]",
  },
  blue: {
    tag: "Support",
    box: "border-[#93C5FD] bg-[#DBEAFE] text-[#1E3A8A]",
    pill: "bg-[#BFDBFE] text-[#1E3A8A]",
  },
  grey: {
    tag: "Neutral",
    box: "border-[#CBD5E1] bg-[#F1F5F9] text-[#1E293B]",
    pill: "bg-[#E2E8F0] text-[#1E293B]",
  },
  neutral: {
    tag: "Neutral",
    box: "border-[#CBD5E1] bg-[#F1F5F9] text-[#1E293B]",
    pill: "bg-[#E2E8F0] text-[#1E293B]",
  },
  brand: {
    tag: "Neutral",
    box: "border-[#CBD5E1] bg-[#F1F5F9] text-[#1E293B]",
    pill: "bg-[#E2E8F0] text-[#1E293B]",
  },
};

function ReviewAnswer({ value, options }: { value: string; options: ButtonOption[] }) {
  const chosen = options.find((o) => o.value === value);
  if (!chosen) {
    return <p className="text-[12.5px] italic text-slate-400">Not answered</p>;
  }
  const tone = REVIEW_TONES[chosen.tone];
  if (!tone) {
    // Green: plain text, nothing highlighted.
    return (
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] leading-relaxed text-slate-800">{chosen.label}</p>
        <span className="shrink-0 pt-0.5 text-[11px] font-semibold text-[#17643E]">Confirmed</span>
      </div>
    );
  }
  return (
    <div
      data-review-flag
      className={cn("flex items-start justify-between gap-3 rounded-xl border px-4 py-3", tone.box)}
    >
      <p className="text-[13px] font-medium leading-relaxed">{chosen.label}</p>
      <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold", tone.pill)}>
        {tone.tag}
      </span>
    </div>
  );
}

/** A typed answer (age, dates, details) in review mode. */
function ReviewText({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[11px] font-semibold text-slate-500">{label}</span>
      <span className={cn("text-[13px]", value ? "text-slate-800" : "italic text-slate-400")}>
        {value || "Not answered"}
      </span>
    </div>
  );
}

function OptionButtonGroup({
  label,
  value,
  onChange,
  options,
  readOnly,
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: ButtonOption[];
  readOnly?: boolean;
}) {
  const review = useContext(ReviewModeContext);
  if (review) {
    return (
      <div className="flex flex-col gap-2">
        {label && <p className="text-[12.5px] font-semibold text-slate-900">{label}</p>}
        <ReviewAnswer value={value} options={options} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3.5">
      {label && (
        <p className="mb-1 text-[12.5px] font-semibold leading-relaxed text-slate-900 sm:text-[13px]">
          {label}
        </p>
      )}
      <div className="flex flex-col gap-3.5" role="radiogroup">
        {options.map((option) => {
          const selected = value === option.value;
          const toneStyle = SELECTED_TONE_STYLES[option.tone];
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={readOnly}
              onClick={() => onChange(option.value)}
              className={cn(
                "flex min-h-[54px] w-full items-center gap-3.5 rounded-xl border px-4 py-4 text-left text-[12.5px] font-medium leading-relaxed transition-all duration-150 sm:text-[13px]",
                readOnly ? "cursor-not-allowed" : "cursor-pointer",
                selected
                  ? toneStyle.selected
                  : cn(
                    toneStyle.unselected,
                    !readOnly && toneStyle.hover,
                  ),
                !selected && readOnly && "opacity-70",
              )}
            >
              <span
                className={cn(
                  "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                  selected
                    ? toneStyle.radioSelected
                    : toneStyle.radioUnselected,
                )}
              >
                {selected && (
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                )}
              </span>
              <span className="flex-1 break-words">{option.label}</span>
              {selected && (
                <Check className={cn("h-3.5 w-3.5 shrink-0 stroke-[2.5]", toneStyle.checkColor)} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// The module's own number and title: "01. Personal Participation" becomes the
// gradient badge and heading a NumberedQuestion would show. A module with no
// number of its own ("Digital Assets") keeps just the heading.
function ModuleTag({
  children,
}: {
  children: React.ReactNode;
  colorClasses?: string;
}) {
  const text = React.Children.toArray(children)
    .filter((child): child is string => typeof child === "string")
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  const match = /^(\d+)([A-Z]?)\.\s*(.*)$/.exec(text);
  const number = match ? Number(match[1]) : null;
  const badgeLabel = match ? `${number}${match[2]}` : null;
  const title = match ? match[3] : text;

  return (
    <div className="mb-4 flex items-center gap-3.5">
      {number !== null && badgeLabel !== null && (
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${getBadgeGradient(
            number - 1,
          )} ${badgeLabel.length >= 3 ? "text-[13px] tracking-[0.01em]" : "text-[14px]"} font-bold leading-none text-white shadow-xs ring-1 ring-white/25 ring-inset`}
        >
          {badgeLabel}
        </span>
      )}
      <span className="flex-1 text-[13.5px] sm:text-[14px] font-bold leading-snug tracking-tight text-slate-900">
        {title}
      </span>
    </div>
  );
}

function PartHeader({
  children,
  icon,
  first,
}: {
  children: React.ReactNode;
  icon?: React.ReactNode;
  first?: boolean;
}) {
  const review = useContext(ReviewModeContext);
  const counts = useContext(ReviewCountsContext);
  const text = React.Children.toArray(children).join(" ");
  const section = Number(/Section\s+(\d+)/.exec(text)?.[1] ?? 0);
  const title = (
    <SectionTitle icon={icon} first={first} compact>
      {children}
    </SectionTitle>
  );
  if (!review) return title;
  const flagged = counts?.[section] ?? 0;
  return (
    <div data-part-header={section}>
      {title}
      <div className="-mt-2 mb-4 flex justify-end">
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
            flagged ? "bg-[#FFF0E3] text-[#A65320]" : "bg-[#E6F6EC] text-[#17643E]",
          )}
        >
          {flagged ? `${flagged} item${flagged === 1 ? "" : "s"} to review` : "No flagged responses"}
        </span>
      </div>
    </div>
  );
}

function FormGroup({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white px-6 py-11 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition-all duration-300 hover:border-slate-300/90 hover:shadow-[0_6px_18px_rgba(99,102,241,0.06)] sm:px-7 sm:py-12">
      {children}
    </div>
  );
}

function QuestionClusterBox({
  title,
  intro,
  children,
}: {
  title?: string;
  intro?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 px-5 py-10 shadow-[0_2px_10px_rgba(0,0,0,0.03)] sm:px-6 sm:py-11">
      {(title || intro) && (
        <div className="mb-5 px-0.5">
          {title && <ModuleTag>{title}</ModuleTag>}
          {intro && (
            <div className="flex flex-col gap-3 text-[12.5px] leading-[1.65] text-slate-600 sm:text-[13px]">
              {intro}
            </div>
          )}
        </div>
      )}
      <div className="flex flex-col gap-6">{children}</div>
    </div>
  );
}

function QuestionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-7 flex flex-col gap-3 text-[12.5px] leading-[1.65] text-slate-600 sm:text-[13px]">
      {children}
    </div>
  );
}

function ConditionalTextarea({
  visible,
  label,
  value,
  onChange,
  placeholder,
  required = false,
}: {
  visible: boolean;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
}) {
  const review = useContext(ReviewModeContext);
  if (!visible) return null;
  if (review) {
    return (
      <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
        <ReviewText label={label} value={value} />
      </div>
    );
  }
  return (
    <div className="mt-4 rounded-xl border border-slate-200 border-l-4 border-l-[#6366F1] bg-[#FBFBFE] p-4">
      <BoxedField label={label} required={required} className="min-h-[64px] px-3.5 py-2">
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          className={cn(boxedTextareaClasses, "min-h-[68px] text-[12.5px] placeholder:text-[12px]")}
        />
      </BoxedField>
    </div>
  );
}

function ClarificationNoticeBox({ visible }: { visible: boolean }) {
  const review = useContext(ReviewModeContext);
  const [copied, setCopied] = useState(false);

  // The notice is for the partner filling the form in, not for staff.
  if (!visible || review) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(CASE_MANAGER_SUPPORT_EMAIL);
      setCopied(true);
      toast.success("Case Manager email copied to clipboard.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.info(`Case Manager email: ${CASE_MANAGER_SUPPORT_EMAIL}`);
    }
  };

  return (
    <div className="mt-4 rounded-xl border border-[#FDBA74]/90 bg-[#FFFBF5] p-4 shadow-2xs">
      <div className="flex items-start gap-2">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#C2410C]" />
        <div className="flex-1 space-y-1.5 text-[12.5px] leading-relaxed text-slate-700">
          <p className="font-bold text-slate-900">Clarification required</p>
          <p>You have requested further clarification before continuing.</p>
          <p>Please contact your Let&apos;s Prenup Case Manager for assistance.</p>
        </div>
      </div>

      <div className="mt-3.5 rounded-lg border border-slate-200/90 bg-white p-3.5">
        <p className="text-[12.5px] font-bold text-slate-900">
          Case Manager Contact Details
        </p>
        <p className="mt-1.5 text-[11px] font-medium text-slate-500">Email</p>
        <a
          href={`mailto:${CASE_MANAGER_SUPPORT_EMAIL}`}
          className="mt-0.5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#4F46E5] underline-offset-2 hover:underline"
        >
          <Mail className="h-3.5 w-3.5 shrink-0" />
          {CASE_MANAGER_SUPPORT_EMAIL}
        </a>
        <button
          type="button"
          onClick={handleCopy}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-[12px] font-semibold text-white transition hover:bg-slate-800 cursor-pointer"
        >
          <Copy className="h-3.5 w-3.5" />
          {copied ? "Copied email address" : "Copy email address"}
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------- */
/* The module                                                              */
/* ---------------------------------------------------------------------- */

export interface PreLawyerQuestionnaireFormProps {
  /** Saved answers to start from. */
  initialValues?: Partial<QuestionnaireData> | null;
  /** Show the answers only, for the case manager, admin and lawyer. */
  review?: boolean;
  /** No changes (a submitted questionnaire, or a staff view). */
  readOnly?: boolean;
  /** Postnuptial wording for the timing question. */
  isPostnup?: boolean;
  /** Inside another page's panel: no page shell of its own. */
  embedded?: boolean;
  title?: string;
  description?: string;
  /** Shown above the questions (e.g. "Completed on ..."). */
  notice?: React.ReactNode;
  /** Every change, for autosave. */
  onChange?: (data: QuestionnaireData) => void;
  /** "Save & Exit": save, then leave. Without it the button just leaves. */
  onSaveExit?: () => Promise<void> | void;
  /** Submit; the questionnaire has been checked. Without it there is no Submit button. */
  onSubmit?: (data: QuestionnaireData) => Promise<void> | void;
  saving?: boolean;
}

/**
 * The pre-lawyer questionnaire. The partner fills it in on their own page;
 * the case manager, admin and lawyer case pages show the same questions in
 * review mode. One component, so a change here shows everywhere.
 */
export default function PreLawyerQuestionnaireForm({
  initialValues,
  review = false,
  readOnly: readOnlyProp = false,
  isPostnup = false,
  embedded = false,
  title = "Pre-Lawyer Questionnaire",
  description,
  notice,
  onChange,
  onSaveExit,
  onSubmit,
  saving = false,
}: PreLawyerQuestionnaireFormProps) {
  const readOnly = readOnlyProp || review;
  const [data, setData] = useState<QuestionnaireData>(() => ({
    ...PRE_LAWYER_INITIAL_DATA,
    ...(initialValues ?? {}),
  }));
  const [declarationError, setDeclarationError] = useState(false);

  // Keep in step with saved answers that arrive after the first render.
  const [lastInitial, setLastInitial] = useState(initialValues);
  if (initialValues !== lastInitial) {
    setLastInitial(initialValues);
    if (initialValues && Object.keys(initialValues).length > 0) {
      setData((prev) => ({ ...prev, ...initialValues }));
    }
  }

  // Only the partner's own edits are reported (not answers loaded from the case).
  const edited = useRef(false);
  const set = <K extends keyof QuestionnaireData>(key: K, value: QuestionnaireData[K]) => {
    edited.current = true;
    setData((prev) => ({ ...prev, [key]: value }));
  };
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  useEffect(() => {
    if (edited.current) onChangeRef.current?.(data);
  }, [data]);

  const hasBusinessOwnership = data.complianceBusinessOwnership === "Yes";
  const needsClarification =
    data.compliancePurpose === "Flagged" ||
    data.complianceLegalOpportunity === "Flagged_Clarification" ||
    data.complianceRoleUnderstanding === "Flagged_Clarification" ||
    data.complianceUpdateObligation === "Flagged_Clarification";

  // Review mode: count the highlighted answers under each section heading.
  const rootRef = useRef<HTMLDivElement>(null);
  const [counts, setCounts] = useState<Record<number, number>>({});
  useLayoutEffect(() => {
    if (!review || !rootRef.current) return;
    const next: Record<number, number> = {};
    let section = 0;
    rootRef.current
      .querySelectorAll<HTMLElement>("[data-part-header], [data-review-flag]")
      .forEach((el) => {
        if (el.hasAttribute("data-part-header")) section = Number(el.dataset.partHeader);
        else next[section] = (next[section] ?? 0) + 1;
      });
    setCounts((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    // The flags are read from what was rendered, which follows the answers.
  }, [review, data]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !onSubmit) return;
    if (needsClarification) {
      toast.info(
        `Please contact your Case Manager at ${CASE_MANAGER_SUPPORT_EMAIL} for clarification, then update your answer before submitting.`,
      );
      return;
    }
    if (!data.finalDeclarationSignature) {
      setDeclarationError(true);
      toast.error(
        "Please confirm that you have read and understood the accuracy declaration before submitting.",
      );
      return;
    }
    setDeclarationError(false);
    await onSubmit({
      ...data,
      complianceDataAccuracy: data.finalDeclarationSignature ? "Confirmed" : "",
    });
  };

  const body = (
    <ReviewModeContext.Provider value={review}>
      <ReviewCountsContext.Provider value={review ? counts : null}>
        <div ref={rootRef}>
          {notice}
          <form onSubmit={handleSubmit} noValidate>
            <fieldset disabled={readOnly} className="m-0 min-w-0 border-0 p-0 space-y-7">
          {/* ================= SECTION 1 ================= */}
          <PartHeader first icon={<ShieldCheck className="h-5 w-5" />}>
            Section 1: Personal Choice, Independence &amp; Professional Guidance
          </PartHeader>

          <FormGroup>
            <ModuleTag>01. Personal Participation</ModuleTag>
            <QuestionLabel>
              <p className="font-semibold text-slate-900">
                Please ensure that you complete this questionnaire independently.
                Your answers should reflect your own thoughts, decisions and
                understanding.
              </p>
              <p>
                You should feel comfortable raising any concerns privately with
                your independent solicitor.
              </p>
            </QuestionLabel>
            <OptionButtonGroup
              value={data.complianceParticipation}
              onChange={(v) => set("complianceParticipation", v)}
              readOnly={readOnly}
              options={[
                {
                  value: "Confirmed",
                  label:
                    "I confirm that my responses are my own and reflect my personal views.",
                  tone: "green",
                },
                {
                  value: "Flagged",
                  label:
                    "I would prefer to discuss this privately with my independent solicitor.",
                  tone: "lavender",
                },
              ]}
            />
          </FormGroup>

          <FormGroup>
            <ModuleTag>02. Purpose of this Questionnaire</ModuleTag>
            <QuestionLabel>
              <p className="font-semibold text-slate-900">
                This questionnaire is designed to help your independent
                solicitor understand your personal circumstances, financial
                position and any concerns before providing legal advice.
              </p>
              <p>
                Your answers will help your solicitor prepare for your
                consultation. Completing this questionnaire does not mean that
                you have received independent legal advice or that your
                solicitor has reviewed or approved your answers.
              </p>
            </QuestionLabel>
            <OptionButtonGroup
              value={data.compliancePurpose}
              onChange={(v) => set("compliancePurpose", v)}
              readOnly={readOnly}
              options={[
                {
                  value: "Confirmed",
                  label:
                    "I understand the purpose of this questionnaire and wish to continue.",
                  tone: "green",
                },
                {
                  value: "Flagged",
                  label: "I would like further clarification before continuing.",
                  tone: "orange",
                },
              ]}
            />
            <ClarificationNoticeBox visible={data.compliancePurpose === "Flagged"} />
          </FormGroup>

          <QuestionClusterBox
            title="03. Voluntary Participation & Freedom from Pressure"
            intro={
              <p>
                It is important that you consider this agreement freely and
                willingly, without pressure or undue influence. The following
                questions help us understand your decision.
              </p>
            }
          >
            <FormGroup>
              <ModuleTag>03A. Voluntary Participation</ModuleTag>
              <QuestionLabel>
                <p className="font-semibold text-slate-900">
                  Are you considering entering into this agreement freely and
                  willingly, without pressure, threats or undue influence from your
                  partner or anyone else?
                </p>
                <p>
                  You should have sufficient time to consider the agreement and
                  seek independent legal advice.
                </p>
              </QuestionLabel>
              <OptionButtonGroup
                value={data.complianceFreeWill}
                onChange={(v) => set("complianceFreeWill", v)}
                readOnly={readOnly}
                options={[
                  {
                    value: "Confirmed",
                    label:
                      "Yes, I confirm that I am considering this agreement freely and willingly.",
                    tone: "green",
                  },
                  {
                    value: "Not_Confirmed",
                    label:
                      "No, I do not feel that I am entering into this agreement freely and willingly.",
                    tone: "rose",
                  },
                  {
                    value: "Flagged",
                    label:
                      "I would prefer to discuss this privately with my independent solicitor.",
                    tone: "lavender",
                  },
                ]}
              />
            </FormGroup>

            <FormGroup>
              <ModuleTag>03B. Pressure to Enter the Agreement</ModuleTag>
              <QuestionLabel>
                <p className="font-semibold text-slate-900">
                  Has anyone pressured threatened you to enter into
                  this agreement against your wishes?
                </p>
              </QuestionLabel>
              <OptionButtonGroup
                value={data.compliancePressure}
                onChange={(v) => set("compliancePressure", v)}
                readOnly={readOnly}
                options={[
                  { value: "No", label: "No", tone: "green" },
                  { value: "Yes", label: "Yes", tone: "rose" },
                  {
                    value: "Flagged_Private",
                    label:
                      "I would prefer to discuss this privately with my independent solicitor.",
                    tone: "lavender",
                  },
                ]}
              />
            </FormGroup>

            <FormGroup>
              <ModuleTag>03C. Marriage or Civil Partnership Conditions</ModuleTag>
              <QuestionLabel>
                <p className="font-semibold text-slate-900">
                  Has anyone told you that your marriage or civil partnership will
                  not proceed unless you sign this agreement?
                </p>
              </QuestionLabel>
              <OptionButtonGroup
                value={data.complianceConditions}
                onChange={(v) => set("complianceConditions", v)}
                readOnly={readOnly}
                options={[
                  { value: "No", label: "No", tone: "green" },
                  { value: "Yes", label: "Yes", tone: "rose" },
                  {
                    value: "Flagged_Private",
                    label:
                      "I would prefer to discuss this privately with my independent solicitor.",
                    tone: "lavender",
                  },
                ]}
              />
            </FormGroup>
          </QuestionClusterBox>

          <QuestionClusterBox
            title="04. Independent Legal Advice & Understanding"
            intro={
              <>
                <p>
                  Independent legal advice is an important part of the agreement
                  process. The following questions help us understand whether you
                  are aware of the legal advice process, have had sufficient time
                  to consider the agreement and whether you need any additional
                  support before proceeding.
                </p>
                <p>
                  Each partner will select their own independent solicitor after
                  completing the Pre-Lawyer Questionnaire.
                </p>
              </>
            }
          >
            <FormGroup>
              <ModuleTag>04A. Understanding Independent Legal Advice</ModuleTag>
              <QuestionLabel>
                <p className="font-semibold text-slate-900">
                  Do you understand that you will need to obtain independent legal
                  advice from a solicitor who acts independently in your
                  interests, separately from your partner&apos;s solicitor?
                </p>
                <p>
                  Each partner must obtain independent legal advice from a
                  solicitor acting independently in their interests. To maintain separate representation under the
                  Let&apos;s Prenup process, each partner must select a solicitor
                  from a different law firm.
                </p>
                <p>
                  Your solicitor should explain the terms and legal implications
                  of the agreement before you sign it.
                </p>
              </QuestionLabel>
              <OptionButtonGroup
                value={data.complianceLegalOpportunity}
                onChange={(v) => set("complianceLegalOpportunity", v)}
                readOnly={readOnly}
                options={[
                  {
                    value: "Confirmed",
                    label:
                      "Yes, I understand the importance of obtaining independent legal advice.",
                    tone: "green",
                  },
                  {
                    value: "Flagged_Clarification",
                    label:
                      "I would like further clarification about independent legal advice.",
                    tone: "orange",
                  },
                ]}
              />
              <ClarificationNoticeBox
                visible={data.complianceLegalOpportunity === "Flagged_Clarification"}
              />
            </FormGroup>

            <FormGroup>
              <ModuleTag>04B. Understanding the Role of Let&apos;s Prenup</ModuleTag>
              <QuestionLabel>
                <p className="font-semibold text-slate-900">
                  Do you understand the difference between the services provided by
                  Let&apos;s Prenup and the independent legal advice provided by your
                  solicitor?
                </p>
                <p>
                  Let&apos;s Prenup provides a platform to help you prepare your
                  agreement and coordinate the process. Your Case Manager helps
                  coordinate your case, checks questionnaire information for
                  completeness and assists with the administrative process, but
                  does not provide legal advice or assess the legal suitability
                  of the agreement.
                </p>
                <p>
                  Your independent solicitor is responsible for advising you on
                  the legal implications of your agreement.
                </p>
              </QuestionLabel>
              <OptionButtonGroup
                value={data.complianceRoleUnderstanding}
                onChange={(v) => set("complianceRoleUnderstanding", v)}
                readOnly={readOnly}
                options={[
                  {
                    value: "Confirmed",
                    label: "Yes, I understand the difference.",
                    tone: "green",
                  },
                  {
                    value: "Flagged_Clarification",
                    label: "I would like further clarification before continuing.",
                    tone: "orange",
                  },
                ]}
              />
              <ClarificationNoticeBox
                visible={data.complianceRoleUnderstanding === "Flagged_Clarification"}
              />
            </FormGroup>

            <FormGroup>
              <ModuleTag>04C. Opportunity to Consider the Agreement</ModuleTag>
              <QuestionLabel>
                <p className="font-semibold text-slate-900">
                  Have you had sufficient time and opportunity to consider the
                  proposed agreement, ask questions and raise any concerns before
                  proceeding to obtain independent legal advice?
                </p>
              </QuestionLabel>
              <OptionButtonGroup
                value={data.complianceTimeToConsider}
                onChange={(v) => set("complianceTimeToConsider", v)}
                readOnly={readOnly}
                options={[
                  {
                    value: "Confirmed",
                    label:
                      "Yes, I have had sufficient time to consider the agreement.",
                    tone: "green",
                  },
                  {
                    value: "Flagged_MoreTime",
                    label: "I would like more time to consider the agreement.",
                    tone: "orange",
                  },
                  {
                    value: "Flagged_PrivateConcern",
                    label:
                      "I would prefer to discuss this privately with my independent solicitor.",
                    tone: "lavender",
                  },
                ]}
              />
            </FormGroup>

            <FormGroup>
              <ModuleTag>04D. Understanding and Communication Support</ModuleTag>
              <QuestionLabel>
                <p className="font-semibold text-slate-900">
                  Is there anything that may make it difficult for you to
                  understand or participate fully in the questionnaire or
                  independent legal advice process?
                </p>
              </QuestionLabel>
              <OptionButtonGroup
                value={data.complianceSupportNeeded}
                onChange={(v) => set("complianceSupportNeeded", v)}
                readOnly={readOnly}
                options={[
                  {
                    value: "Confirmed",
                    label: "No, I am comfortable proceeding.",
                    tone: "green",
                  },
                  {
                    value: "Flagged_Explanation",
                    label: "I would benefit from additional explanation.",
                    tone: "orange",
                  },
                  {
                    value: "Flagged_Accessibility",
                    label:
                      "I may need communication, language or accessibility support.",
                    tone: "blue",
                  },
                  {
                    value: "Flagged_Private",
                    label:
                      "I would prefer to discuss this privately with my independent solicitor.",
                    tone: "lavender",
                  },
                ]}
              />
            </FormGroup>

            <FormGroup>
              <ModuleTag>04E. Opportunity to Update Information</ModuleTag>
              <QuestionLabel>
                <p className="font-semibold text-slate-900">
                  Do you understand that you should inform your independent
                  solicitor if any important information about your personal or
                  financial circumstances changes before the agreement is signed?
                </p>
                <p>
                  Significant changes may include changes to your assets, income,
                  liabilities, employment, family circumstances or other financial
                  interests. You should keep your independent solicitor informed
                  of any relevant changes before signing the agreement.
                </p>
              </QuestionLabel>
              <OptionButtonGroup
                value={data.complianceUpdateObligation}
                onChange={(v) => set("complianceUpdateObligation", v)}
                readOnly={readOnly}
                options={[
                  {
                    value: "Confirmed",
                    label: "Yes, I understand.",
                    tone: "green",
                  },
                  {
                    value: "Flagged_Clarification",
                    label: "I would like further clarification.",
                    tone: "orange",
                  },
                ]}
              />
              <ClarificationNoticeBox
                visible={data.complianceUpdateObligation === "Flagged_Clarification"}
              />
            </FormGroup>
          </QuestionClusterBox>

          <FormGroup>
            <ModuleTag>05. Wedding or Civil Partnership Timing</ModuleTag>
            {isPostnup ? (
              <>
                <QuestionLabel>
                  <p className="font-semibold text-slate-900">
                    Has your marriage or civil partnership already taken place?
                  </p>
                </QuestionLabel>
                <OptionButtonGroup
                  value={data.weddingTimingAssessment}
                  onChange={(v) => set("weddingTimingAssessment", v)}
                  readOnly={readOnly}
                  options={[
                    { value: "Postnup_Yes", label: "Yes", tone: "green" },
                    {
                      value: "Postnup_No_Discuss",
                      label:
                        "No – I would like to discuss my circumstances with my independent solicitor.",
                      tone: "lavender",
                    },
                  ]}
                />
              </>
            ) : (
              <>
                <QuestionLabel>
                  <p className="font-semibold text-slate-900">
                    How soon is your planned wedding or civil partnership
                    ceremony?
                  </p>
                </QuestionLabel>
                <OptionButtonGroup
                  value={data.weddingTimingAssessment}
                  onChange={(v) => set("weddingTimingAssessment", v)}
                  readOnly={readOnly}
                  options={[
                    { value: "90+", label: "More than 90 days.", tone: "neutral" },
                    {
                      value: "60-90",
                      label: "Between 61 and 90 days.",
                      tone: "neutral",
                    },
                    {
                      value: "30-60",
                      label: "Between 31 and 60 days.",
                      tone: "neutral",
                    },
                    {
                      value: "14-30",
                      label: "Between 14 and 30 days.",
                      tone: "neutral",
                    },
                    {
                      value: "LessThan14",
                      label: "Less than 14 days.",
                      tone: "neutral",
                    },
                    {
                      value: "Unknown",
                      label: "I am not yet certain of the ceremony date.",
                      tone: "neutral",
                    },
                  ]}
                />
                {review ? (
                  <div className="mt-4">
                    <ReviewText
                      label="Planned wedding or civil partnership date"
                      value={data.weddingCeremonyDate ? new Date(data.weddingCeremonyDate).toLocaleDateString("en-GB") : ""}
                    />
                  </div>
                ) : (
                <div className="mt-4">
                  <BoxedField
                    label="Planned wedding or civil partnership date (Optional)"
                    className="min-h-[62px] rounded-xl px-3.5 py-2"
                  >
                    <WrappedInput
                      type="date"
                      value={data.weddingCeremonyDate}
                      onChange={(e) => set("weddingCeremonyDate", e.target.value)}
                      className="text-[12.5px]"
                    />
                  </BoxedField>
                </div>
                )}
              </>
            )}
          </FormGroup>

          {/* ================= SECTION 2 ================= */}
          <PartHeader icon={<Scale className="h-5 w-5" />}>
            Section 2: Legal Awareness, Court Considerations &amp; Future Planning
          </PartHeader>

          <FormGroup>
            <ModuleTag>06. How Courts Consider Nuptial Agreements</ModuleTag>
            <QuestionLabel>
              <p className="font-semibold text-slate-900">
                In England and Wales, a nuptial agreement is not automatically
                legally binding on a court. However, a court may give significant
                weight to an agreement where both parties entered into it freely,
                understood its implications and had the information necessary to
                make an informed decision.
              </p>
              <p>
                The Supreme Court decision in{" "}
                <em>Radmacher v Granatino [2010] UKSC 42</em> established
                important principles concerning the weight courts may give to
                nuptial agreements.
              </p>
              <p>
                The court will consider all the circumstances of the case,
                including fairness, the needs of both parties and any relevant
                changes in circumstances, when deciding what weight to give the
                agreement.
              </p>
            </QuestionLabel>
            <OptionButtonGroup
              value={data.complianceRadmacherUnderstanding}
              onChange={(v) => set("complianceRadmacherUnderstanding", v)}
              readOnly={readOnly}
              options={[
                {
                  value: "Confirmed",
                  label: "I understand this information.",
                  tone: "green",
                },
                {
                  value: "Flagged_Apply",
                  label:
                    "I would prefer to discuss this privately with my independent solicitor.",
                  tone: "lavender",
                },
              ]}
            />
          </FormGroup>

          <FormGroup>
            <ModuleTag>
              07. Future Changes in Personal and Financial Circumstances
            </ModuleTag>
            <QuestionLabel>
              <p className="font-semibold text-slate-900">
                Your personal and financial circumstances may change during your
                marriage or civil partnership. For example, you may have
                children, receive an inheritance, change employment, start a
                business, experience changes in your health or take on additional
                financial responsibilities.
              </p>
              <p>
                These changes may affect the fairness or practical effect of
                your agreement. You may therefore wish to review the agreement
                when significant circumstances change.
              </p>
            </QuestionLabel>
            <OptionButtonGroup
              value={data.complianceCourtDiscretion}
              onChange={(v) => set("complianceCourtDiscretion", v)}
              readOnly={readOnly}
              options={[
                {
                  value: "Confirmed",
                  label:
                    "I understand that future changes may affect my agreement.",
                  tone: "green",
                },
                {
                  value: "Flagged",
                  label:
                    "I would prefer to discuss this privately with my independent solicitor.",
                  tone: "lavender",
                },
              ]}
            />
          </FormGroup>

          <FormGroup>
            <ModuleTag>08. Understanding the Financial Effect</ModuleTag>
            <QuestionLabel>
              <p className="font-semibold text-slate-900">
                Your agreement may affect how financial assets and
                responsibilities are treated if your marriage or civil
                partnership ends.
              </p>
              <p>
                This may include property, savings, investments, income,
                pensions, businesses and other financial interests. Depending on
                its terms, the agreement may also affect financial claims you
                could otherwise make.
              </p>
              <p>
                The financial implications will depend on the terms of your
                agreement and the circumstances at the time of separation or
                divorce. Your independent solicitor should explain the potential
                implications before you decide whether to sign the agreement.
              </p>
            </QuestionLabel>
            <OptionButtonGroup
              value={data.complianceFinancialImpact}
              onChange={(v) => set("complianceFinancialImpact", v)}
              readOnly={readOnly}
              options={[
                {
                  value: "Confirmed",
                  label:
                    "I understand that the agreement may affect my financial rights.",
                  tone: "green",
                },
                {
                  value: "Flagged",
                  label:
                    "I would prefer to discuss this privately with my independent solicitor.",
                  tone: "lavender",
                },
              ]}
            />
          </FormGroup>

          <FormGroup>
            <ModuleTag>09. Pension Consideration</ModuleTag>
            <QuestionLabel>
              <p className="font-semibold text-slate-900">
                Pensions can represent a significant part of your financial
                position. Different types of pensions may have different values
                and benefits, and their treatment under a nuptial agreement can
                be complex.
              </p>
              <p>
                Your independent solicitor may recommend specialist pension
                advice, including advice from a Pension on Divorce Expert
                (PODE), where appropriate.
              </p>
            </QuestionLabel>
            <OptionButtonGroup
              value={data.compliancePodeUtilization}
              onChange={(v) => set("compliancePodeUtilization", v)}
              readOnly={readOnly}
              options={[
                {
                  value: "Confirmed",
                  label:
                    "I understand that pensions may require specialist consideration.",
                  tone: "green",
                },
                {
                  value: "Flagged_Advisor",
                  label:
                    "I would prefer to discuss my pension arrangements privately with my independent solicitor.",
                  tone: "lavender",
                },
              ]}
            />
          </FormGroup>

          <QuestionClusterBox
            title="10. Future Needs Assessment"
            intro={
              <>
                <p>
                  When considering a nuptial agreement, it is important to take
                  account of the present and potential future circumstances of
                  both partners.
                </p>
                <p>
                  Your independent solicitor may need to understand your ages,
                  relationship history, health, family responsibilities, housing
                  requirements, income needs and retirement plans when advising
                  you on the agreement.
                </p>
              </>
            }
          >
            <FormGroup>
              <ModuleTag>10A. Personal and Relationship Information</ModuleTag>
              <QuestionLabel>
                <p className="font-semibold text-slate-900">
                  Please provide the following information about yourself and your
                  partner.
                </p>
              </QuestionLabel>
              {review ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <ReviewText label="Your age" value={data.userAge} />
                  <ReviewText label="Your partner's age" value={data.partnerAge} />
                  <ReviewText label="How long have you been in a relationship?" value={data.relationshipDuration} />
                  <ReviewText label="How long have you lived together?" value={data.cohabitationDuration} />
                </div>
              ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <BoxedField label="Your age" required className="min-h-[62px] rounded-xl px-3.5 py-2">
                  <WrappedInput
                    type="number"
                    min={18}
                    max={110}
                    placeholder="Enter your age"
                    value={data.userAge}
                    onChange={(e) => set("userAge", e.target.value)}
                    required
                    className={cn(noSpinnerClass, "text-[12.5px]")}
                  />
                </BoxedField>
                <BoxedField label="Your partner's age" required className="min-h-[62px] rounded-xl px-3.5 py-2">
                  <WrappedInput
                    type="number"
                    min={18}
                    max={110}
                    placeholder="Enter your partner's age"
                    value={data.partnerAge}
                    onChange={(e) => set("partnerAge", e.target.value)}
                    required
                    className={cn(noSpinnerClass, "text-[12.5px]")}
                  />
                </BoxedField>
                <BoxedField
                  label="How long have you been in a relationship?"
                  required
                  className="min-h-[62px] rounded-xl px-3.5 py-2"
                >
                  <WrappedInput
                    type="text"
                    placeholder="Enter duration – e.g. 5 years"
                    value={data.relationshipDuration}
                    onChange={(e) => set("relationshipDuration", e.target.value)}
                    required
                    className="text-[12.5px]"
                  />
                </BoxedField>
                <BoxedField label="How long have you lived together? (Optional)" className="min-h-[62px] rounded-xl px-3.5 py-2">
                  <WrappedInput
                    type="text"
                    placeholder="Enter duration, if applicable"
                    value={data.cohabitationDuration}
                    onChange={(e) => set("cohabitationDuration", e.target.value)}
                    className="text-[12.5px]"
                  />
                </BoxedField>
              </div>
              )}
            </FormGroup>

            <FormGroup>
              <ModuleTag>10B. Health and Future Needs</ModuleTag>
              <QuestionLabel>
                <p className="font-semibold text-slate-900">
                  Do you or your partner have any health or medical circumstances
                  that may affect your present or future financial needs?
                </p>
              </QuestionLabel>
              <OptionButtonGroup
                value={data.medicalExists}
                onChange={(v) => set("medicalExists", v)}
                readOnly={readOnly}
                options={[
                  { value: "No", label: "No, there are no circumstances I need to disclose.", tone: "green" },
                  { value: "Yes", label: "Yes,  there are circumstances I would like my solicitor to consider.", tone: "orange" },
                  {
                    value: "Discuss_Private",
                    label:
                      "I would prefer to discuss this privately with my independent solicitor.",
                    tone: "lavender",
                  },
                ]}
              />
              <ConditionalTextarea
                visible={data.medicalExists === "Yes"}
                label="Please provide any relevant information you would like your independent solicitor to consider (Optional)."
                value={data.medicalDetails}
                onChange={(v) => set("medicalDetails", v)}
                placeholder="Describe any relevant health or medical circumstances."
              />
            </FormGroup>

            <FormGroup>
              <ModuleTag>10C. Children and Family Responsibilities</ModuleTag>
              <QuestionLabel>
                <p className="font-semibold text-slate-900">
                  Do you or your partner have children under the age of 18, or
                  adult children with additional needs who may require ongoing
                  financial support?
                </p>
              </QuestionLabel>
              <OptionButtonGroup
                value={data.childrenNeeds}
                onChange={(v) => set("childrenNeeds", v)}
                readOnly={readOnly}
                options={[
                  { value: "No", label: "No", tone: "green" },
                  { value: "Yes", label: "Yes,  I or my partner have children or family responsibilities that may involve ongoing financial support.", tone: "orange" },
                  {
                    value: "Discuss_Private",
                    label:
                      "I would prefer to discuss this privately with my independent solicitor.",
                    tone: "lavender",
                  },
                ]}
              />
              <ConditionalTextarea
                visible={data.childrenNeeds === "Yes"}
                label="Please provide relevant details about your family responsibilities and any ongoing financial support requirements (Optional)."
                value={data.childrenDetails}
                onChange={(v) => set("childrenDetails", v)}
                placeholder="Provide details about children or ongoing financial support needs."
              />
            </FormGroup>

            <FormGroup>
              <ModuleTag>10D. Housing Needs</ModuleTag>
              <QuestionLabel>
                <p className="font-semibold text-slate-900">
                  Have you considered the future housing needs of both yourself
                  and your partner when thinking about the proposed agreement?
                </p>
              </QuestionLabel>
              <OptionButtonGroup
                value={data.housingNeeds}
                onChange={(v) => set("housingNeeds", v)}
                readOnly={readOnly}
                options={[
                  {
                    value: "Yes",
                    label:
                      "Yes, I believe these needs have been considered.",
                    tone: "green",
                  },
                  {
                    value: "No",
                    label:
                      "No, I do not believe these needs have been adequately considered.",
                    tone: "orange",
                  },
                  {
                    value: "Discuss",
                    label:
                      "I would prefer to discuss this privately with my independent solicitor.",
                    tone: "lavender",
                  },
                ]}
              />
            </FormGroup>

            <FormGroup>
              <ModuleTag>10E. Income and Day-to-Day Financial Needs</ModuleTag>
              <QuestionLabel>
                <p className="font-semibold text-slate-900">
                  Have you considered the future income and day-to-day financial
                  needs of both yourself and your partner when thinking about the
                  proposed agreement?
                </p>
              </QuestionLabel>
              <OptionButtonGroup
                value={data.incomeNeeds}
                onChange={(v) => set("incomeNeeds", v)}
                readOnly={readOnly}
                options={[
                  {
                    value: "Yes",
                    label:
                      "Yes, I believe these needs have been considered.",
                    tone: "green",
                  },
                  {
                    value: "No",
                    label:
                      "No, I do not believe these needs have been adequately considered.",
                    tone: "orange",
                  },
                  {
                    value: "Discuss",
                    label:
                      "I would prefer to discuss this privately with my independent solicitor.",
                    tone: "lavender",
                  },
                ]}
              />
            </FormGroup>

            <FormGroup>
              <ModuleTag>10F. Pension and Retirement Needs</ModuleTag>
              <QuestionLabel>
                <p className="font-semibold text-slate-900">
                  Have you considered the future pension and retirement needs of
                  both yourself and your partner when thinking about the proposed
                  agreement?
                </p>
              </QuestionLabel>
              <OptionButtonGroup
                value={data.pensionNeeds}
                onChange={(v) => set("pensionNeeds", v)}
                readOnly={readOnly}
                options={[
                  {
                    value: "Yes",
                    label:
                      "Yes, I believe these needs have been considered.",
                    tone: "green",
                  },
                  {
                    value: "No",
                    label:
                      "No, I do not believe these needs have been adequately considered.",
                    tone: "orange",
                  },
                  {
                    value: "Discuss",
                    label:
                      "I would prefer to discuss this privately with my independent solicitor.",
                    tone: "lavender",
                  },
                ]}
              />
            </FormGroup>

            <FormGroup>
              <ModuleTag>10G. Financial Dependence and Career Considerations</ModuleTag>
              <QuestionLabel>
                <p className="font-semibold text-slate-900">
                  Have you considered whether either you or your partner may
                  become financially dependent on the other during the marriage
                  or civil partnership, for example due to childcare
                  responsibilities, reduced working hours, career breaks or caring
                  responsibilities?
                </p>
              </QuestionLabel>
              <OptionButtonGroup
                value={data.financialDependenceNeeds}
                onChange={(v) => set("financialDependenceNeeds", v)}
                readOnly={readOnly}
                options={[
                  {
                    value: "Yes",
                    label: "Yes, I have considered these possibilities.",
                    tone: "green",
                  },
                  {
                    value: "No",
                    label: "No, I do not believe these needs have been adequately considered. ",
                    tone: "orange",
                  },
                  {
                    value: "Discuss",
                    label:
                      "I would prefer to discuss this privately with my independent solicitor.",
                    tone: "lavender",
                  },
                ]}
              />
            </FormGroup>
          </QuestionClusterBox>

          {/* ================= SECTION 3 ================= */}
          <PartHeader icon={<Landmark className="h-5 w-5" />}>
            Section 3: Financial Information, Transparency &amp; Accuracy
          </PartHeader>

          <p className="text-[12.5px] leading-[1.65] text-slate-600 sm:text-[13px]">
            This section is designed to help your independent solicitor understand
            your financial circumstances, identify relevant financial interests
            and consider whether the information provided is sufficient for the
            preparation of your nuptial agreement.
          </p>

          <QuestionClusterBox>
            <FormGroup>
              <ModuleTag>11. Financial Disclosure Confirmation</ModuleTag>
              <QuestionLabel>
                <p className="font-semibold text-slate-900">
                  Have you provided complete and accurate information about your
                  financial circumstances, including all relevant assets, income,
                  liabilities, pensions and business interests?
                </p>
                <p>This should include financial interests held:</p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>In your sole name.</li>
                  <li>Jointly with another person.</li>
                  <li>Through a trust or other arrangement.</li>
                  <li>Held by another person or organisation on your behalf.</li>
                  <li>In which you have a beneficial interest.</li>
                  <li>In the UK or overseas.</li>
                </ul>
                <p>
                  You should provide the best available and reasonably up-to-date
                  information about the value of your assets and financial
                  interests.
                </p>
              </QuestionLabel>
              <OptionButtonGroup
                value={data.complianceDisclosureScope}
                onChange={(v) => set("complianceDisclosureScope", v)}
                readOnly={readOnly}
                options={[
                  {
                    value: "Confirmed",
                    label:
                      "I believe I have provided complete and accurate financial information.",
                    tone: "green",
                  },
                  {
                    value: "Unsure",
                    label:
                      "I am unsure whether my financial information is complete.",
                    tone: "orange",
                  },
                  {
                    value: "Flagged",
                    label:
                      "I would prefer to discuss this privately with my independent solicitor.",
                    tone: "lavender",
                  },
                ]}
              />
            </FormGroup>

            <FormGroup>
              <ModuleTag colorClasses="bg-green-50 text-green-600">
                11A. Digital Assets
              </ModuleTag>
              <QuestionLabel>
                <p className="font-semibold text-slate-900">
                  Do you own or have any financial interest in digital assets or
                  digital interests?
                </p>
                <p>Examples include:</p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>Cryptocurrency and digital currencies.</li>
                  <li>Non-fungible tokens (NFTs).</li>
                  <li>Digital wallets and cryptocurrency exchange accounts.</li>
                  <li>Online businesses and revenue-generating digital platforms.</li>
                  <li>Domain names and websites.</li>
                  <li>Digital intellectual property.</li>
                  <li>Other valuable digital assets or interests.</li>
                </ul>
              </QuestionLabel>
              <OptionButtonGroup
                value={data.complianceDigitalAssets}
                onChange={(v) => set("complianceDigitalAssets", v)}
                readOnly={readOnly}
                options={[
                  { value: "Yes", label: "Yes", tone: "green" },
                  { value: "No", label: "No", tone: "grey" },
                  {
                    value: "Flagged_Private",
                    label:
                      "I would prefer to discuss this privately with my independent solicitor.",
                    tone: "lavender",
                  },
                ]}
              />
              <ConditionalTextarea
                visible={data.complianceDigitalAssets === "Yes"}
                label="Please provide details of your digital assets or interests, including their type and estimated value where known (Optional)."
                value={data.complianceDigitalAssetsDetails}
                onChange={(v) => set("complianceDigitalAssetsDetails", v)}
                placeholder="Enter details – optional"
              />
            </FormGroup>

            <FormGroup>
              <ModuleTag colorClasses="bg-pink-50 text-pink-600">
                11B. Business Ownership
              </ModuleTag>
              <QuestionLabel>
                <p className="font-semibold text-slate-900">
                  Do you own or have a financial interest in a business, private
                  company or company shares?
                </p>
                <p>
                  This may include sole trader businesses, partnerships, limited
                  companies, shareholdings or other business interests.
                </p>
              </QuestionLabel>
              <OptionButtonGroup
                value={data.complianceBusinessOwnership}
                onChange={(v) => {
                  set("complianceBusinessOwnership", v);
                  if (v !== "Yes") {
                    set("complianceCorporateRestrictions", v === "No" ? "No" : "");
                    set("complianceCorporateRestrictionsDetails", "");
                  }
                }}
                readOnly={readOnly}
                options={[
                  { value: "Yes", label: "Yes", tone: "green" },
                  { value: "No", label: "No", tone: "grey" },
                  {
                    value: "Flagged_Private",
                    label:
                      "I would prefer to discuss this privately with my independent solicitor.",
                    tone: "lavender",
                  },
                ]}
              />
              {hasBusinessOwnership && (
                <div className="mt-5 border-t border-slate-100 pt-5">
                  <QuestionLabel>
                    <p className="font-semibold text-slate-900">
                      Are there any restrictions, agreements or arrangements
                      affecting the ownership, control or transfer of your
                      business interests?
                    </p>
                    <p>
                      Examples include shareholder agreements, partnership
                      agreements, articles of association, pre-emption rights or
                      other transfer restrictions.
                    </p>
                  </QuestionLabel>
                  <OptionButtonGroup
                    value={data.complianceCorporateRestrictions}
                    onChange={(v) => set("complianceCorporateRestrictions", v)}
                    readOnly={readOnly}
                    options={[
                      { value: "No", label: "No", tone: "green" },
                      { value: "Yes", label: "Yes", tone: "orange" },
                      { value: "Unsure", label: "I am unsure.", tone: "orange" },
                      {
                        value: "Flagged_Private",
                        label:
                          "I would prefer to discuss this privately with my independent solicitor.",
                        tone: "lavender",
                      },
                    ]}
                  />
                  <ConditionalTextarea
                    visible={data.complianceCorporateRestrictions === "Yes"}
                    label="Please provide details of any relevant restrictions or agreements."
                    value={data.complianceCorporateRestrictionsDetails}
                    onChange={(v) =>
                      set("complianceCorporateRestrictionsDetails", v)
                    }
                    placeholder="Enter details – optional"
                  />
                </div>
              )}
            </FormGroup>
          </QuestionClusterBox>

          <FormGroup>
            <ModuleTag>12. Global Assets and Expected Inheritance</ModuleTag>
            <QuestionLabel>
              <p className="font-semibold text-slate-900">
                Have you included all relevant financial interests outside the
                UK, as well as any significant future financial interests that
                you are aware of?
              </p>
              <p>This may include:</p>
              <p className="font-medium text-slate-800">
                Existing financial interests:
              </p>
              <ul className="list-disc space-y-1 pl-5">
                <li>Overseas property and investments.</li>
                <li>Overseas bank accounts and savings.</li>
                <li>Overseas business interests.</li>
                <li>Interests in trusts.</li>
                <li>Other financial interests held outside the UK.</li>
              </ul>
              <p className="font-medium text-slate-800">
                Expected future financial interests:
              </p>
              <ul className="list-disc space-y-1 pl-5">
                <li>Expected inheritances.</li>
                <li>Expected gifts.</li>
                <li>Anticipated business interests.</li>
                <li>
                  Other significant future financial interests that you are
                  aware of.
                </li>
              </ul>
              <p>
                Please distinguish between assets and interests you currently own
                and those you may receive in the future. An expected inheritance
                or gift should not be treated as an asset you already own.
              </p>
            </QuestionLabel>
            <OptionButtonGroup
              value={data.complianceWorldwideScope}
              onChange={(v) => set("complianceWorldwideScope", v)}
              readOnly={readOnly}
              options={[
                {
                  value: "Confirmed",
                  label:
                    "I believe I have included all relevant overseas and future financial interests.",
                  tone: "green",
                },
                {
                  value: "Unsure",
                  label:
                    "I am unsure whether all relevant interests have been included.",
                  tone: "orange",
                },
                {
                  value: "Flagged",
                  label:
                    "I would prefer to discuss this privately with my independent solicitor.",
                  tone: "lavender",
                },
              ]}
            />
          </FormGroup>

          <FormGroup>
            <ModuleTag>13. Accuracy Declaration</ModuleTag>
            <QuestionLabel>
              <p className="font-semibold text-slate-900">
                Please review all your answers carefully before submitting this
                questionnaire.
              </p>
              <p>By selecting the confirmation below, you acknowledge and confirm that:</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>
                  The information you have provided is true, complete and
                  accurate to the best of your knowledge and belief.
                </li>
                <li>
                  You have made reasonable efforts to provide information about
                  your relevant financial circumstances.
                </li>
                <li>
                  You understand that you should discuss any missing, incomplete
                  or uncertain information with your independent solicitor.
                </li>
                <li>
                  You can discuss, correct or update your information with your
                  independent solicitor before signing the agreement.
                </li>
                <li>
                  You understand that incomplete, inaccurate or deliberately
                  withheld material information may affect the legal advice you
                  receive and may be relevant when a court considers what weight
                  to give to your agreement.
                </li>
              </ul>
            </QuestionLabel>

            {review ? (
              data.finalDeclarationSignature ? (
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[13px] text-slate-800">I confirm that I have read and understood the declaration above.</p>
                  <span className="shrink-0 pt-0.5 text-[11px] font-semibold text-[#17643E]">Confirmed</span>
                </div>
              ) : (
                <p className="text-[12.5px] italic text-slate-400">Not confirmed</p>
              )
            ) : (
            <>
            {/* Mandatory declaration checkbox with Soft green selected state and #D93645 error state */}
            <label
              htmlFor="final_declaration_lock"
              className={cn(
                "group relative flex min-h-[52px] items-center gap-3.5 rounded-xl border px-4 py-4 transition-all duration-200",
                readOnly ? "cursor-not-allowed opacity-75" : "cursor-pointer",
                data.finalDeclarationSignature
                  ? "border-[#B9DEC5] bg-[#E7F5EC] text-[#286B45] shadow-xs"
                  : declarationError
                    ? "border-[#D93645] bg-[#FCEBEC]/60 text-[#A94350]"
                    : "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50/70",
              )}
            >
              <input
                type="checkbox"
                id="final_declaration_lock"
                name="finalDeclarationSignature"
                checked={data.finalDeclarationSignature}
                onChange={(e) => {
                  const checked = e.target.checked;
                  set("finalDeclarationSignature", checked);
                  if (checked) setDeclarationError(false);
                }}
                disabled={readOnly}
                className="sr-only"
              />
              <span
                className={cn(
                  "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                  data.finalDeclarationSignature
                    ? "border-[#168653] bg-[#168653] text-white"
                    : declarationError
                      ? "border-[#D93645] bg-white"
                      : "border-slate-300 bg-white group-hover:border-slate-400",
                )}
              >
                {data.finalDeclarationSignature && (
                  <Check className="h-3 w-3 stroke-[3]" />
                )}
              </span>
              <span className="flex-1 text-[12px] font-semibold leading-snug sm:text-[12.5px]">
                I confirm that I have read and understood the declaration above.
              </span>
            </label>

            {declarationError && !data.finalDeclarationSignature && (
              <p className="mt-2 text-[12px] font-semibold text-[#D93645]">
                Please confirm that you have read and understood the declaration
                above before submitting.
              </p>
            )}
            </>
            )}
          </FormGroup>

          {!readOnly && !review && onSubmit && (
            <SubmitBar
              isSaving={saving}
              label="Submit questionnaire"
              onSaveExit={onSaveExit}
              backHref="/dashboard"
              backLabel="Back to dashboard"
              compact
              disabled={needsClarification}
              errorSummary={
                needsClarification
                  ? `Please contact your Case Manager (${CASE_MANAGER_SUPPORT_EMAIL}) for clarification, then update your answer above to continue.`
                  : null
              }
            />
          )}
            </fieldset>
          </form>
        </div>
      </ReviewCountsContext.Provider>
    </ReviewModeContext.Provider>
  );

  if (embedded) return body;
  return (
    <FormShell
      title={title}
      stepLabel="Independent Legal Advice"
      readOnly={readOnly}
      compact
      icon={<ClipboardList className="h-5 w-5" />}
      description={description}
    >
      {body}
    </FormShell>
  );
}
