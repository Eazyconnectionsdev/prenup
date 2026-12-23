"use client";

/**
 * components/questionnaire/forms/LiabilitiesDebtsForm.tsx
 *
 * Shared by the couple's questionnaire, the partner's read-only view, the staff
 * "Update case" pages and the case detail Forms tab. Where the answers come
 * from and what a submit does are props: see ./sectionForm.ts
 *
 * Step 6 of 6 - Your Personal Liabilities
 * Stack: Next.js (App Router) + react-hook-form + zod + lucide-react + Tailwind
 *
 * DATA FLOW
 *   1. LOAD     useQuestionnaire -> GET /cases/{caseId}/section/{section}
 *                               -> fromApi() -> reset(form values)
 *   2. EDIT     react-hook-form holds the answers; both lists are a useFieldArray
 *   3. VALIDATE liabilitiesSchema (below) through zodResolver, on "Save & continue" only
 *   4. EXTRACT  toPayload(): the flat object the API expects
 *   5. SAVE     useQuestionnaire.save() -> POST /cases/{caseId}/questionnaire/liabilities-and-debts
 *   6. NAVIGATE save() raises the saved toast, whose countdown moves to the next step
 *
 * Two cards: the debts owed, and any maintenance being paid. Everything this
 * page needs is in this file.
 */

import React from "react";
import Link from "next/link";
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
  CreditCard,
  HandCoins,
  Loader2,
  Trash2,
  TriangleAlert,
  Wallet,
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

const PREVIOUS_STEP = "/dashboard/income_revenue";

/** Set to true while developing to see the extracted payload under the form. */
const SHOW_PAYLOAD_PREVIEW = false;

type Option = { value: string; label: string };

const DEBT_TYPES: Option[] = [
  { value: "Credit Card", label: "Credit Card Balance" },
  { value: "Personal Loan", label: "Personal Loan" },
  { value: "Student Loan", label: "Student Loan" },
  { value: "Overdraft", label: "Overdraft" },
  { value: "Car Finance", label: "Car Finance / Vehicle Loan" },
  { value: "Tax Liability", label: "Tax Liability" },
  { value: "Other", label: "Other Liability" },
];

const DEPENDENT_LINKS: Option[] = [
  { value: "Child Support", label: "Child Support Commitment" },
  { value: "Spousal Maintenance", label: "Former Spouse Maintenance" },
  { value: "Other Dependent", label: "Other Dependent Liability" },
];

/** A liability is settled rather than shared, so it offers all five answers. */
const SETTLEMENT_OPTIONS: Option[] = [
  { value: "KeepSeparate", label: "Keep it Separate" },
  { value: "ShareEqually", label: "Share Equally (50/50)" },
  { value: "Contribution", label: "Split by Contribution" },
  { value: "Percentage", label: "Share by Percentage" },
  { value: "Custom", label: "Custom Arrangement" },
];

const TIPS = {
  debts: "Include all debts held in your name, even if someone else helps make repayments.",
  lender:
    "Examples include Barclays, HSBC, HMRC, Student Loans Company, or other lenders and creditors.",
  debtType:
    'Select the category that most closely matches the liability. If unsure, select "Other Liability."',
  balance:
    "Please provide the approximate amount currently outstanding. An estimate is acceptable if the balance changes regularly.",
  maintenance:
    "Include payments required under a court order, Child Maintenance Service (CMS) assessment, or legally binding agreement.",
  endDate:
    'If known, provide the anticipated date or event when this obligation is expected to end (e.g., "June 2032" or "Youngest child reaches age 18").',
  settlement:
    "This records your current intentions regarding responsibility for this liability. Your independent solicitor will discuss whether these arrangements are appropriate and legally workable.",
  contribution: "Explain how responsibility should be allocated between the parties, if applicable.",
  percentage:
    "Specify the percentage allocation you would like applied to this liability (e.g., 70% / 30%).",
  custom: "Describe any bespoke arrangement you would like your solicitor to consider.",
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

/** Every liability records how it should be settled. */
const treatmentShape = {
  treatment: requiredChoice("How this should be treated"),
  contributionText: optionalText(1000),
  percentageValue: optionalText(10),
  customText: optionalText(1000),
};

/** Choosing a settlement that asks a follow-up means the follow-up is required. */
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

/** Choosing "Other" in a dropdown requires the paired specification box. */
const checkOtherChoice =
  (choiceField: string, matchValue: string, textField: string, message: string) =>
    (row: Record<string, unknown>, ctx: z.RefinementCtx) => {
      if (row[choiceField] === matchValue && !String(row[textField] ?? "").trim()) {
        ctx.addIssue({ code: "custom", path: [textField], message });
      }
    };

const debtRow = z
  .object({
    id: z.string().optional(),
    lenderName: requiredText("The lender's name", 160),
    debtType: requiredChoice("the type of debt"),
    otherDebtType: optionalText(200),
    outstandingBalance: requiredAmount("The outstanding balance"),
    ...treatmentShape,
  })
  .superRefine(checkTreatment)
  .superRefine(
    checkOtherChoice("debtType", "Other", "otherDebtType", "Please specify the type of liability"),
  );

const maintenanceRow = z
  .object({
    id: z.string().optional(),
    dependentLink: requiredChoice("the type of payment"),
    otherDependentLink: optionalText(200),
    monthlyPayment: requiredAmount("The monthly payment"),
    // Free text, not a date: the field asks for "June 2032" or "age 18".
    projectedEndDate: optionalText(120),
    ...treatmentShape,
  })
  .superRefine(checkTreatment)
  .superRefine(
    checkOtherChoice(
      "dependentLink",
      "Other Dependent",
      "otherDependentLink",
      "Please specify what this payment relates to",
    ),
  );

export const liabilitiesSchema = z
  .object({
    hasDebts: yesNo,
    debts: z.array(debtRow),
    hasMaintenance: yesNo,
    maintenance: z.array(maintenanceRow),
  })
  .superRefine((values, ctx) => {
    // Answering "yes" and then adding nothing leaves the question unanswered.
    if (values.hasDebts === "Yes" && values.debts.length === 0) {
      ctx.addIssue({ code: "custom", path: ["debts"], message: "Add at least one debt" });
    }
    if (values.hasMaintenance === "Yes" && values.maintenance.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["maintenance"],
        message: "Add at least one maintenance commitment",
      });
    }
  });

export type LiabilitiesForm = z.infer<typeof liabilitiesSchema>;
type ListKey = "debts" | "maintenance";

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

const blankDebt = () => ({
  id: makeId("debt"),
  lenderName: "",
  debtType: "",
  otherDebtType: "",
  outstandingBalance: "",
  ...blankTreatment,
});

const blankMaintenance = () => ({
  id: makeId("maint"),
  dependentLink: "",
  otherDependentLink: "",
  monthlyPayment: "",
  projectedEndDate: "",
  ...blankTreatment,
});

const EMPTY_FORM: LiabilitiesForm = {
  hasDebts: "",
  debts: [],
  hasMaintenance: "",
  maintenance: [],
};

/* -------------------------------------------------------------------------- */
/*  Data extraction: API section  <->  form values                             */
/* -------------------------------------------------------------------------- */

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
const choice = (value: unknown): "Yes" | "No" | "" =>
  value === "Yes" || value === "No" ? value : "";
const rows = (value: unknown) =>
  (Array.isArray(value) ? value : []) as Record<string, unknown>[];

const treatmentFrom = (row: Record<string, unknown>) => ({
  treatment: text(row.treatment),
  contributionText: text(row.contributionText),
  percentageValue: text(row.percentageValue),
  customText: text(row.customText),
});

/** `myInformation.liabilitiesAndDebts` -> the form values. */
export function fromApi(saved: Record<string, unknown> | undefined): LiabilitiesForm {
  if (!saved) return EMPTY_FORM;

  return {
    hasDebts: choice(saved.hasDebts),
    debts: rows(saved.debts).map((row) => ({
      id: text(row.id) || makeId("debt"),
      lenderName: text(row.lenderName),
      debtType: text(row.debtType),
      otherDebtType: text(row.otherDebtType),
      outstandingBalance: text(row.outstandingBalance),
      ...treatmentFrom(row),
    })),
    hasMaintenance: choice(saved.hasMaintenance),
    maintenance: rows(saved.maintenance).map((row) => ({
      id: text(row.id) || makeId("maint"),
      dependentLink: text(row.dependentLink),
      otherDependentLink: text(row.otherDependentLink),
      monthlyPayment: text(row.monthlyPayment),
      projectedEndDate: text(row.projectedEndDate),
      ...treatmentFrom(row),
    })),
  };
}

/** The form values -> the body posted to the questionnaire endpoint. */
export function toPayload(values: LiabilitiesForm) {
  return {
    hasDebts: values.hasDebts,
    debts: values.debts.map((row) => ({
      ...row,
      otherDebtType: row.debtType === "Other" ? row.otherDebtType : "",
    })),
    hasMaintenance: values.hasMaintenance,
    maintenance: values.maintenance.map((row) => ({
      ...row,
      otherDependentLink: row.dependentLink === "Other Dependent" ? row.otherDependentLink : "",
    })),
  };
}

/* -------------------------------------------------------------------------- */
/*  Reading the form                                                           */
/* -------------------------------------------------------------------------- */

type Form = UseFormReturn<LiabilitiesForm>;
type Path = FieldPath<LiabilitiesForm>;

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

/** The message a list itself carries, e.g. "add at least one debt". */
function listError(errors: unknown, key: ListKey): string | undefined {
  const node = (errors as Record<string, unknown> | undefined)?.[key] as
    | { message?: string; root?: { message?: string } }
    | undefined;
  return node?.root?.message ?? (typeof node?.message === "string" ? node.message : undefined);
}

/** Whether anything in this row was refused, so the row can be outlined. */
function rowHasError(errors: unknown, key: ListKey, index: number): boolean {
  const list = (errors as Record<string, unknown> | undefined)?.[key];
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

/** The card badge colours, cycling green, orange, blue. */
const SECTION_BADGES = [
  "from-emerald-400 via-emerald-500 to-teal-600 shadow-[0_8px_20px_rgba(16,185,129,0.30)]",
  "from-amber-400 via-orange-500 to-amber-600 shadow-[0_8px_20px_rgba(245,158,11,0.30)]",
  "from-blue-400 via-blue-500 to-indigo-600 shadow-[0_8px_20px_rgba(37,99,235,0.30)]",
];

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
  colorIndex,
  title,
  info,
  children,
}: {
  icon: React.ReactNode;
  colorIndex: number;
  title: React.ReactNode;
  info: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_24px_rgba(99,102,241,0.06)] hover:border-slate-300/90 transition-all duration-300">
      <div className="mb-5 flex items-center gap-3.5">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${SECTION_BADGES[colorIndex % SECTION_BADGES.length]
            } text-white shadow-md ring-1 ring-white/20 ring-inset [&>svg]:h-5.5 [&>svg]:w-5.5 [&>svg]:stroke-[2.2] [&>svg]:text-white [&>svg]:drop-shadow-xs`}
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

/** A short aside at the top of a card. */
function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-3.5 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-[13px] leading-relaxed text-indigo-900 shadow-xs">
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
      className={`group relative flex items-center gap-3.5 rounded-xl border p-4 text-left transition-all duration-200 cursor-pointer ${checked
        ? "border-[#6366F1] bg-[#6366F1]/5 ring-2 ring-[#6366F1]/20 shadow-xs"
        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
        }`}
    >
      <input type="radio" id={id} value={label} className="sr-only" {...registration} />
      <span
        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200 ${checked
          ? "border-[#6366F1] bg-[#6366F1]"
          : "border-slate-300 bg-white group-hover:border-slate-400"
          }`}
      >
        {checked && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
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

/** The Yes / No pair above a list. */
function YesNoCards({
  name,
  value,
  registration,
}: {
  name: string;
  value: string;
  registration: UseFormRegisterReturn;
}) {
  return (
    <div className="mb-4 grid grid-cols-2 gap-3 sm:gap-4">
      {(["Yes", "No"] as const).map((option) => (
        <RadioCard
          key={option}
          id={`${name}_${option}`}
          label={option}
          checked={value === option}
          registration={registration}
        />
      ))}
    </div>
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
      className={`mt-5 mb-5 rounded-2xl border p-4 sm:p-6 ${error ? "border-rose-300 bg-rose-50/40" : "border-slate-200/80 bg-slate-50/70"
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

/** One row of a list, with an optional numbered heading and the button that removes it. */
function RowItem({
  index,
  title,
  hasError,
  onDelete,
  children,
}: {
  index?: number;
  title?: string;
  hasError: boolean;
  onDelete: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`relative rounded-xl border bg-white p-4 sm:p-5 shadow-xs transition-all ${hasError ? "border-rose-300 ring-1 ring-rose-200" : "border-slate-200/90"
        }`}
    >
      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
        {title ? (
          <div className="flex items-center gap-2.5">
            {index !== undefined && (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-[12px] font-bold text-[#6366F1]">
                {index + 1}
              </span>
            )}
            <span className="text-[13.5px] font-bold text-slate-900">{title}</span>
          </div>
        ) : (
          <span />
        )}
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
 * How one liability should be settled. Three of the five answers ask a
 * follow-up question, which appears underneath once that answer is chosen.
 */
function SettlementSelect({
  form,
  rowPath,
  treatment,
  placeholder = "How should this be settled?",
}: {
  form: Form;
  rowPath: string;
  treatment: string;
  placeholder?: string;
}) {
  const errors = form.formState.errors;
  const path = (field: string) => `${rowPath}.${field}` as Path;
  const error = (field: string) => errorAt(errors, path(field));
  const selectId = `treatment_${rowPath.replace(/\./g, "_")}`;

  return (
    <div className="mt-1">
      <SectionSubHeading>AGREEMENT PREFERENCE</SectionSubHeading>
      <FieldQuestionLabel htmlFor={selectId} required info={TIPS.settlement}>
        {placeholder}
      </FieldQuestionLabel>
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
        options={SETTLEMENT_OPTIONS}
        placeholder="Select an option..."
        hasError={!!error("treatment")}
        title={TIPS.settlement}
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

export type LiabilitiesDebtsPayload = ReturnType<typeof toPayload>;

export default function LiabilitiesDebtsForm({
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
}: SectionFormProps<LiabilitiesDebtsPayload>) {
  const ask = (you: string, they: string) => (readOnly ? they : you);
  const form = useForm<LiabilitiesForm>({
    resolver: zodResolver(liabilitiesSchema),
    defaultValues: fromApi(initialValues),
    mode: "onSubmit",
    reValidateMode: "onChange",
    shouldFocusError: false,
  });

  const { control, register, handleSubmit, getValues, setValue, formState } = form;
  const { errors } = formState;

  const debts = useFieldArray({ control, name: "debts" });
  const maintenance = useFieldArray({ control, name: "maintenance" });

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
   * Every answer, watched: the yes/no toggles decide which lists are open, and
   * each settlement choice decides whether a follow-up is asked.
   */
  const values = useWatch({ control, defaultValue: EMPTY_FORM }) as LiabilitiesForm;

  /** Answering "yes" opens the list with one row ready to fill, "no" closes it. */
  const toggleDebts = register("hasDebts", {
    onChange: (event) => {
      if (event.target.value === "Yes") {
        if (getValues("debts").length === 0) setValue("debts", [blankDebt()]);
      } else {
        setValue("debts", []);
      }
    },
  });

  const toggleMaintenance = register("hasMaintenance", {
    onChange: (event) => {
      if (event.target.value === "Yes") {
        if (getValues("maintenance").length === 0) {
          setValue("maintenance", [blankMaintenance()]);
        }
      } else {
        setValue("maintenance", []);
      }
    },
  });

  const summary = errorSummary(errors);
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
                <Wallet className="h-5 w-5" />
              </div>
              <h1 className="text-2xl sm:text-[27px] font-bold tracking-tight text-slate-900">
                {title ?? <>Your Personal Liabilities</>}
              </h1>
            </div>

            <p className="mt-2 sm:pl-[58px] max-w-2xl text-[13.5px] leading-relaxed text-[#64748B]">
              {description ?? (
                <>
                  Please tell us about any debts or financial obligations that you are personally
                  responsible for, including debts jointly signed with another person that remain
                  your responsibility.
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
            {/* ------------------------ Personal debts & loans ------------------- */}
            <Section
              icon={<CreditCard className="h-5 w-5" />}
              colorIndex={0}
              title={<>Personal Debts &amp; Loans</>}
              info={TIPS.debts}
            >
              <QuestionLabel>
                {ask("Do you currently have any personal debts or financial obligations, such as loans, credit cards, overdrafts or other money that you owe?", "Do they currently have any personal debts or financial obligations, such as loans, credit cards, overdrafts or other money owed?")}
              </QuestionLabel>
              <YesNoCards name="has_debts" value={values.hasDebts} registration={toggleDebts} />
              <FieldError path="hasDebts" error={errors.hasDebts?.message} className="mt-2" />

              {values.hasDebts === "Yes" && (
                <MatrixBox
                  title="Debts & financial obligations"
                  path="debts"
                  error={listError(errors, "debts")}
                  addLabel="Add another debt "
                  onAdd={() => debts.append(blankDebt())}
                >
                  {debts.fields.map((row, index) => {
                    const current = values.debts?.[index];
                    const rowPath = `debts.${index}`;
                    return (
                      <RowItem
                        key={row.id}
                        index={index}
                        title={current?.lenderName?.trim() || "Debt"}
                        hasError={rowHasError(errors, "debts", index)}
                        onDelete={() => debts.remove(index)}
                      >
                        <SectionSubHeading first>DEBT DETAILS</SectionSubHeading>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr] items-start mb-3.5">
                          <div className="w-full">
                            <BoxedField
                              label="Lender / creditor name"
                              htmlFor={`${rowPath}.lenderName`}
                              required
                              info={TIPS.lender}
                              hasError={!!errorAt(errors, `${rowPath}.lenderName`)}
                            >
                              <WrappedInput
                                id={`${rowPath}.lenderName`}
                                type="text"
                                placeholder="e.g. Barclays, HSBC, HMRC"
                                title={TIPS.lender}
                                {...register(`${rowPath}.lenderName` as Path)}
                              />
                            </BoxedField>
                            <FieldError
                              path={`${rowPath}.lenderName`}
                              error={errorAt(errors, `${rowPath}.lenderName`)}
                            />
                          </div>

                          <div className="flex w-full flex-col gap-3">
                            <div>
                              <DownwardSelect
                                id={`${rowPath}.debtType`}
                                name={`${rowPath}.debtType`}
                                label="Type of debt"
                                required
                                info={TIPS.debtType}
                                value={current?.debtType ?? ""}
                                onChange={(next) =>
                                  setValue(`${rowPath}.debtType` as Path, next as never, {
                                    shouldDirty: true,
                                    shouldTouch: true,
                                    shouldValidate: form.formState.submitCount > 0,
                                  })
                                }
                                options={DEBT_TYPES}
                                placeholder="Select type of debt"
                                hasError={!!errorAt(errors, `${rowPath}.debtType`)}
                                title={TIPS.debtType}
                              />
                              <FieldError
                                path={`${rowPath}.debtType`}
                                error={errorAt(errors, `${rowPath}.debtType`)}
                              />
                            </div>

                            {current?.debtType === "Other" && (() => {
                              const otherPath = `${rowPath}.otherDebtType` as Path;
                              const otherErr = errorAt(errors, otherPath);
                              return (
                                <div className="w-full">
                                  <BoxedField
                                    label="Please specify the type of liability"
                                    htmlFor={otherPath}
                                    required
                                    hasError={!!otherErr}
                                  >
                                    <textarea
                                      id={otherPath}
                                      rows={2}
                                      placeholder="e.g. Money owed to family, unpaid bills or other financial obligations."
                                      className={boxedTextareaClasses}
                                      {...register(otherPath)}
                                    />
                                  </BoxedField>
                                  <FieldError path={otherPath} error={otherErr} />
                                </div>
                              );
                            })()}
                          </div>

                          <div className="w-full">
                            <BoxedField
                              label="Outstanding balance (£)"
                              htmlFor={`${rowPath}.outstandingBalance`}
                              required
                              info={TIPS.balance}
                              hasError={!!errorAt(errors, `${rowPath}.outstandingBalance`)}
                            >
                              <WrappedInput
                                id={`${rowPath}.outstandingBalance`}
                                type="number"
                                min={1}
                                placeholder="£ Enter amount"
                                title={TIPS.balance}
                                {...register(`${rowPath}.outstandingBalance` as Path)}
                              />
                            </BoxedField>
                            <FieldError
                              path={`${rowPath}.outstandingBalance`}
                              error={errorAt(errors, `${rowPath}.outstandingBalance`)}
                            />
                          </div>
                        </div>

                        <SettlementSelect
                          form={form}
                          rowPath={rowPath}
                          treatment={current?.treatment ?? ""}
                          placeholder="How should this liability be treated?"
                        />
                      </RowItem>
                    );
                  })}
                </MatrixBox>
              )}
            </Section>

            {/* ------------------ Maintenance & support payments ----------------- */}
            <Section
              icon={<HandCoins className="h-5 w-5" />}
              colorIndex={1}
              title={<>Maintenance &amp; Support Payments</>}
              info={TIPS.maintenance}
            >
              <Notice>
                Ongoing child maintenance or spousal maintenance payments reduce available income
                and should be considered when preparing a fair and accurate prenuptial agreement.
              </Notice>

              <div className="mt-5">
                <QuestionLabel>
                  {ask("Are you currently required to make regular child maintenance or spousal maintenance payments?", "Are they currently required to make regular child maintenance or spousal maintenance payments?")}
                </QuestionLabel>
                <YesNoCards
                  name="has_maintenance"
                  value={values.hasMaintenance}
                  registration={toggleMaintenance}
                />
                <FieldError
                  path="hasMaintenance"
                  error={errors.hasMaintenance?.message}
                  className="mt-2"
                />
              </div>

              {values.hasMaintenance === "Yes" && (
                <MatrixBox
                  title="Maintenance & support payments"
                  path="maintenance"
                  error={listError(errors, "maintenance")}
                  addLabel="Add another maintenance payment"
                  onAdd={() => maintenance.append(blankMaintenance())}
                >
                  {maintenance.fields.map((row, index) => {
                    const current = values.maintenance?.[index];
                    const rowPath = `maintenance.${index}`;
                    return (
                      <RowItem
                        key={row.id}
                        index={index}
                        title={current?.dependentLink?.trim() || "Maintenance Commitment"}
                        hasError={rowHasError(errors, "maintenance", index)}
                        onDelete={() => maintenance.remove(index)}
                      >
                        <SectionSubHeading first>PAYMENT DETAILS</SectionSubHeading>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr] items-start mb-3.5">
                          <div className="flex w-full flex-col gap-3">
                            <div>
                              <DownwardSelect
                                id={`${rowPath}.dependentLink`}
                                name={`${rowPath}.dependentLink`}
                                label="Type of Payment"
                                required
                                value={current?.dependentLink ?? ""}
                                onChange={(next) =>
                                  setValue(`${rowPath}.dependentLink` as Path, next as never, {
                                    shouldDirty: true,
                                    shouldTouch: true,
                                    shouldValidate: form.formState.submitCount > 0,
                                  })
                                }
                                options={DEPENDENT_LINKS}
                                placeholder="Select type of payment"
                                hasError={!!errorAt(errors, `${rowPath}.dependentLink`)}
                              />
                              <FieldError
                                path={`${rowPath}.dependentLink`}
                                error={errorAt(errors, `${rowPath}.dependentLink`)}
                              />
                            </div>

                            {current?.dependentLink === "Other Dependent" && (() => {
                              const otherPath = `${rowPath}.otherDependentLink` as Path;
                              const otherErr = errorAt(errors, otherPath);
                              return (
                                <div className="w-full">
                                  <BoxedField
                                    label="Please specify what this payment relates to"
                                    htmlFor={otherPath}
                                    required
                                    hasError={!!otherErr}
                                  >
                                    <WrappedInput
                                      id={otherPath}
                                      type="text"
                                      placeholder="e.g. Support for an elderly parent or another dependant"
                                      {...register(otherPath)}
                                    />
                                  </BoxedField>
                                  <FieldError path={otherPath} error={otherErr} />
                                </div>
                              );
                            })()}
                          </div>

                          <div className="w-full">
                            <BoxedField
                              label="Monthly Payment (GBP)"
                              htmlFor={`${rowPath}.monthlyPayment`}
                              required
                              hasError={!!errorAt(errors, `${rowPath}.monthlyPayment`)}
                            >
                              <WrappedInput
                                id={`${rowPath}.monthlyPayment`}
                                type="number"
                                min={1}
                                placeholder="£ Enter amount"
                                {...register(`${rowPath}.monthlyPayment` as Path)}
                              />
                            </BoxedField>
                            <FieldError
                              path={`${rowPath}.monthlyPayment`}
                              error={errorAt(errors, `${rowPath}.monthlyPayment`)}
                            />
                          </div>

                          <div className="w-full">
                            <BoxedField
                              label="Projected end date (optional)"
                              htmlFor={`${rowPath}.projectedEndDate`}
                              info={TIPS.endDate}
                            >
                              <WrappedInput
                                id={`${rowPath}.projectedEndDate`}
                                type="text"
                                placeholder="e.g., June 2032 or age 18"
                                title={TIPS.endDate}
                                {...register(`${rowPath}.projectedEndDate` as Path)}
                              />
                            </BoxedField>
                          </div>
                        </div>

                        <SettlementSelect
                          form={form}
                          rowPath={rowPath}
                          treatment={current?.treatment ?? ""}
                          placeholder="How should this payment be treated under the agreement?"
                        />
                      </RowItem>
                    );
                  })}
                </MatrixBox>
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
