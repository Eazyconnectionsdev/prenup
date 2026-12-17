"use client";

/**
 * components/questionnaire/forms/LegalDeclarationForm.tsx
 *
 * Legal Declarations, shared by the couple's questionnaire, the partner's
 * read-only view, the staff "Update case" pages and the case detail Forms tab.
 * Where the answers come from and what a submit does are props: see ./sectionForm.ts
 * Stack: Next.js (App Router) + react-hook-form + zod + lucide-react + Tailwind
 *
 * DATA FLOW
 *   1. LOAD     useQuestionnaire -> GET /cases/{caseId}/section/{section}
 *                               -> fromApi() -> reset(form values)
 *   2. EDIT     react-hook-form holds the raw form state (two texts, eight tick boxes)
 *   3. VALIDATE legalDeclarationSchema (below) through zodResolver, on "Save & continue" only
 *   4. EXTRACT  toPayload(): the flat object the API expects
 *   5. SAVE     useQuestionnaire.save() -> POST /cases/{caseId}/questionnaire/legal-declaration
 *   6. NAVIGATE save() raises the saved toast, whose countdown moves to the next step
 *
 * Everything this form needs is in this file, apart from the wording of the
 * declarations themselves, which the partner's read-only view shows too and so
 * lives in one place: components/questionnaire/declarations.ts
 */

import React from "react";
import Link from "next/link";
import { useForm, useWatch, type UseFormRegisterReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, FileText, Loader2, ShieldCheck, TriangleAlert } from "lucide-react";
import { DownwardSelect, Tooltip } from "@/components/questionnaire/QuestionnaireUI";
import {
  DECLARATIONS,
  INTERNATIONAL_DETAIL_LABEL,
  INTERNATIONAL_QUESTION,
  INTERNATIONAL_TOOLTIP,
  PREVIOUS_AGREEMENT_QUESTION,
  PREVIOUS_AGREEMENT_STATUSES,
  PREVIOUS_AGREEMENT_TOOLTIP,
  PREVIOUS_AGREEMENT_TYPES,
} from "@/components/questionnaire/declarations";
import {
  pageInnerClass,
  pageShellClass,
  useSectionFormSync,
  type SectionFormProps,
} from "./sectionForm";

/* -------------------------------------------------------------------------- */
/*  Config                                                                     */
/* -------------------------------------------------------------------------- */

const PREVIOUS_STEP = "/dashboard/personal-info";

/** Set to true while developing to see the extracted payload under the form. */
const SHOW_PAYLOAD_PREVIEW = false;

/** A court-ready answer is written in the third person, not as "I" or "we". */
const FIRST_PERSON = /\b(I|me|my|myself|we|us|our)\b/i;

const TIPS = {
  objectives:
    'Please describe the purpose of this agreement objectively. For example: "James and Sarah wish to clarify their financial arrangements before marriage."',
  livingSituation:
    "Include significant future plans such as purchasing property, relocating overseas, major career changes, or plans to have children.",
};

/* -------------------------------------------------------------------------- */
/*  Validation schema                                                          */
/* -------------------------------------------------------------------------- */

/** A declaration is a statement being confirmed, so an unticked box is unanswered. */
const mustConfirm = (message: string) =>
  z.boolean().refine((value) => value === true, { message });

/** A Yes or No question: an empty choice is an unanswered question. */
const yesNo = z
  .enum(["Yes", "No", ""])
  // The explicit boolean stops TypeScript narrowing the type to "Yes" | "No" alone.
  .refine((value): boolean => value !== "", { message: "Choose Yes or No" });

/** Optional, trimmed free text with a length limit. */
const optionalText = (max: number) => z.string().trim().max(max, "This answer is too long");

export const legalDeclarationSchema = z.object({
  /* The two written answers */
  agreementObjectives: z
    .string()
    .trim()
    .min(1, "An overview of what you are aiming to achieve is required")
    .max(1500, "An overview of what you are aiming to achieve is too long"),
  livingSituationFuture: z
    .string()
    .trim()
    .min(1, "Your living situation answer is required")
    .max(1500, "Your living situation answer is too long"),

  /* Previous agreements and orders */
  hasPreviousAgreement: yesNo,
  previousAgreementType: optionalText(80),
  previousAgreementStatus: optionalText(80),
  previousAgreementSummary: optionalText(1500),

  /* International connections */
  hasInternationalConnections: yesNo,
  internationalSummary: optionalText(1500),

  /* Declarations of understanding */
  confirmPersonalEffects: mustConfirm("Confirm how personal possessions should be treated"),
  confirmHouseholdDivision: mustConfirm("Confirm how household items should be divided"),
  acknowledgeCourtChildren: mustConfirm(
    "Acknowledge the court's powers over children's welfare",
  ),
  confirmCostSharing: mustConfirm("Confirm how the costs will be shared"),
  confirmUndueInfluence: mustConfirm("Confirm you understand the undue influence point"),
  confirmIla: mustConfirm("Confirm you understand the independent legal advice point"),
  confirmFinancialDisclosure: mustConfirm("Confirm you understand the financial disclosure point"),
  confirmPlatformDisclaimer: mustConfirm("Confirm you have read the platform disclaimer"),
  confirmAccuracy: mustConfirm("Confirm the information you have given is accurate"),
}).superRefine((value, ctx) => {
  // The follow-up details are needed only when the answer above is Yes.
  if (value.hasPreviousAgreement === "Yes") {
    if (!value.previousAgreementType.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["previousAgreementType"],
        message: "Select the type of agreement or order",
      });
    }
    if (!value.previousAgreementStatus.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["previousAgreementStatus"],
        message: "Select whether it still applies",
      });
    }
  }
  if (value.hasInternationalConnections === "Yes" && !value.internationalSummary.trim()) {
    ctx.addIssue({
      code: "custom",
      path: ["internationalSummary"],
      message: "Briefly describe the countries, assets or plans involved",
    });
  }
});

export type LegalDeclarationForm = z.infer<typeof legalDeclarationSchema>;

const EMPTY_FORM: LegalDeclarationForm = {
  agreementObjectives: "",
  livingSituationFuture: "",
  hasPreviousAgreement: "",
  previousAgreementType: "",
  previousAgreementStatus: "",
  previousAgreementSummary: "",
  hasInternationalConnections: "",
  internationalSummary: "",
  confirmPersonalEffects: false,
  confirmHouseholdDivision: false,
  acknowledgeCourtChildren: false,
  confirmCostSharing: false,
  confirmUndueInfluence: false,
  confirmIla: false,
  confirmFinancialDisclosure: false,
  confirmPlatformDisclaimer: false,
  confirmAccuracy: false,
};

/* -------------------------------------------------------------------------- */
/*  Data extraction: API section  <->  form values                             */
/* -------------------------------------------------------------------------- */

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
const flag = (value: unknown) => value === true;
const choice = (value: unknown): "Yes" | "No" | "" =>
  value === "Yes" || value === "No" ? value : "";

/** `myInformation.legalDeclaration` -> the form values. */
export function fromApi(saved: Record<string, unknown> | undefined): LegalDeclarationForm {
  return {
    agreementObjectives: text(saved?.agreementObjectives),
    livingSituationFuture: text(saved?.livingSituationFuture),
    hasPreviousAgreement: choice(saved?.hasPreviousAgreement),
    previousAgreementType: text(saved?.previousAgreementType),
    previousAgreementStatus: text(saved?.previousAgreementStatus),
    previousAgreementSummary: text(saved?.previousAgreementSummary),
    hasInternationalConnections: choice(saved?.hasInternationalConnections),
    internationalSummary: text(saved?.internationalSummary),
    confirmPersonalEffects: flag(saved?.confirmPersonalEffects),
    confirmHouseholdDivision: flag(saved?.confirmHouseholdDivision),
    acknowledgeCourtChildren: flag(saved?.acknowledgeCourtChildren),
    confirmCostSharing: flag(saved?.confirmCostSharing),
    confirmUndueInfluence: flag(saved?.confirmUndueInfluence),
    confirmIla: flag(saved?.confirmIla),
    confirmFinancialDisclosure: flag(saved?.confirmFinancialDisclosure),
    confirmPlatformDisclaimer: flag(saved?.confirmPlatformDisclaimer),
    confirmAccuracy: flag(saved?.confirmAccuracy),
  };
}

/** The form values -> the body posted to the questionnaire endpoint. */
export function toPayload(values: LegalDeclarationForm) {
  return {
    agreementObjectives: values.agreementObjectives,
    livingSituationFuture: values.livingSituationFuture,
    hasPreviousAgreement: values.hasPreviousAgreement,
    previousAgreementType: values.hasPreviousAgreement === "Yes" ? values.previousAgreementType : "",
    previousAgreementStatus: values.hasPreviousAgreement === "Yes" ? values.previousAgreementStatus : "",
    previousAgreementSummary: values.hasPreviousAgreement === "Yes" ? values.previousAgreementSummary : "",
    hasInternationalConnections: values.hasInternationalConnections,
    internationalSummary: values.hasInternationalConnections === "Yes" ? values.internationalSummary : "",
    confirmPersonalEffects: values.confirmPersonalEffects,
    confirmHouseholdDivision: values.confirmHouseholdDivision,
    acknowledgeCourtChildren: values.acknowledgeCourtChildren,
    confirmCostSharing: values.confirmCostSharing,
    confirmUndueInfluence: values.confirmUndueInfluence,
    confirmIla: values.confirmIla,
    confirmFinancialDisclosure: values.confirmFinancialDisclosure,
    confirmPlatformDisclaimer: values.confirmPlatformDisclaimer,
    confirmAccuracy: values.confirmAccuracy,
  };
}

/* -------------------------------------------------------------------------- */
/*  Small UI building blocks                                                   */
/* -------------------------------------------------------------------------- */

/** The written answers sit on a white card, so the box stays white too. */
const textareaClass = (hasError: boolean) =>
  [
    "w-full rounded-xl border px-4 py-3 text-[13.5px] font-medium text-slate-900 transition-all duration-200",
    "placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:ring-4 outline-none",
    "disabled:cursor-not-allowed disabled:opacity-70 min-h-[90px] resize-y",
    hasError
      ? "border-rose-300 bg-rose-50/40 focus:border-rose-400 focus:ring-rose-500/10"
      : "border-slate-200 bg-white focus:border-[#6366F1] focus:ring-[#6366F1]/10",
  ].join(" ");

/** The numbered badge colours, cycling green, orange, blue. */
const QUESTION_BADGES = [
  "from-emerald-400 via-emerald-500 to-teal-600 shadow-[0_8px_20px_rgba(16,185,129,0.30)]",
  "from-amber-400 via-orange-500 to-amber-600 shadow-[0_8px_20px_rgba(245,158,11,0.30)]",
  "from-blue-400 via-blue-500 to-indigo-600 shadow-[0_8px_20px_rgba(37,99,235,0.30)]",
];

/** One message, under the answer it is about. */
function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p
      role="alert"
      data-error-path={id}
      className="mt-1.5 text-[11.5px] font-medium leading-snug text-rose-600"
    >
      {error}
    </p>
  );
}

/** A long-form question on its own numbered card, with its answer inside. */
function Question({
  number,
  htmlFor,
  question,
  info,
  error,
  children,
}: {
  number: number;
  htmlFor: string;
  question: string;
  info?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-7 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_24px_rgba(99,102,241,0.06)] hover:border-slate-300/90 transition-all duration-300">
      <div className="mb-3.5 flex items-start gap-3">
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${
            QUESTION_BADGES[(number - 1) % QUESTION_BADGES.length]
          } text-white text-[12px] font-bold shadow-xs mt-0.5 ring-1 ring-white/25 ring-inset`}
        >
          {number}
        </span>
        <label
          htmlFor={htmlFor}
          className="text-[14px] sm:text-[14.5px] font-bold leading-relaxed text-slate-900 flex-1 flex items-center justify-between gap-2"
        >
          <span>{question}</span>
          {info && <Tooltip text={info} />}
        </label>
      </div>
      {children}
      <FieldError id={htmlFor} error={error} />
    </div>
  );
}

/** A select box, styled to sit on the white card with the written answers. */
const selectClass = (hasError: boolean) =>
  [
    "w-full rounded-xl border bg-white px-4 py-3 text-[13.5px] font-medium text-slate-900 transition-all duration-200",
    "hover:border-slate-300 focus:ring-4 outline-none disabled:cursor-not-allowed disabled:opacity-70",
    hasError
      ? "border-rose-300 focus:border-rose-400 focus:ring-rose-500/10"
      : "border-slate-200 focus:border-[#6366F1] focus:ring-[#6366F1]/10",
  ].join(" ");

const subLabelClass = "mb-2 block text-[13.5px] font-bold text-slate-900 leading-snug";

/** Two large Yes / No cards, for a question that has to be answered. */
function YesNoChoice({
  name,
  value,
  registration,
}: {
  name: string;
  value: "Yes" | "No" | "";
  registration: UseFormRegisterReturn;
}) {
  return (
    <div className="grid grid-cols-2 gap-4">
      {(["Yes", "No"] as const).map((option) => {
        const id = `${name}_${option}`;
        const checked = value === option;
        return (
          <label
            key={option}
            htmlFor={id}
            className={`flex cursor-pointer items-center justify-center rounded-xl border-2 px-5 py-3.5 text-[14px] font-semibold transition-all duration-200 ${
              checked
                ? "border-[#6366F1] bg-indigo-50 text-[#4338CA] shadow-[0_6px_18px_rgba(99,102,241,0.12)]"
                : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/50"
            }`}
          >
            <input type="radio" id={id} value={option} className="sr-only" {...registration} />
            {option}
          </label>
        );
      })}
    </div>
  );
}

/** The divider above the declarations. */
function SectionTitle({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mb-5 mt-8 flex items-center gap-3.5 border-b border-slate-200/80 pb-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F89AA8] via-[#E28691] to-[#C0374F] text-white shadow-md shadow-slate-900/10 ring-1 ring-white/30 ring-inset [&>svg]:h-5.5 [&>svg]:w-5.5 [&>svg]:stroke-[2.2] [&>svg]:text-white [&>svg]:drop-shadow-xs">
        {icon}
      </div>
      <span className="text-lg sm:text-[20px] font-bold tracking-tight text-slate-900">
        {children}
      </span>
    </div>
  );
}

/**
 * One declaration, as a card that is ticked to confirm it. The tick box is a
 * real checkbox kept visually hidden inside the label, so the whole card is
 * clickable and the control can still take focus.
 */
function CheckCard({
  id,
  title,
  description,
  info,
  checked,
  error,
  registration,
}: {
  id: string;
  title: string;
  description: string;
  info?: string;
  checked: boolean;
  error?: string;
  registration: UseFormRegisterReturn;
}) {
  return (
    <label
      htmlFor={id}
      className={`group relative mb-3 flex items-start gap-3.5 rounded-xl border p-4.5 transition-all duration-200 cursor-pointer ${
        checked
          ? "border-[#6366F1] bg-[#6366F1]/5 ring-2 ring-[#6366F1]/20 shadow-xs"
          : error
            ? "border-rose-300 bg-rose-50/40 hover:border-rose-400"
            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
      }`}
    >
      <input type="checkbox" id={id} className="sr-only" {...registration} />
      <span
        className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border-2 transition-all duration-200 ${
          checked
            ? "border-[#6366F1] bg-[#6366F1]"
            : "border-slate-300 bg-white group-hover:border-slate-400"
        }`}
      >
        {checked && (
          <svg
            viewBox="0 0 10 10"
            className="h-2.5 w-2.5"
            fill="none"
            stroke="white"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M1 5l2.5 3L9 1" />
          </svg>
        )}
      </span>
      <div className="flex-1 min-w-0">
        <div
          className={`text-[13.5px] font-semibold leading-snug flex items-center gap-1.5 ${
            checked ? "text-[#4338CA]" : "text-slate-900"
          }`}
        >
          <span>{title}</span>
          {info && <Tooltip text={info} />}
        </div>
        <div className="mt-1 text-[12.5px] font-normal leading-relaxed text-slate-500">
          {description}
        </div>
        <FieldError id={id} error={error} />
      </div>
    </label>
  );
}

/** The nudge shown when an answer is written as "I" or "we". */
function ThirdPersonTip() {
  return (
    <p className="mt-2 text-[0.85rem] font-medium text-amber-700">
      Tip: try rephrasing this in the third person using your names to keep it court-ready.
    </p>
  );
}

/** The decorative 3D graphic beside the page heading. */
function HeaderIllustration() {
  return (
    <div className="relative hidden md:flex items-center justify-center shrink-0 select-none">
      <div className="absolute -inset-2 bg-gradient-to-tr from-indigo-200/40 via-purple-200/30 to-pink-200/20 rounded-3xl blur-xl" />
      <svg
        width="136"
        height="98"
        viewBox="0 0 136 98"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 drop-shadow-[0_8px_20px_rgba(99,102,241,0.16)]"
        aria-hidden="true"
      >
        <path d="M10 22L11.5 17L16.5 15.5L11.5 14L10 9L8.5 14L3.5 15.5L8.5 17L10 22Z" fill="#818CF8" opacity="0.9" />
        <path d="M128 28L129 24L133 23L129 22L128 18L127 22L123 23L127 24L128 28Z" fill="#A78BFA" opacity="0.85" />
        <rect x="24" y="6" width="68" height="84" rx="12" fill="#FFFFFF" stroke="#E0E7FF" strokeWidth="1.5" />
        <rect x="32" y="16" width="24" height="4" rx="2" fill="#E2E8F0" />
        <rect x="32" y="24" width="30" height="3" rx="1.5" fill="#EEF2F6" />
        <rect x="32" y="30" width="24" height="3" rx="1.5" fill="#EEF2F6" />
        <line x1="32" y1="40" x2="84" y2="40" stroke="#EEF2F6" strokeWidth="1.5" strokeDasharray="2 2" />
        <rect x="32" y="47" width="40" height="3" rx="1.5" fill="#EEF2F6" />
        <rect x="32" y="54" width="46" height="3" rx="1.5" fill="#F1F5F9" />
        <rect x="32" y="61" width="30" height="3" rx="1.5" fill="#F1F5F9" />
        <circle cx="74" cy="24" r="13" fill="#6366F1" />
        <path d="M70 24L73 27L79 21" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="98" cy="78" rx="15" ry="5.5" fill="#6366F1" />
        <rect x="83" y="74" width="30" height="4" fill="#4F46E5" />
        <ellipse cx="98" cy="74" rx="15" ry="5.5" fill="#818CF8" />
        <rect x="83" y="67" width="30" height="4" fill="#6366F1" />
        <ellipse cx="98" cy="67" rx="15" ry="5.5" fill="#818CF8" />
        <ellipse cx="98" cy="65" rx="15" ry="5.5" fill="#A5B4FC" />
      </svg>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Helpers for a refused submit                                               */
/* -------------------------------------------------------------------------- */

/** The line beside the button: how many answers are still outstanding. */
function errorSummary(count: number) {
  if (count === 0) return null;
  return count === 1
    ? "One field still needs your attention before you can continue."
    : `${count} fields still need your attention before you can continue.`;
}

/**
 * Brings the first answer that failed into view and puts the cursor in it. The
 * tick boxes are visually hidden, so the message under the card is what is
 * scrolled to when the field itself cannot be seen.
 */
function focusFirstError(names: string[]) {
  const name = names[0];
  if (!name) return;
  const control = document.getElementById(name);
  const target =
    control ?? document.querySelector<HTMLElement>(`[data-error-path="${name}"]`);
  if (!target) return;
  target.scrollIntoView({ behavior: "smooth", block: "center" });
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  ) {
    target.focus({ preventScroll: true });
  }
}

/* -------------------------------------------------------------------------- */
/*  Form                                                                       */
/* -------------------------------------------------------------------------- */

export type LegalDeclarationPayload = ReturnType<typeof toPayload>;

export default function LegalDeclarationForm({
  initialValues,
  onSubmit,
  onValuesChange,
  readOnly = false,
  embedded = false,
  isSaving = false,
  submitDisabled = false,
  stepInfo,
  exitHref,
  title,
  description,
  submitLabel,
  status,
  onEdit,
}: SectionFormProps<LegalDeclarationPayload>) {
  const form = useForm<LegalDeclarationForm>({
    resolver: zodResolver(legalDeclarationSchema),
    defaultValues: fromApi(initialValues),
    // Nothing is checked until the person asks to continue; after that each
    // answer re-checks as it is edited, so a message goes once it is given.
    mode: "onSubmit",
    reValidateMode: "onChange",
    // The cursor is placed by hand below, so the answer is scrolled to the
    // middle of the screen rather than jumped to.
    shouldFocusError: false,
  });
  const {
    control,
    register,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors },
  } = form;

  // Nothing can be saved while the partner is reviewing or editing.
  const iAmWaitingForReview = submitDisabled;

  // LOAD: shows the answers handed in; edits are reported back to the caller.
  useSectionFormSync(form, { initialValues, fromApi, toPayload, onValuesChange, onEdit });

  /* 3. VALIDATE -> 4. EXTRACT -> 5. SAVE (by the caller) -------------------- */
  const onContinue = handleSubmit(
    (values) => onSubmit?.(toPayload(values)),
    (fieldErrors) => focusFirstError(Object.keys(fieldErrors)),
  );

  // The cards show whether they are ticked, and the two written answers are
  // checked for first-person wording as they are typed.
  const values = useWatch({ control, defaultValue: EMPTY_FORM });

  // Answering No clears the follow-up details, so nothing hidden is saved.
  const previousAgreementRegistration = register("hasPreviousAgreement", {
    onChange: (event) => {
      if (event.target.value !== "Yes") {
        setValue("previousAgreementType", "");
        setValue("previousAgreementStatus", "");
        setValue("previousAgreementSummary", "");
      }
    },
  });
  const internationalRegistration = register("hasInternationalConnections", {
    onChange: (event) => {
      if (event.target.value !== "Yes") setValue("internationalSummary", "");
    },
  });

  const summary = errorSummary(Object.keys(errors).length);
  const livePayload = SHOW_PAYLOAD_PREVIEW ? toPayload(getValues()) : null;

  return (
    <div className={pageShellClass(embedded)}>
      <div className={pageInnerClass(embedded)}>
        {/* ------------------------------ Header ------------------------------ */}
        <header className="mb-7 flex items-start justify-between gap-6">
          <div>
            {stepInfo && (
              <div className="mb-2 flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-50 to-purple-50 px-3 py-1 text-[11.5px] font-semibold text-indigo-700 border border-indigo-100/90 shadow-2xs">
                  Step {stepInfo.number} of {stepInfo.total}
                </span>
              </div>
            )}

            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F89AA8] via-[#E28691] to-[#C0374F] text-white shadow-md shadow-slate-900/10 ring-1 ring-white/30 ring-inset [&>svg]:h-5.5 [&>svg]:w-5.5 [&>svg]:stroke-[2.2] [&>svg]:text-white [&>svg]:drop-shadow-xs">
                <FileText className="h-5 w-5" />
              </div>
              <h1 className="text-2xl sm:text-[27px] font-bold tracking-tight text-slate-900">
                {title ?? "Legal Declarations"}
              </h1>
            </div>

            <p className="mt-2 pl-[58px] max-w-2xl text-[13.5px] leading-relaxed text-[#64748B]">
              {description ?? (
                <>
                  Please review and confirm your understanding of the following foundational
                  principles for your agreement.
                </>
              )}
            </p>
          </div>

          <HeaderIllustration />
        </header>

        <form onSubmit={onContinue} noValidate className="space-y-6">
          {/* A disabled fieldset disables every control inside it, for read-only views. */}
          {/* Read-only while the partner reviews or edits (submitDisabled). */}
          <fieldset disabled={readOnly || submitDisabled} className="m-0 min-w-0 space-y-6 border-0 p-0">
          {/* ------------------------ The written answers ---------------------- */}
          <Question
            number={1}
            htmlFor="agreementObjectives"
            question="Please provide a brief overview of what you are both aiming to achieve with this agreement and your primary reasons for putting it in place."
            info={TIPS.objectives}
            error={errors.agreementObjectives?.message}
          >
            <textarea
              id="agreementObjectives"
              rows={4}
              maxLength={1500}
              placeholder="Describe what you both aim to achieve with this agreement..."
              className={textareaClass(!!errors.agreementObjectives)}
              {...register("agreementObjectives")}
            />
            {FIRST_PERSON.test(values.agreementObjectives ?? "") && <ThirdPersonTip />}
          </Question>

          <Question
            number={2}
            htmlFor="livingSituationFuture"
            question="Please provide a summary of your current living arrangements and any significant future plans (e.g., upcoming property purchases, relocating abroad, or major career changes)."
            info={TIPS.livingSituation}
            error={errors.livingSituationFuture?.message}
          >
            <textarea
              id="livingSituationFuture"
              rows={4}
              maxLength={1500}
              placeholder="Summarise your current living arrangements and any future plans..."
              className={textareaClass(!!errors.livingSituationFuture)}
              {...register("livingSituationFuture")}
            />
            {FIRST_PERSON.test(values.livingSituationFuture ?? "") && <ThirdPersonTip />}
          </Question>

          {/* ------------------ Previous agreements and orders ------------------ */}
          <Question
            number={3}
            htmlFor="hasPreviousAgreement_Yes"
            question={PREVIOUS_AGREEMENT_QUESTION}
            info={PREVIOUS_AGREEMENT_TOOLTIP}
            error={errors.hasPreviousAgreement?.message}
          >
            <YesNoChoice
              name="hasPreviousAgreement"
              value={values.hasPreviousAgreement ?? ""}
              registration={previousAgreementRegistration}
            />
            {values.hasPreviousAgreement === "Yes" && (
              <div className="mt-4 space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div>
                  <label htmlFor="previousAgreementType" className={subLabelClass}>
                    Type of agreement or order <span className="ml-0.5 text-red-500 font-bold">*</span>
                  </label>
                  <DownwardSelect
                    id="previousAgreementType"
                    name="previousAgreementType"
                    value={values.previousAgreementType ?? ""}
                    onChange={(next) =>
                      setValue("previousAgreementType", next, {
                        shouldDirty: true,
                        shouldTouch: true,
                        shouldValidate: form.formState.submitCount > 0,
                      })
                    }
                    options={PREVIOUS_AGREEMENT_TYPES.map((option) => ({
                      value: option,
                      label: option,
                    }))}
                    placeholder="Select..."
                    hasError={!!errors.previousAgreementType}
                    className="bg-white"
                  />
                  <FieldError id="previousAgreementType" error={errors.previousAgreementType?.message} />
                </div>

                <div>
                  <label htmlFor="previousAgreementStatus" className={subLabelClass}>
                    Does it still apply or have ongoing effect? <span className="ml-0.5 text-red-500 font-bold">*</span>
                  </label>
                  <DownwardSelect
                    id="previousAgreementStatus"
                    name="previousAgreementStatus"
                    value={values.previousAgreementStatus ?? ""}
                    onChange={(next) =>
                      setValue("previousAgreementStatus", next, {
                        shouldDirty: true,
                        shouldTouch: true,
                        shouldValidate: form.formState.submitCount > 0,
                      })
                    }
                    options={PREVIOUS_AGREEMENT_STATUSES.map((option) => ({
                      value: option,
                      label: option,
                    }))}
                    placeholder="Select..."
                    hasError={!!errors.previousAgreementStatus}
                    className="bg-white"
                  />
                  <FieldError id="previousAgreementStatus" error={errors.previousAgreementStatus?.message} />
                </div>

                <div>
                  <label htmlFor="previousAgreementSummary" className={subLabelClass}>
                    Approximate date and brief summary (optional)
                  </label>
                  <textarea
                    id="previousAgreementSummary"
                    rows={3}
                    maxLength={1500}
                    placeholder="Provide any details you know..."
                    className={textareaClass(!!errors.previousAgreementSummary)}
                    {...register("previousAgreementSummary")}
                  />
                  <FieldError id="previousAgreementSummary" error={errors.previousAgreementSummary?.message} />
                </div>
              </div>
            )}
          </Question>

          {/* ------------------------ International links ----------------------- */}
          <Question
            number={4}
            htmlFor="hasInternationalConnections_Yes"
            question={INTERNATIONAL_QUESTION}
            info={INTERNATIONAL_TOOLTIP}
            error={errors.hasInternationalConnections?.message}
          >
            <YesNoChoice
              name="hasInternationalConnections"
              value={values.hasInternationalConnections ?? ""}
              registration={internationalRegistration}
            />
            {values.hasInternationalConnections === "Yes" && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <label htmlFor="internationalSummary" className={subLabelClass}>
                  {INTERNATIONAL_DETAIL_LABEL} <span className="ml-0.5 text-red-500 font-bold">*</span>
                </label>
                <textarea
                  id="internationalSummary"
                  rows={3}
                  maxLength={1500}
                  placeholder="Provide any details you know..."
                  className={textareaClass(!!errors.internationalSummary)}
                  {...register("internationalSummary")}
                />
                <FieldError id="internationalSummary" error={errors.internationalSummary?.message} />
              </div>
            )}
          </Question>

          {/* --------------------- Declarations of understanding --------------- */}
          <SectionTitle icon={<ShieldCheck className="h-5 w-5" />}>
            Declarations of Understanding
          </SectionTitle>

          {DECLARATIONS.map((declaration) => (
            <CheckCard
              key={declaration.id}
              id={declaration.name}
              title={declaration.title}
              description={declaration.description}
              checked={values[declaration.name] === true}
              error={errors[declaration.name]?.message}
              registration={register(declaration.name)}
            />
          ))}

          </fieldset>

          {/* ------------------------------ Footer ----------------------------- */}
          {/* Only when the form saves itself; an embedded form uses its parent's save. */}
          {onSubmit && (
          <footer className="mt-8 flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between border-t border-slate-200/80">
            {exitHref ? (
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== "undefined") window.location.href = exitHref;
                }}
                className="inline-flex h-[42px] w-fit items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-[#5B4DF5] hover:from-indigo-700 hover:to-[#4E3EEA] px-6 text-[13.5px] font-semibold text-white shadow-md shadow-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/30 transition-all focus:outline-none focus:ring-2 focus:ring-[#5B4DF5]/30 cursor-pointer"
              >
                Save &amp; Exit
              </button>
            ) : (
              <span />
            )}

            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
              {summary && (
                <p
                  role="alert"
                  className="flex items-center gap-2 text-[12.5px] font-semibold text-rose-600 sm:mr-1"
                >
                  <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {summary}
                </p>
              )}

              {!summary && status && (
                <p
                  role={status.tone === "error" ? "alert" : "status"}
                  className={`text-[12.5px] font-semibold sm:mr-1 ${status.tone === "error" ? "text-rose-600" : "text-emerald-700"}`}
                >
                  {status.text}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                {stepInfo && (
                  <Link
                    href={stepInfo.prevPath || PREVIOUS_STEP}
                    className="inline-flex h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 text-[13.5px] font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:border-slate-300"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </Link>
                )}

                <button
                  type="submit"
                  disabled={isSaving || iAmWaitingForReview}
                  title={
                    iAmWaitingForReview
                      ? "Your partner is reviewing or editing. Editing is locked."
                      : undefined
                  }
                  className="inline-flex h-[42px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-[#5B4DF5] hover:from-indigo-700 hover:to-[#4E3EEA] px-7 text-[13.5px] font-semibold text-white shadow-md shadow-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/30 transition-all focus:outline-none focus:ring-2 focus:ring-[#5B4DF5]/30 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                >
                  {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isSaving ? "Saving..." : (submitLabel ?? "Save & Continue →")}
                </button>
              </div>
            </div>
          </footer>
          )}
        </form>

        {livePayload && (
          <pre className="mt-8 overflow-auto rounded-xl bg-slate-900 p-4 text-xs text-emerald-300">
            {JSON.stringify(livePayload, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}