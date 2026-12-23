"use client";

/**
 * components/questionnaire/forms/IncomeRevenueForm.tsx
 *
 * Shared by the couple's questionnaire, the partner's read-only view, the staff
 * "Update case" pages and the case detail Forms tab. Where the answers come
 * from and what a submit does are props: see ./sectionForm.ts
 *
 * Step 5 of 6 - Your Income & Revenue
 * Stack: Next.js (App Router) + react-hook-form + zod + lucide-react + Tailwind
 *
 * DATA FLOW
 *   1. LOAD     useQuestionnaire -> GET /cases/{caseId}/section/{section}
 *                               -> fromApi() -> reset(form values)
 *   2. EDIT     react-hook-form holds the answers; each income list is a useFieldArray
 *   3. VALIDATE incomeSchema (below) through zodResolver, on "Continue" only
 *   4. EXTRACT  toPayload(): the flat object the API expects
 *   5. SAVE     useQuestionnaire.save() -> POST /cases/{caseId}/questionnaire/income-and-revenue
 *   6. NAVIGATE save() raises the saved toast, whose countdown moves to the next step
 *
 * Three cards: the salary and how it should be treated, bonuses, and any other
 * income. Everything this page needs is in this file.
 */

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  Banknote,
  Briefcase,
  Home,
  Loader2,
  Plus,
  Trash2,
  TrendingUp,
  TriangleAlert,
} from "lucide-react";
import {
  BoxedField,
  DownwardSelect,
  FieldQuestionLabel,
  SectionSubHeading,
  Tooltip,
  WrappedInput,
  boxedTextareaClasses,
} from "@/components/questionnaire/QuestionnaireUI";
import {
  pageInnerClass,
  pageShellClass,
  useSectionFormSync,
  type SectionFormProps,
} from "./sectionForm";

/* -------------------------------------------------------------------------- */
/*  Config                                                                     */
/* -------------------------------------------------------------------------- */


/** Set to true while developing to see the extracted payload under the form. */
const SHOW_PAYLOAD_PREVIEW = false;

type Option = { value: string; label: string };

/** Employment income cannot be split by contribution. */
const SALARY_TREATMENTS: Option[] = [
  { value: "KeepSeparate", label: "Keep it Separate" },
  { value: "ShareEqually", label: "Share Equally (50/50)" },
  { value: "Percentage", label: "Share by Percentage" },
  { value: "Custom", label: "Custom Arrangement" },
];

const ALL_TREATMENTS: Option[] = [
  { value: "KeepSeparate", label: "Keep it Separate" },
  { value: "ShareEqually", label: "Share Equally (50/50)" },
  { value: "Contribution", label: "Split by Contribution" },
  { value: "Percentage", label: "Share by Percentage" },
  { value: "Custom", label: "Custom Arrangement" },
];

const TIPS = {
  employment:
    "Include your annual salary or wages before tax. Do not include bonuses, commissions, dividends, rental income, or other income sources.",
  grossIncome:
    "Please provide your current annual income before tax and deductions. If your income varies, you can provide an estimated annual amount.",
  bonuses:
    "Include regular bonuses, commissions, overtime payments, RSUs, share options, carried interest, and profit-sharing arrangements.",
  alternative:
    "Include any recurring income not received through employment, including rental income, dividends, royalties, maintenance payments, pension income, or trust distributions.",
  sourceName:
    "Examples include Rental Income, Dividend Payments, Pension Income, Child Maintenance, Royalty Payments, or Trust Distributions.",
  annualAmount:
    "Please provide your best estimate of the annual amount received from this income source.",
  treatment:
    "Tell us how you would like this to be shared or divided under this agreement. Your independent solicitor will review whether your preference is appropriate and legally workable.",
  contribution:
    "Explain how entitlement should be determined, for example, based on financial contributions or other agreed arrangements.",
  percentage:
    "Specify the percentage allocation you would like applied to this income stream (e.g., 60% / 40%).",
  custom:
    "Describe any bespoke arrangement you would like considered when preparing your agreement.",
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

/** Every income stream records how it should be treated. */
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

const yesNo = z
  .enum(["Yes", "No", ""])
  .refine((value): boolean => value !== "", { message: "Choose Yes or No" });

/** One bonus or other income entry. */
const incomeRow = z
  .object({
    id: z.string().optional(),
    description: requiredText("A description", 300),
    amount: requiredAmount("The amount"),
    ...treatmentShape,
  })
  .superRefine(checkTreatment);

export const incomeSchema = z
  .object({
    grossAnnualIncome: requiredAmount("Your gross annual income"),
    salaryTreatment: z.object(treatmentShape).superRefine(checkTreatment),
    hasPrimaryBonus: yesNo,
    primaryIncomeRows: z.array(incomeRow),
    hasAlternativeIncome: yesNo,
    altIncomeRows: z.array(incomeRow),
  })
  .superRefine((values, ctx) => {
    // Answering "yes" and then adding nothing leaves the question unanswered.
    if (values.hasPrimaryBonus === "Yes" && values.primaryIncomeRows.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["primaryIncomeRows"],
        message: "Add at least one bonus or commission entry",
      });
    }
    if (values.hasAlternativeIncome === "Yes" && values.altIncomeRows.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["altIncomeRows"],
        message: "Add at least one other income entry",
      });
    }
  });

export type IncomeForm = z.infer<typeof incomeSchema>;
type RowsKey = "primaryIncomeRows" | "altIncomeRows";

/* -------------------------------------------------------------------------- */
/*  Blank rows                                                                 */
/* -------------------------------------------------------------------------- */

const makeId = (prefix = "row") => `${prefix}_${Math.random().toString(36).substring(2, 9)}`;

const blankTreatment = {
  treatment: "",
  contributionText: "",
  percentageValue: "",
  customText: "",
};

const blankIncomeRow = () => ({
  id: makeId("row"),
  description: "",
  amount: "",
  ...blankTreatment,
});

const EMPTY_FORM: IncomeForm = {
  grossAnnualIncome: "",
  salaryTreatment: { ...blankTreatment },
  hasPrimaryBonus: "",
  primaryIncomeRows: [],
  hasAlternativeIncome: "",
  altIncomeRows: [],
};

/* -------------------------------------------------------------------------- */
/*  Data extraction: API section  <->  form values                             */
/* -------------------------------------------------------------------------- */

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
const choice = (value: unknown): "Yes" | "No" | "" =>
  value === "Yes" || value === "No" ? value : "";
const rows = (value: unknown) =>
  (Array.isArray(value) ? value : []) as Record<string, unknown>[];

const treatmentFrom = (row: Record<string, unknown> | undefined) => ({
  treatment: text(row?.treatment),
  contributionText: text(row?.contributionText),
  percentageValue: text(row?.percentageValue),
  customText: text(row?.customText),
});

const incomeRowsFrom = (value: unknown, prefix: string) =>
  rows(value).map((row) => ({
    id: text(row.id) || makeId(prefix),
    description: text(row.description),
    amount: text(row.amount),
    ...treatmentFrom(row),
  }));

/** `myInformation.incomeAndRevenue` -> the form values. */
export function fromApi(saved: Record<string, unknown> | undefined): IncomeForm {
  if (!saved) return EMPTY_FORM;

  return {
    grossAnnualIncome: text(saved.grossAnnualIncome),
    salaryTreatment: treatmentFrom(
      saved.salaryTreatment as Record<string, unknown> | undefined,
    ),
    hasPrimaryBonus: choice(saved.hasPrimaryBonus),
    primaryIncomeRows: incomeRowsFrom(saved.primaryIncomeRows, "row"),
    hasAlternativeIncome: choice(saved.hasAlternativeIncome),
    altIncomeRows: incomeRowsFrom(saved.altIncomeRows, "row"),
  };
}

/** The form values -> the body posted to the questionnaire endpoint. */
export function toPayload(values: IncomeForm) {
  return {
    grossAnnualIncome: values.grossAnnualIncome,
    salaryTreatment: values.salaryTreatment,
    hasPrimaryBonus: values.hasPrimaryBonus,
    primaryIncomeRows: values.primaryIncomeRows,
    hasAlternativeIncome: values.hasAlternativeIncome,
    altIncomeRows: values.altIncomeRows,
  };
}

/* -------------------------------------------------------------------------- */
/*  Reading the form                                                           */
/* -------------------------------------------------------------------------- */

type Form = UseFormReturn<IncomeForm>;
type Path = FieldPath<IncomeForm>;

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

/** The message a list itself carries, e.g. "add at least one entry". */
function listError(errors: unknown, key: RowsKey): string | undefined {
  const node = (errors as Record<string, unknown> | undefined)?.[key] as
    | { message?: string; root?: { message?: string } }
    | undefined;
  return node?.root?.message ?? (typeof node?.message === "string" ? node.message : undefined);
}

/** Whether anything in this row was refused, so the row can be outlined. */
function rowHasError(errors: unknown, key: RowsKey, index: number): boolean {
  const list = (errors as Record<string, unknown> | undefined)?.[key];
  return Boolean(Array.isArray(list) ? list[index] : undefined);
}

/* -------------------------------------------------------------------------- */
/*  Small UI building blocks                                                   */
/* -------------------------------------------------------------------------- */

/** The gross income box. */
const incomeInputClass = (hasError: boolean) =>
  [
    "w-full rounded-xl border px-4 py-3 text-[13.5px] font-medium text-slate-900 placeholder:text-slate-400",
    "transition-all duration-200 outline-none hover:border-slate-300 hover:bg-white focus:bg-white focus:ring-4",
    "disabled:cursor-not-allowed disabled:opacity-70",
    hasError
      ? "border-rose-300 bg-rose-50/40 focus:border-rose-400 focus:ring-rose-500/10"
      : "border-slate-200 bg-[#FBFBFE] focus:border-[#6366F1] focus:ring-[#6366F1]/10",
  ].join(" ");

/** The smaller boxes inside a row. */
const rowInputClass = (hasError: boolean) =>
  [
    "w-full rounded-xl border px-4 py-3 text-[13.5px] font-medium text-slate-900 placeholder:text-slate-400",
    "hover:border-slate-300 focus:bg-white focus:ring-4 outline-none transition-all min-h-[46px] h-[46px]",
    hasError
      ? "border-rose-300 bg-rose-50/40 focus:border-rose-400 focus:ring-rose-500/10"
      : "border-slate-200 bg-[#FBFBFE] focus:border-[#6366F1] focus:ring-[#6366F1]/10",
  ].join(" ");

/** The follow-up boxes under a treatment choice. */
const followUpClass = (hasError: boolean, extra = "") =>
  [
    "w-full rounded-xl border px-3.5 py-2.5 text-[13.5px] text-slate-900 placeholder:text-slate-400",
    "focus:ring-4 outline-none transition-all",
    hasError
      ? "border-rose-300 bg-rose-50/40 focus:border-rose-400 focus:ring-rose-500/10"
      : "border-slate-200 bg-white focus:border-[#6366F1] focus:ring-[#6366F1]/10",
    extra,
  ].join(" ");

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

/** One card of the form: an icon badge, a heading with its note, the fields. */
function Section({
  icon,
  iconClass,
  title,
  info,
  headerGap = "mb-5",
  children,
}: {
  icon: React.ReactNode;
  iconClass: string;
  title: React.ReactNode;
  info: string;
  headerGap?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_24px_rgba(99,102,241,0.06)] hover:border-slate-300/90 transition-all duration-300">
      <div className={`${headerGap} flex items-center gap-3.5`}>
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${iconClass} text-white ring-1 ring-white/20 ring-inset [&>svg]:h-5.5 [&>svg]:w-5.5 [&>svg]:stroke-[2.2] [&>svg]:text-white [&>svg]:drop-shadow-xs`}
        >
          {icon}
        </div>
        <div className="flex items-center gap-2">
          <h2 className="text-base sm:text-[17px] font-bold text-slate-900 tracking-tight">
            {title}
          </h2>
          <Tooltip text={info} />
        </div>
      </div>
      {children}
    </section>
  );
}

/**
 * A Yes / No choice, as a pill. The radio itself is kept visually hidden
 * inside the label, so the whole pill is clickable and can still take focus.
 */
function PillChoice({
  id,
  label,
  checked,
  registration,
}: {
  id: string;
  label: "Yes" | "No";
  checked: boolean;
  registration: UseFormRegisterReturn;
}) {
  return (
    <label
      htmlFor={id}
      className={`group relative flex items-center gap-3.5 rounded-xl px-5 py-3.5 text-left transition-all duration-200 outline-none cursor-pointer ${checked
        ? "border-2 border-[#6366F1] bg-[#F5F3FF] shadow-xs ring-2 ring-[#6366F1]/10"
        : "border border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
        }`}
    >
      <input type="radio" id={id} value={label} className="sr-only" {...registration} />
      <span
        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full transition-all duration-200 ${checked
          ? "border-2 border-[#6366F1] bg-[#6366F1] scale-105"
          : "border-2 border-slate-300 bg-white group-hover:border-slate-400"
          }`}
      >
        {checked && <span className="h-1.5 w-1.5 rounded-full bg-white shadow-xs" />}
      </span>
      <span
        className={`text-[13.5px] transition-colors ${checked
          ? "font-bold text-[#4338CA]"
          : "font-semibold text-slate-900 group-hover:text-black"
          }`}
      >
        {label}
      </span>
    </label>
  );
}

/**
 * How one income stream should be treated. Three of the answers ask a
 * follow-up question, which appears underneath once that answer is chosen.
 */
function TreatmentSelect({
  form,
  basePath,
  treatment,
  label,
  options = ALL_TREATMENTS,
  placeholder = "Select an option...",
}: {
  form: Form;
  basePath: string;
  treatment: string;
  label?: string;
  options?: Option[];
  placeholder?: string;
}) {
  const errors = form.formState.errors;
  const path = (field: string) => `${basePath}.${field}` as Path;
  const error = (field: string) => errorAt(errors, path(field));
  const selectId = `treatment_${basePath.replace(/\./g, "_")}`;

  return (
    <div className="w-full">
      {label && (
        <FieldQuestionLabel htmlFor={selectId} required info={TIPS.treatment}>
          {label}
        </FieldQuestionLabel>
      )}
      <DownwardSelect
        id={selectId}
        name={path("treatment")}
        value={treatment}
        onChange={(next) =>
          form.setValue(path("treatment"), next as never, {
            shouldDirty: true,
            shouldTouch: true,
            shouldValidate: form.formState.submitCount > 0,
          })
        }
        options={options}
        placeholder={placeholder}
        hasError={!!error("treatment")}
        title={TIPS.treatment}
        className="bg-white min-h-[42px] h-[42px] py-2 text-[13px]"
      />
      <FieldError path={path("treatment")} error={error("treatment")} />

      {treatment === "Contribution" && (
        <div className="mt-3 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-3.5 shadow-xs">
          <BoxedField
            label="Define contribution (e.g., salary, initial deposit)"
            required
            info={TIPS.contribution}
            hasError={!!error("contributionText")}
            className="bg-white"
          >
            <WrappedInput
              type="text"
              placeholder="Explain your contribution logic"
              {...form.register(path("contributionText"))}
            />
          </BoxedField>
          <FieldError path={path("contributionText")} error={error("contributionText")} />
        </div>
      )}

      {treatment === "Percentage" && (
        <div className="mt-3 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-3.5 shadow-xs">
          <BoxedField
            label="Specify percentage (e.g., 60/40)"
            required
            info={TIPS.percentage}
            hasError={!!error("percentageValue")}
            className="bg-white"
          >
            <WrappedInput
              type="number"
              min={0}
              max={100}
              placeholder="Percentage (%)"
              {...form.register(path("percentageValue"))}
            />
          </BoxedField>
          <FieldError path={path("percentageValue")} error={error("percentageValue")} />
        </div>
      )}

      {treatment === "Custom" && (
        <div className="mt-3 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-3.5 shadow-xs">
          <BoxedField
            label="Custom arrangement details"
            required
            info={TIPS.custom}
            hasError={!!error("customText")}
            className="bg-white"
          >
            <textarea
              rows={2}
              placeholder="Create your own arrangement..."
              className={boxedTextareaClasses}
              {...form.register(path("customText"))}
            />
          </BoxedField>
          <FieldError path={path("customText")} error={error("customText")} />
        </div>
      )}
    </div>
  );
}

/** The decorative 3D £ card and coins beside the page heading. */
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
        <rect x="32" y="68" width="42" height="3" rx="1.5" fill="#F8FAFC" />
        <circle cx="74" cy="24" r="13" fill="url(#pound-grad)" />
        <text
          x="74"
          y="29"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="13"
          fontWeight="bold"
          fontFamily="sans-serif"
        >
          £
        </text>
        <ellipse cx="98" cy="78" rx="15" ry="5.5" fill="#6366F1" />
        <rect x="83" y="74" width="30" height="4" fill="#4F46E5" />
        <ellipse cx="98" cy="74" rx="15" ry="5.5" fill="#818CF8" />
        <rect x="83" y="67" width="30" height="4" fill="#6366F1" />
        <ellipse cx="98" cy="67" rx="15" ry="5.5" fill="#818CF8" />
        <ellipse cx="98" cy="65" rx="15" ry="5.5" fill="#A5B4FC" />
        <rect x="83" y="58" width="30" height="4" fill="#4338CA" />
        <ellipse cx="98" cy="58" rx="15" ry="5.5" fill="#6366F1" />
        <ellipse cx="98" cy="56" rx="15" ry="5.5" fill="#818CF8" />
        <text x="98" y="59" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="bold">
          £
        </text>
        <defs>
          <linearGradient
            id="pound-grad"
            x1="61"
            y1="11"
            x2="87"
            y2="37"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#818CF8" />
            <stop offset="1" stopColor="#4F46E5" />
          </linearGradient>
        </defs>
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

export type IncomeRevenuePayload = ReturnType<typeof toPayload>;

export default function IncomeRevenueForm({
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
}: SectionFormProps<IncomeRevenuePayload>) {
  const router = useRouter();

  const ask = (you: string, they: string) => (readOnly ? they : you);
  const form = useForm<IncomeForm>({
    resolver: zodResolver(incomeSchema),
    defaultValues: fromApi(initialValues),
    mode: "onSubmit",
    reValidateMode: "onChange",
    shouldFocusError: false,
  });

  const { control, register, handleSubmit, getValues, setValue, formState } = form;
  const { errors } = formState;

  const primaryRows = useFieldArray({ control, name: "primaryIncomeRows" });
  const altRows = useFieldArray({ control, name: "altIncomeRows" });

  // Nothing can be saved while the partner is reviewing or editing.
  const iAmWaitingForReview = submitDisabled;

  // LOAD: shows the answers handed in; edits are reported back to the caller.
  useSectionFormSync(form, { initialValues, fromApi, toPayload, onValuesChange, onEdit });

  /* 3. VALIDATE -> 4. EXTRACT -> 5. SAVE ----------------------------------- */
  const onContinue = handleSubmit(
    (values) => onSubmit?.(toPayload(values)),
    (fieldErrors) => focusFirstError(fieldErrors),
  );

  /**
   * "Save and exit" keeps whatever is filled in without checking it, then
   * leaves for the dashboard. This is the only form that saves on the way out.
   */
  const onSaveAndExit = async () => {
    if (!exitHref) return;
    // Read-only during review: leave without writing anything.
    if (submitDisabled) {
      router.push(exitHref);
      return;
    }
    try {
      await onSubmit?.(toPayload(getValues()));
      router.push(exitHref);
    } catch {
      router.push(exitHref);
    }
  };

  /**
   * Every answer, watched: the yes/no pills decide which lists are open, and
   * each treatment choice decides whether a follow-up is asked.
   */
  const values = useWatch({ control, defaultValue: EMPTY_FORM }) as IncomeForm;

  /** Answering "yes" opens the list with one row ready to fill, "no" closes it. */
  const toggleList = (flag: "hasPrimaryBonus" | "hasAlternativeIncome", key: RowsKey) =>
    register(flag, {
      onChange: (event) => {
        if (event.target.value === "Yes") {
          if (getValues(key).length === 0) setValue(key, [blankIncomeRow()]);
        } else {
          setValue(key, []);
        }
      },
    });

  const summary = errorSummary(errors);
  const livePayload = SHOW_PAYLOAD_PREVIEW ? toPayload(getValues()) : null;

  /** One list of income entries, as rows inside a tinted box. */
  const renderRows = (
    key: RowsKey,
    fieldArray: {
      fields: { id: string }[];
      onAdd: () => void;
      onRemove: (index: number) => void;
    },
    boxTitle: string,
    addLabel: string,
    descriptionPlaceholder: string,
    amountPlaceholder: string,
  ) => {
    const message = listError(errors, key);
    const list = values[key] ?? [];

    return (
      <div
        className={`mt-5 rounded-2xl border p-5 sm:p-6 ${message ? "border-rose-300 bg-rose-50/40" : "border-slate-200 bg-slate-50/70"
          }`}
      >
        <div className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-500">
          {boxTitle}
        </div>

        <div className="space-y-4">
          {fieldArray.fields.map((row, index) => {
            const rowPath = `${key}.${index}`;
            const current = list[index];
            return (
              <div
                key={row.id}
                className={`relative rounded-xl border bg-white p-5 shadow-xs ${rowHasError(errors, key, index) ? "border-rose-300" : "border-slate-200/90"
                  }`}
              >
                <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-[12px] font-bold text-[#6366F1]">
                      {index + 1}
                    </span>
                    <span className="text-[13.5px] font-bold text-slate-900">
                      {current?.description?.trim() ||
                        (key === "altIncomeRows"
                          ? "Alternative Income Source"
                          : "Bonus & Incentive")}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => fieldArray.onRemove(index)}
                    aria-label="Remove item"
                    title="Remove item"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <SectionSubHeading first>INCOME DETAILS</SectionSubHeading>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 mb-3.5 items-start">
                  <div>
                    <BoxedField
                      label={key === "altIncomeRows" ? "Source Name" : "Description"}
                      required
                      info={key === "altIncomeRows" ? TIPS.sourceName : undefined}
                      hasError={!!errorAt(errors, `${rowPath}.description`)}
                    >
                      <WrappedInput
                        type="text"
                        placeholder={descriptionPlaceholder}
                        {...register(`${rowPath}.description` as Path)}
                      />
                    </BoxedField>
                    <FieldError
                      path={`${rowPath}.description`}
                      error={errorAt(errors, `${rowPath}.description`)}
                    />
                  </div>

                  <div>
                    <BoxedField
                      label="Estimated Annual Amount"
                      required
                      info={TIPS.annualAmount}
                      hasError={!!errorAt(errors, `${rowPath}.amount`)}
                    >
                      <WrappedInput
                        type="number"
                        placeholder={amountPlaceholder}
                        {...register(`${rowPath}.amount` as Path)}
                      />
                    </BoxedField>
                    <FieldError
                      path={`${rowPath}.amount`}
                      error={errorAt(errors, `${rowPath}.amount`)}
                    />
                  </div>
                </div>

                <SectionSubHeading>AGREEMENT PREFERENCE</SectionSubHeading>
                <TreatmentSelect
                  form={form}
                  basePath={rowPath}
                  treatment={current?.treatment ?? ""}
                  label="How should this income be treated under the agreement?"
                  placeholder="Select an option..."
                />
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => fieldArray.onAdd()}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-indigo-300 bg-white/80 px-4 py-3 text-[13.5px] font-semibold text-[#5B4DF5] transition hover:border-[#6366F1] hover:bg-indigo-50/50"
        >
          <Plus className="h-4 w-4" />
          {addLabel}
        </button>
        <FieldError path={key} error={message} className="mt-3" />
      </div>
    );
  };

  return (
    <div className={pageShellClass(embedded)}>
      <div className={pageInnerClass(embedded)}>
        {/* ------------------------------ Header ------------------------------ */}
        <header className="mb-7 flex items-start justify-between gap-6">
          <div>
            {stepInfo && (
              <div className="mb-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-50 to-purple-50 px-3 py-1 text-[11.5px] font-semibold text-indigo-700 border border-indigo-100/90 shadow-2xs">
                  Step {stepInfo.number} of {stepInfo.total}
                </span>
              </div>
            )}

            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F89AA8] via-[#E28691] to-[#C0374F] text-white shadow-md shadow-slate-900/10 ring-1 ring-white/30 ring-inset">
                <Banknote className="h-5.5 w-5.5 text-white stroke-[2.2] drop-shadow-xs" />
              </div>
              <h1 className="text-2xl sm:text-[27px] font-bold tracking-tight text-slate-900">
                {title ?? <>Your Income &amp; Revenue</>}
              </h1>
            </div>

            <p className="mt-2 sm:pl-[58px] max-w-2xl text-[13.5px] leading-relaxed text-[#64748B]">
              {description ?? (
                <>
                  Please tell us about all income you personally receive, including employment income, bonuses, investment income, rental income and any other sources of income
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
            {/* ------------------------ Employment income ------------------------ */}
            <Section
              icon={<Briefcase className="h-5.5 w-5.5 text-white stroke-[2.2]" />}
              iconClass="from-emerald-400 via-emerald-500 to-teal-600 shadow-md shadow-emerald-500/25"
              title="Employment Income"
              info={TIPS.employment}
            >
              <SectionSubHeading first>EMPLOYMENT DETAILS</SectionSubHeading>
              <div className="mb-4">
                <BoxedField
                  label="What is your current annual gross employment income (before tax)?"
                  htmlFor="grossAnnualIncome"
                  required
                  info={TIPS.grossIncome}
                  hasError={!!errors.grossAnnualIncome}
                >
                  <WrappedInput
                    id="grossAnnualIncome"
                    type="number"
                    min={0}
                    placeholder="£ Amount in GBP"
                    {...register("grossAnnualIncome")}
                  />
                </BoxedField>
                <FieldError path="grossAnnualIncome" error={errors.grossAnnualIncome?.message} />
              </div>

              <SectionSubHeading>AGREEMENT PREFERENCE</SectionSubHeading>
              <div>
                <TreatmentSelect
                  form={form}
                  basePath="salaryTreatment"
                  treatment={values.salaryTreatment?.treatment ?? ""}
                  label={ask("How would you like your employment income to be treated under this agreement?", "How their employment income should be treated under this agreement")}
                  options={SALARY_TREATMENTS}
                  placeholder="Select an option..."
                />
              </div>
            </Section>

            {/* ------------------ Bonuses & employment incentives ---------------- */}
            <Section
              icon={<TrendingUp className="h-5.5 w-5.5 text-white stroke-[2.2]" />}
              iconClass="from-amber-400 via-orange-500 to-amber-600 shadow-md shadow-orange-500/25"
              title={<>Bonuses &amp; Employment Incentives</>}
              info={TIPS.bonuses}
              headerGap="mb-4"
            >
              <p className="mb-4 text-[14px] sm:text-[14.5px] font-bold leading-relaxed text-slate-900">
                {ask("Apart from your base salary, do you regularly receive bonuses, commissions, share options, share awards (RSUs), profit-sharing payments, or other employment incentives?", "Apart from base salary, do they regularly receive bonuses, commissions, share options, share awards (RSUs), profit-sharing payments, or other employment incentives?")}
              </p>

              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                {(["Yes", "No"] as const).map((option) => (
                  <PillChoice
                    key={option}
                    id={`hasPrimaryBonus_${option}`}
                    label={option}
                    checked={values.hasPrimaryBonus === option}
                    registration={toggleList("hasPrimaryBonus", "primaryIncomeRows")}
                  />
                ))}
              </div>
              <FieldError
                path="hasPrimaryBonus"
                error={errors.hasPrimaryBonus?.message}
                className="mt-2"
              />

              {values.hasPrimaryBonus === "Yes" &&
                renderRows(
                  "primaryIncomeRows",
                  { fields: primaryRows.fields, onAdd: () => primaryRows.append(blankIncomeRow()), onRemove: primaryRows.remove },
                  "Bonus & incentive income",
                  "Add Another Bonus or Incentive",
                  "Description (e.g. Annual Bonus)",
                  "Please provide your best estimate of the annual amount received from this income source.",
                )}
            </Section>

            {/* -------------------- Alternative income streams ------------------- */}
            <Section
              icon={<Home className="h-5.5 w-5.5 text-white stroke-[2.2]" />}
              iconClass="from-blue-400 via-blue-500 to-indigo-600 shadow-md shadow-blue-500/25"
              title="Alternative Income Streams"
              info={TIPS.alternative}
              headerGap="mb-4"
            >
              <p className="mb-4 text-[14px] sm:text-[14.5px] font-bold leading-relaxed text-slate-900">
                {ask("Do you personally receive income from sources other than your employment, such as rental property income, dividends, trust distributions, business income, royalties, maintenance payments, pension income, or other investment income?", "Do they personally receive income from sources other than employment, such as rental property income, dividends, trust distributions, business income, royalties, maintenance payments, pension income, or other investment income?")}
              </p>

              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                {(["Yes", "No"] as const).map((option) => (
                  <PillChoice
                    key={option}
                    id={`hasAlternativeIncome_${option}`}
                    label={option}
                    checked={values.hasAlternativeIncome === option}
                    registration={toggleList("hasAlternativeIncome", "altIncomeRows")}
                  />
                ))}
              </div>
              <FieldError
                path="hasAlternativeIncome"
                error={errors.hasAlternativeIncome?.message}
                className="mt-2"
              />

              {values.hasAlternativeIncome === "Yes" &&
                renderRows(
                  "altIncomeRows",
                  { fields: altRows.fields, onAdd: () => altRows.append(blankIncomeRow()), onRemove: altRows.remove },
                  "Alternative income sources",
                  "Add Another Alternative Income Source",
                  "Source name (e.g. Dividend, Rental Yield)",
                  "Annual income (£)",
                )}
            </Section>

          </fieldset>

          {/* ------------------------------ Footer ----------------------------- */}
          {/* Only when the form saves itself; an embedded form uses its parent's save. */}
          {onSubmit && (
            <footer className="mt-8 flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between border-t border-slate-200/80">
              {exitHref ? (
                <button
                  type="button"
                  onClick={onSaveAndExit}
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

                {stepInfo?.prevPath && (
                  <Link
                    href={stepInfo.prevPath}
                    className="inline-flex h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 text-[13.5px] font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:border-slate-300"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </Link>
                )}

                <button
                  type="submit"
                  disabled={isSaving || iAmWaitingForReview}
                  className="inline-flex h-[42px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-[#5B4DF5] hover:from-indigo-700 hover:to-[#4E3EEA] px-7 text-[13.5px] font-semibold text-white shadow-md shadow-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/30 transition-all focus:outline-none focus:ring-2 focus:ring-[#5B4DF5]/30 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                >
                  {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isSaving ? "Saving..." : (submitLabel ?? "Save & Continue →")}
                </button>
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
