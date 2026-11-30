"use client";

/**
 * app/(root)/(routes)/dashboard/joint-liabilities-debts/page.tsx
 *
 * Step 3 of 4 of the joint information - Shared Liabilities & Outstanding Debts
 * Stack: Next.js (App Router) + react-hook-form + zod + lucide-react + Tailwind
 *
 * DATA FLOW
 *   1. LOAD     the joint section already in the store
 *               (state.cases.jointInformation.jointLiabilitiesAndDebts)
 *                               -> fromApi() -> reset(form values)
 *   2. EDIT     react-hook-form holds the answers; the list is a useFieldArray
 *   3. VALIDATE jointLiabilitiesSchema (below) through zodResolver, on submit only
 *   4. EXTRACT  toPayload(): the flat object the API expects
 *   5. SAVE     POST /cases/{caseId}/questionnaire/joint-liabilities-and-debts
 *   6. NAVIGATE the saved toast's countdown moves on to the matrimonial agreement
 *
 * The joint forms are shared between both partners, so only one of them can
 * edit at a time: `canEdit` turns the whole form read-only for the other.
 * Everything this page needs is in this file.
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import {
  useFieldArray,
  useForm,
  useWatch,
  type FieldPath,
  type UseFormRegisterReturn,
  type UseFormReturn,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  ChevronDown,
  CreditCard,
  Loader2,
  Trash2,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import Axios from "@/lib/ApiConfig";
import { showSavedToast } from "@/lib/save-toast";
import { AppDispatch, RootState } from "@/store/store";
import { getCasesDetails } from "@/store/asyncThunk/casesThunk";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import { JointStatusBanner } from "@/components/joint/JointStatusBanner";
import { Tooltip } from "@/components/questionnaire/QuestionnaireUI";

/* -------------------------------------------------------------------------- */
/*  Config                                                                     */
/* -------------------------------------------------------------------------- */

const DASHBOARD = "/dashboard";
const PREVIOUS_STEP = "/dashboard/joint-income-revenue";
const NEXT_STEP = "/dashboard/matrimonial-agreement";
const STEP_LABEL = "Step 3 of 4";

/** Set to true while developing to see the extracted payload under the form. */
const SHOW_PAYLOAD_PREVIEW = false;

type Option = { value: string; label: string };

const LIABILITY_TYPES: Option[] = [
  { value: "Mortgage", label: "Mortgage" },
  { value: "Credit Card", label: "Credit Card" },
  { value: "Personal Loan", label: "Personal Loan" },
  { value: "Car Finance", label: "Car Finance" },
  { value: "Business Loan", label: "Business Loan" },
  { value: "Student Loan", label: "Student Loan" },
  { value: "Overdraft", label: "Bank Overdraft" },
  { value: "Tax Liability", label: "Tax Liability" },
  { value: "Other", label: "Other" },
];

/** A joint liability is always shared somehow, so "keep separate" is not offered. */
const SHARED_TREATMENTS: Option[] = [
  { value: "ShareEqually", label: "Share Equally (50/50)" },
  { value: "Contribution", label: "Split by Contribution" },
  { value: "Percentage", label: "Share by Percentage" },
  { value: "Custom", label: "Custom Arrangement" },
];

const TIPS = {
  sharedDebts:
    "Declare any liabilities that you and your partner hold jointly, including mortgages, loans, credit cards, finance agreements, and other shared financial obligations.",
  balance:
    "Please provide the approximate amount currently outstanding. An estimate is acceptable if the balance changes regularly.",
  treatment:
    "This records your current intentions regarding responsibility for this liability. Your independent solicitors will review the proposed arrangements.",
  contribution:
    "Explain how ownership or entitlement should be determined, for example, based on deposits paid, income contributions, or other financial inputs.",
  percentage:
    "Please specify the percentage allocation you would like applied to this asset (e.g., 70% / 30%).",
  custom:
    "Describe any arrangement that cannot be reflected through equal sharing, contribution-based sharing, or percentage allocations.",
};

/* -------------------------------------------------------------------------- */
/*  Validation schema                                                          */
/* -------------------------------------------------------------------------- */

const requiredText = (label: string, max: number) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);

const optionalText = (max: number) => z.string().trim().max(max, "This answer is too long");

const requiredChoice = (label: string) =>
  z.string().trim().min(1, `Select ${label.toLowerCase()}`);

const amount = (raw: string) => Number(raw.replace(/[,£$\s]/g, ""));

const requiredAmount = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .refine((v) => Number.isFinite(amount(v)), `${label} must be a number`)
    .refine((v) => amount(v) >= 0, `${label} cannot be negative`);

/** Every liability records how it should be treated. */
const treatmentShape = {
  treatment: requiredChoice("How this should be treated"),
  contributionText: optionalText(1000),
  percentageValue: optionalText(10),
  customText: optionalText(1000),
};

/** Choosing a treatment that asks a follow-up means the follow-up is required. */
function checkTreatment(
  row: {
    treatment?: string;
    contributionText?: string;
    percentageValue?: string;
    customText?: string;
  },
  ctx: z.RefinementCtx,
) {
  if (row.treatment === "Contribution" && !row.contributionText?.trim()) {
    ctx.addIssue({
      code: "custom",
      path: ["contributionText"],
      message: "Describe how contributions should be split",
    });
  }

  if (row.treatment === "Percentage") {
    const raw = row.percentageValue?.trim() ?? "";
    const share = Number(raw);
    if (!raw) {
      ctx.addIssue({
        code: "custom",
        path: ["percentageValue"],
        message: "Enter the percentage share",
      });
    } else if (!Number.isFinite(share) || share <= 0 || share > 100) {
      ctx.addIssue({
        code: "custom",
        path: ["percentageValue"],
        message: "Enter a percentage between 1 and 100",
      });
    }
  }

  if (row.treatment === "Custom" && !row.customText?.trim()) {
    ctx.addIssue({
      code: "custom",
      path: ["customText"],
      message: "Describe the arrangement you have in mind",
    });
  }
}

const yesNo = z.enum(["Yes", "No"], { message: "Choose Yes or No" });

const sharedDebtRow = z
  .object({
    id: z.string().optional(),
    lenderName: requiredText("The lender's name", 160),
    liabilityType: requiredChoice("the type of liability"),
    outstandingBalance: requiredAmount("The outstanding balance"),
    ...treatmentShape,
  })
  .superRefine(checkTreatment);

export const jointLiabilitiesSchema = z
  .object({
    hasSharedDebts: yesNo,
    sharedDebts: z.array(sharedDebtRow),
  })
  .superRefine((values, ctx) => {
    // Answering "yes" and then adding nothing leaves the question unanswered.
    if (values.hasSharedDebts === "Yes" && values.sharedDebts.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["sharedDebts"],
        message: "Add at least one shared debt",
      });
    }
  });

type JointLiabilitiesForm = z.infer<typeof jointLiabilitiesSchema>;

/* -------------------------------------------------------------------------- */
/*  Blank rows                                                                 */
/* -------------------------------------------------------------------------- */

/** A row id in the shape the rest of the questionnaire uses. */
const makeId = (prefix: string) =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

const blankTreatment = {
  treatment: "",
  contributionText: "",
  percentageValue: "",
  customText: "",
};

const blankSharedDebt = () => ({
  id: makeId("sdebt"),
  lenderName: "",
  liabilityType: "",
  outstandingBalance: "",
  ...blankTreatment,
});

const EMPTY_FORM: JointLiabilitiesForm = {
  hasSharedDebts: "No",
  sharedDebts: [],
};

/* -------------------------------------------------------------------------- */
/*  Data extraction: API section  <->  form values                             */
/* -------------------------------------------------------------------------- */

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
const choice = (value: unknown): "Yes" | "No" => (value === "Yes" ? "Yes" : "No");
const rows = (value: unknown) =>
  (Array.isArray(value) ? value : []) as Record<string, unknown>[];

/** `jointInformation.jointLiabilitiesAndDebts` -> the form values. */
function fromApi(saved: Record<string, unknown> | undefined): JointLiabilitiesForm {
  if (!saved) return EMPTY_FORM;

  return {
    hasSharedDebts: choice(saved.hasSharedDebts),
    sharedDebts: rows(saved.sharedDebts).map((row) => ({
      id: text(row.id) || makeId("sdebt"),
      lenderName: text(row.lenderName),
      liabilityType: text(row.liabilityType),
      outstandingBalance: text(row.outstandingBalance),
      treatment: text(row.treatment),
      contributionText: text(row.contributionText),
      percentageValue: text(row.percentageValue),
      customText: text(row.customText),
    })),
  };
}

/** The form values -> the body posted to the questionnaire endpoint. */
function toPayload(values: JointLiabilitiesForm) {
  return {
    hasSharedDebts: values.hasSharedDebts,
    sharedDebts: values.sharedDebts,
  };
}

/* -------------------------------------------------------------------------- */
/*  Reading the form                                                           */
/* -------------------------------------------------------------------------- */

type Form = UseFormReturn<JointLiabilitiesForm>;
type Path = FieldPath<JointLiabilitiesForm>;

/** The message on one field, found by its dotted path. */
function errorAt(errors: unknown, path: string): string | undefined {
  let node: unknown = errors;
  for (const part of path.split(".")) {
    if (!node || typeof node !== "object") return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  const leaf = node as { message?: string } | undefined;
  return typeof leaf?.message === "string" ? leaf.message : undefined;
}

/** The message the list itself carries, e.g. "add at least one shared debt". */
function listError(errors: unknown): string | undefined {
  const node = (errors as Record<string, unknown> | undefined)?.sharedDebts as
    | { message?: string; root?: { message?: string } }
    | undefined;
  return node?.root?.message ?? (typeof node?.message === "string" ? node.message : undefined);
}

/** Whether anything in this row was refused, so the row can be outlined. */
function rowHasError(errors: unknown, index: number): boolean {
  const list = (errors as Record<string, unknown> | undefined)?.sharedDebts;
  return Boolean(Array.isArray(list) ? list[index] : undefined);
}

/* -------------------------------------------------------------------------- */
/*  Small UI building blocks                                                   */
/* -------------------------------------------------------------------------- */

/** Every control looks the same, and turns rose when its answer was refused. */
const inputClass = (hasError: boolean, extra = "") =>
  [
    "w-full rounded-xl border px-4 py-3 text-[13.5px] font-medium text-slate-900 transition-all duration-200",
    "placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:ring-4 outline-none",
    "disabled:cursor-not-allowed disabled:opacity-70 min-h-[46px] h-[46px]",
    hasError
      ? "border-rose-300 bg-rose-50/40 focus:border-rose-400 focus:ring-rose-500/10"
      : "border-slate-200 bg-[#FBFBFE] focus:border-[#6366F1] focus:ring-[#6366F1]/10",
    extra,
  ].join(" ");

const textareaClass =
  "w-full rounded-xl border border-slate-200 bg-[#FBFBFE] px-4 py-3 text-[13.5px] font-medium text-slate-900 transition-all duration-200 placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:border-[#6366F1] focus:ring-4 focus:ring-[#6366F1]/10 outline-none disabled:cursor-not-allowed disabled:opacity-70 min-h-[90px] resize-y";

/** The first card badge colour. */
const SECTION_BADGE =
  "from-emerald-400 via-emerald-500 to-teal-600 shadow-[0_8px_20px_rgba(16,185,129,0.30)]";

/** One message, under the answer it is about. */
function FieldError({
  path,
  error,
  className = "",
}: {
  path: string;
  error?: string;
  className?: string;
}) {
  if (!error) return null;
  return (
    <p
      role="alert"
      data-error-path={path}
      className={`mt-1.5 text-[11.5px] font-medium leading-snug text-rose-600 ${className}`}
    >
      {error}
    </p>
  );
}

/** One section of the form, boxed into its own card. */
function Section({
  icon,
  title,
  info,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  info: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_24px_rgba(99,102,241,0.06)] hover:border-slate-300/90 transition-all duration-300">
      <div className="mb-5 flex items-center gap-3.5">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${SECTION_BADGE} text-white shadow-md ring-1 ring-white/20 ring-inset [&>svg]:h-5.5 [&>svg]:w-5.5 [&>svg]:stroke-[2.2] [&>svg]:text-white [&>svg]:drop-shadow-xs`}
        >
          {icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-[17px] font-bold text-slate-900 tracking-tight">
              {title}
            </h2>
            <Tooltip text={info} />
          </div>
        </div>
      </div>
      <div className="[&>*:last-child]:mb-0">{children}</div>
    </section>
  );
}

/** The question above a group of answers. */
function QuestionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-3 block text-[14px] sm:text-[14.5px] font-bold tracking-tight text-slate-900 leading-relaxed">
      {children}
    </div>
  );
}

/**
 * One choice, as a card. The radio itself is kept visually hidden inside the
 * label, so the whole card is clickable and the control can still take focus.
 */
function RadioCard({
  id,
  label,
  checked,
  registration,
}: {
  id: string;
  label: string;
  checked: boolean;
  registration: UseFormRegisterReturn;
}) {
  return (
    <label
      htmlFor={id}
      className={`group relative flex items-center gap-3.5 rounded-xl border p-4 text-left transition-all duration-200 cursor-pointer ${
        checked
          ? "border-[#6366F1] bg-[#6366F1]/5 ring-2 ring-[#6366F1]/20 shadow-xs"
          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
      }`}
    >
      <input type="radio" id={id} value={label} className="sr-only" {...registration} />
      <span
        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200 ${
          checked
            ? "border-[#6366F1] bg-[#6366F1]"
            : "border-slate-300 bg-white group-hover:border-slate-400"
        }`}
      >
        {checked && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
      </span>
      <span
        className={`text-[13.5px] transition-colors ${
          checked
            ? "font-bold text-[#4338CA]"
            : "font-semibold text-slate-900 group-hover:text-black"
        }`}
      >
        {label}
      </span>
    </label>
  );
}

/** The box a list of rows sits in, with the button that adds another. */
function MatrixBox({
  title,
  path,
  error,
  addLabel,
  onAdd,
  children,
}: {
  title: string;
  path: string;
  error?: string;
  addLabel: string;
  onAdd: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`mt-5 mb-5 rounded-2xl border p-5 sm:p-6 ${
        error ? "border-rose-300 bg-rose-50/40" : "border-slate-200/80 bg-slate-50/70"
      }`}
    >
      <div className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-500">
        {title}
      </div>
      <div className="space-y-4">{children}</div>
      <FieldError path={path} error={error} className="mt-3" />
      <button
        type="button"
        onClick={onAdd}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-indigo-300 bg-white px-5 py-3 text-[13.5px] font-semibold text-[#4F46E5] transition-all hover:border-indigo-500 hover:bg-indigo-50/60 shadow-2xs cursor-pointer"
      >
        + {addLabel}
      </button>
    </div>
  );
}

/** One row of the list, with the button that removes it. */
function RowItem({
  hasError,
  onDelete,
  children,
}: {
  hasError: boolean;
  onDelete: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`relative rounded-xl border bg-white p-5 shadow-xs transition-all ${
        hasError ? "border-rose-300 ring-1 ring-rose-200" : "border-slate-200/90"
      }`}
    >
      <div className="mb-3.5 flex items-center justify-end">
        <button
          type="button"
          onClick={onDelete}
          aria-label="Remove item"
          title="Remove item"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-500 cursor-pointer"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      {children}
    </div>
  );
}

/**
 * How one shared liability should be treated. Three of the four answers ask a
 * follow-up question, which appears once that answer is chosen.
 */
function TreatmentSelect({
  form,
  rowPath,
  treatment,
}: {
  form: Form;
  rowPath: string;
  treatment: string;
}) {
  const errors = form.formState.errors;
  const path = (field: string) => `${rowPath}.${field}` as Path;
  const error = (field: string) => errorAt(errors, path(field));

  return (
    <div className="mt-3.5">
      <div className="relative">
        <select
          id={`treatment_${rowPath.replace(/\./g, "_")}`}
          required
          title={TIPS.treatment}
          className={[
            "w-full appearance-none rounded-xl border bg-white px-4 py-3 text-[13.5px] font-medium text-slate-900 shadow-2xs transition-all",
            "hover:border-slate-300 focus:ring-4 outline-none cursor-pointer pr-16",
            "disabled:cursor-not-allowed disabled:opacity-70",
            error("treatment")
              ? "border-rose-300 bg-rose-50/40 focus:border-rose-400 focus:ring-rose-500/10"
              : "border-slate-200 focus:border-[#6366F1] focus:ring-[#6366F1]/10",
          ].join(" ")}
          {...form.register(path("treatment"))}
        >
          <option value="">How should this liability be treated?</option>
          {SHARED_TREATMENTS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <div className="pointer-events-none absolute right-9 top-1/2 -translate-y-1/2 text-slate-400">
          <ChevronDown className="h-4.5 w-4.5" />
        </div>
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
          <Tooltip text={TIPS.treatment} />
        </div>
      </div>
      <FieldError path={path("treatment")} error={error("treatment")} />

      {treatment === "Contribution" && (
        <div className="mt-3.5 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-4 shadow-xs">
          <label className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-slate-800">
            <span>Define contribution (e.g., salary, initial deposit):</span>
            <Tooltip text={TIPS.contribution} />
          </label>
          <input
            type="text"
            placeholder="Explain your contribution logic"
            className={inputClass(!!error("contributionText"))}
            {...form.register(path("contributionText"))}
          />
          <FieldError path={path("contributionText")} error={error("contributionText")} />
        </div>
      )}

      {treatment === "Percentage" && (
        <div className="mt-3.5 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-4 shadow-xs">
          <label className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-slate-800">
            <span>Specify percentage (e.g., 60/40):</span>
            <Tooltip text={TIPS.percentage} />
          </label>
          <input
            type="number"
            min={0}
            max={100}
            placeholder="Percentage (%)"
            className={inputClass(!!error("percentageValue"))}
            {...form.register(path("percentageValue"))}
          />
          <FieldError path={path("percentageValue")} error={error("percentageValue")} />
        </div>
      )}

      {treatment === "Custom" && (
        <div className="mt-3.5 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-4 shadow-xs">
          <label className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-slate-800">
            <span>Custom arrangement details:</span>
            <Tooltip text={TIPS.custom} />
          </label>
          <textarea
            placeholder="Create your own arrangement..."
            className={textareaClass}
            {...form.register(path("customText"))}
          />
          <FieldError path={path("customText")} error={error("customText")} />
        </div>
      )}
    </div>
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

/** Every answer that has a message, as the dotted paths of the payload. */
function errorPaths(errors: unknown, prefix = ""): string[] {
  const paths: string[] = [];
  for (const [key, value] of Object.entries((errors ?? {}) as Record<string, unknown>)) {
    if (!value || typeof value !== "object") continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if ("message" in value && (value as { message?: string }).message) {
      paths.push(path);
      continue;
    }
    paths.push(...errorPaths(value, path));
  }
  return paths;
}

/** The line beside the button: how many answers are still outstanding. */
function errorSummary(errors: unknown) {
  const count = errorPaths(errors).length;
  if (count === 0) return null;
  return count === 1
    ? "One field still needs your attention before you can continue."
    : `${count} fields still need your attention before you can continue.`;
}

/**
 * Brings the first answer that failed into view and puts the cursor in it. A
 * generated row field has no id of its own, so its message is found instead.
 */
function focusFirstError(errors: unknown) {
  const path = errorPaths(errors)[0];
  if (!path) return;
  const escaped = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(path) : path;
  const target =
    document.querySelector<HTMLElement>(`[name="${escaped}"]`) ??
    document.getElementById(path) ??
    document.querySelector<HTMLElement>(`[data-error-path="${escaped}"]`);
  if (!target) return;
  target.scrollIntoView({ behavior: "smooth", block: "center" });
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement
  ) {
    target.focus({ preventScroll: true });
  }
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function JointLiabilitiesPage({
  onContinue,
}: { onContinue?: () => void } = {}) {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const caseId = useSelector((state: RootState) => state.auth.caseId);
  const currentCase = useSelector((state: RootState) => state.cases);

  // The joint forms are shared, so only one partner may edit at a time.
  const { canEdit } = useJointSectionStatus();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const form = useForm<JointLiabilitiesForm>({
    resolver: zodResolver(jointLiabilitiesSchema),
    defaultValues: EMPTY_FORM,
    mode: "onSubmit",
    reValidateMode: "onChange",
    shouldFocusError: false,
  });

  const { control, register, handleSubmit, reset, getValues, setValue, formState } = form;
  const { errors } = formState;

  const sharedDebts = useFieldArray({ control, name: "sharedDebts" });

  /* 1. LOAD -- the joint section is already in the store ------------------- */
  const savedSection = (
    currentCase?.jointInformation as Record<string, unknown> | undefined
  )?.jointLiabilitiesAndDebts as Record<string, unknown> | undefined;

  useEffect(() => {
    if (savedSection) reset(fromApi(savedSection));
    // `reset` is stable, so this runs whenever the stored section changes.
  }, [savedSection, reset]);

  // A form always opens at its first question, not wherever the last page was.
  useEffect(() => {
    const mainEl = document.querySelector("main");
    if (mainEl) mainEl.scrollTop = 0;
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, []);

  /* 3. VALIDATE -> 4. EXTRACT -> 5. SAVE -> 6. NAVIGATE -------------------- */
  const onSubmit = handleSubmit(
    async (values) => {
      setIsSubmitting(true);
      setActionError(null);
      try {
        await Axios.post(
          `/cases/${caseId}/questionnaire/joint-liabilities-and-debts`,
          toPayload(values),
        );
        if (caseId) await dispatch(getCasesDetails(caseId));
        // Submitting stays on until the toast closes and the next form opens,
        // so the same answers cannot be posted twice during the countdown.
        showSavedToast({
          title: "Joint liabilities saved.",
          description: "Moving to Matrimonial Agreement & Review...",
          onClose: () => {
            if (onContinue) onContinue();
            else router.push(NEXT_STEP);
          },
        });
      } catch (error) {
        console.error("Error saving shared liabilities:", error);
        setActionError("Something went wrong saving your changes. Please try again.");
        setIsSubmitting(false);
      }
    },
    (fieldErrors) => focusFirstError(fieldErrors),
  );

  /**
   * Every answer, watched: the yes/no toggle decides whether the list is open,
   * and each treatment choice decides whether a follow-up is asked.
   */
  const values = useWatch({ control, defaultValue: EMPTY_FORM }) as JointLiabilitiesForm;

  /** Answering "yes" opens the list with one row ready to fill, "no" closes it. */
  const toggleList = register("hasSharedDebts", {
    onChange: (event) => {
      if (event.target.value === "Yes") {
        if (getValues("sharedDebts").length === 0) {
          setValue("sharedDebts", [blankSharedDebt()]);
        }
      } else {
        setValue("sharedDebts", []);
      }
    },
  });

  const summary = errorSummary(errors);
  const livePayload = SHOW_PAYLOAD_PREVIEW ? toPayload(getValues()) : null;

  if (!currentCase || currentCase.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <p className="text-sm font-medium text-slate-500">Loading your information...</p>
      </div>
    );
  }

  /** The one card of this form, shown whether or not it can be edited. */
  const formBody = (
    <Section
      icon={<CreditCard className="h-5 w-5" />}
      title="Shared Financial Obligations"
      info={TIPS.sharedDebts}
    >
      <QuestionLabel>
        Do you and your partner jointly hold any liabilities, including mortgages, loans, credit
        cards, finance agreements or other financial obligations?
      </QuestionLabel>

      <div className="mb-4 grid grid-cols-2 gap-4">
        {(["Yes", "No"] as const).map((option) => (
          <RadioCard
            key={option}
            id={`has_shared_debts_${option}`}
            label={option}
            checked={values.hasSharedDebts === option}
            registration={toggleList}
          />
        ))}
      </div>
      <FieldError
        path="hasSharedDebts"
        error={errors.hasSharedDebts?.message}
        className="mt-2"
      />

      {values.hasSharedDebts === "Yes" && (
        <MatrixBox
          title="Shared Liabilities Register"
          path="sharedDebts"
          error={listError(errors)}
          addLabel="Add Shared Liability"
          onAdd={() => sharedDebts.append(blankSharedDebt())}
        >
          {sharedDebts.fields.map((row, index) => {
            const current = values.sharedDebts?.[index];
            const rowPath = `sharedDebts.${index}`;
            return (
              <RowItem
                key={row.id}
                hasError={rowHasError(errors, index)}
                onDelete={() => sharedDebts.remove(index)}
              >
                <div className="mb-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-[1.5fr_1fr_1fr] items-start">
                  <div>
                    <input
                      type="text"
                      required
                      placeholder="Lender / Creditor Name"
                      className={inputClass(!!errorAt(errors, `${rowPath}.lenderName`))}
                      {...register(`${rowPath}.lenderName` as Path)}
                    />
                    <FieldError
                      path={`${rowPath}.lenderName`}
                      error={errorAt(errors, `${rowPath}.lenderName`)}
                    />
                  </div>

                  <div>
                    <select
                      required
                      className={inputClass(!!errorAt(errors, `${rowPath}.liabilityType`))}
                      {...register(`${rowPath}.liabilityType` as Path)}
                    >
                      <option value="">Type of Liability</option>
                      {LIABILITY_TYPES.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <FieldError
                      path={`${rowPath}.liabilityType`}
                      error={errorAt(errors, `${rowPath}.liabilityType`)}
                    />
                  </div>

                  <div>
                    <div className="relative">
                      <input
                        type="number"
                        min={1}
                        required
                        placeholder="Outstanding Balance (£)"
                        title={TIPS.balance}
                        className={inputClass(
                          !!errorAt(errors, `${rowPath}.outstandingBalance`),
                          "pr-9 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none",
                        )}
                        {...register(`${rowPath}.outstandingBalance` as Path)}
                      />
                      <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                        <Tooltip text={TIPS.balance} />
                      </div>
                    </div>
                    <FieldError
                      path={`${rowPath}.outstandingBalance`}
                      error={errorAt(errors, `${rowPath}.outstandingBalance`)}
                    />
                  </div>
                </div>

                <TreatmentSelect
                  form={form}
                  rowPath={rowPath}
                  treatment={current?.treatment ?? ""}
                />
              </RowItem>
            );
          })}
        </MatrixBox>
      )}
    </Section>
  );

  return (
    <div className="min-h-full bg-[#F8FAFC] px-4 py-8 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-5xl">
        {/* ------------------------------ Header ------------------------------ */}
        <header className="mb-7 flex items-start justify-between gap-6">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-50 to-purple-50 px-3 py-1 text-[11.5px] font-semibold text-indigo-700 border border-indigo-100/90 shadow-2xs">
                {STEP_LABEL}
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F89AA8] via-[#E28691] to-[#C0374F] text-white shadow-md shadow-slate-900/10 ring-1 ring-white/30 ring-inset [&>svg]:h-5.5 [&>svg]:w-5.5 [&>svg]:stroke-[2.2] [&>svg]:text-white [&>svg]:drop-shadow-xs">
                <Wallet className="h-5 w-5" />
              </div>
              <h1 className="text-2xl sm:text-[27px] font-bold tracking-tight text-slate-900">
                Shared Liabilities &amp; Outstanding Debts
              </h1>
            </div>

            <p className="mt-2 pl-[58px] max-w-2xl text-[13.5px] leading-relaxed text-[#64748B]">
              Please declare any liabilities, loans or financial obligations that you and your
              partner hold jointly and specify how they should be treated under your prenuptial
              agreement.
            </p>
          </div>

          <HeaderIllustration />
        </header>

        <JointStatusBanner isReviewPage />
        {actionError && (
          <p className="mb-4 text-sm font-medium text-red-500">{actionError}</p>
        )}

        {canEdit ? (
          <form onSubmit={onSubmit} noValidate>
            {formBody}

            {/* ---------------------------- Footer --------------------------- */}
            <footer className="mt-8 flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between border-t border-slate-200/80">
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== "undefined") window.location.href = DASHBOARD;
                }}
                className="text-[13.5px] font-semibold text-[#5B4DF5] transition hover:text-[#4338CA] text-left cursor-pointer"
              >
                Save and exit
              </button>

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

                <div className="flex items-center gap-3">
                  <Link
                    href={PREVIOUS_STEP}
                    className="inline-flex h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 text-[13.5px] font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:border-slate-300"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </Link>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex h-[42px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-[#5B4DF5] hover:from-indigo-700 hover:to-[#4E3EEA] px-7 text-[13.5px] font-semibold text-white shadow-md shadow-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/30 transition-all focus:outline-none focus:ring-2 focus:ring-[#5B4DF5]/30 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                  >
                    {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    {isSubmitting ? "Saving..." : "Save & continue →"}
                  </button>
                </div>
              </div>
            </footer>
          </form>
        ) : (
          <div>
            <fieldset disabled className="m-0 min-w-0 border-0 p-0 space-y-6">
              {formBody}
            </fieldset>

            <div className="mt-8 flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between border-t border-slate-200/80">
              <Link
                href={DASHBOARD}
                className="text-[13.5px] font-semibold text-[#5B4DF5] transition hover:text-[#4338CA] text-left cursor-pointer"
              >
                Save and exit
              </Link>

              <div className="flex items-center gap-3">
                <Link
                  href={PREVIOUS_STEP}
                  className="inline-flex h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 text-[13.5px] font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:border-slate-300"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </Link>
                <button
                  type="button"
                  onClick={() => router.push(NEXT_STEP)}
                  className="inline-flex h-[42px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-[#5B4DF5] hover:from-indigo-700 hover:to-[#4E3EEA] px-7 text-[13.5px] font-semibold text-white shadow-md shadow-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/30 transition-all focus:outline-none focus:ring-2 focus:ring-[#5B4DF5]/30 cursor-pointer"
                >
                  Save &amp; continue →
                </button>
              </div>
            </div>
          </div>
        )}

        {livePayload && (
          <pre className="mt-8 overflow-auto rounded-xl bg-slate-900 p-4 text-xs text-emerald-300">
            {JSON.stringify(livePayload, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}
