"use client";

/**
 * components/questionnaire/forms/JointIncomeForm.tsx
 *
 * Shared by the couple's joint questionnaire, the staff "Update case" pages and
 * the case detail Forms tab. Where the answers come from and what a submit
 * does are props: see ./sectionForm.ts (and JointSectionFormProps below).
 *
 * Step 2 of 4 of the joint information - Shared Income & Revenue
 * Stack: Next.js (App Router) + react-hook-form + zod + lucide-react + Tailwind
 *
 * DATA FLOW
 *   1. LOAD     GET /cases/{caseId}/section/jointInformation
 *                               -> fromApi() -> reset(form values)
 *   2. EDIT     react-hook-form holds the answers; the list is a useFieldArray
 *   3. VALIDATE jointIncomeSchema (below) through zodResolver, on "Save & continue" only
 *   4. EXTRACT  toPayload(): the flat object the API expects
 *   5. SAVE     POST /cases/{caseId}/questionnaire/joint-income-and-revenue
 *   6. NAVIGATE the saved toast's countdown moves on to the joint liabilities form
 *
 * The joint forms are shared between both partners, so only one of them can
 * edit at a time: `canEdit` turns the whole form read-only for the other.
 * Everything this page needs is in this file.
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
  Banknote,
  Loader2,
  Trash2,
  TrendingUp,
  TriangleAlert,
} from "lucide-react";
import {
  pageInnerClass,
  pageShellClass,
  useSectionFormSync,
  type SectionFormProps,
} from "./sectionForm";
import {
  BoxedField,
  DownwardSelect,
  FieldQuestionLabel,
  SectionSubHeading,
  Tooltip,
  WrappedInput,
  boxedTextareaClasses,
} from "@/components/questionnaire/QuestionnaireUI";

/* -------------------------------------------------------------------------- */
/*  Config                                                                     */
/* -------------------------------------------------------------------------- */


/** Set to true while developing to see the extracted payload under the form. */
const SHOW_PAYLOAD_PREVIEW = false;

type Option = { value: string; label: string };

/** Joint income is always shared somehow, so "keep separate" is not offered. */
const SHARED_TREATMENTS: Option[] = [
  { value: "ShareEqually", label: "Share Equally (50/50)" },
  { value: "Contribution", label: "Split by Contribution" },
  { value: "Percentage", label: "Share by Percentage" },
  { value: "Custom", label: "Custom Arrangement" },
];

const TIPS = {
  sharedIncome:
    "Include any income received jointly by both parties, regardless of whose bank account receives the payment.",
  description:
    "Examples include rental income, business profits, dividends, royalties, trust distributions, and investment income.",
  annualIncome:
    "Please provide the approximate annual amount received before any deductions. An estimate is acceptable.",
  treatment:
    "Tell us how you would like this to be shared or divided under this agreement. Your independent solicitor will review whether your preference is appropriate and legally workable.",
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

const sharedIncomeRow = z
  .object({
    id: z.string().optional(),
    description: requiredText("A description", 300),
    // Free text: "Company X", "ABC Property Management".
    source: requiredText("The income source", 200),
    annualIncome: requiredAmount("The annual income"),
    ...treatmentShape,
  })
  .superRefine(checkTreatment);

export const jointIncomeSchema = z
  .object({
    hasSharedIncome: yesNo,
    sharedIncomeRows: z.array(sharedIncomeRow),
  })
  .superRefine((values, ctx) => {
    // Answering "yes" and then adding nothing leaves the question unanswered.
    if (values.hasSharedIncome === "Yes" && values.sharedIncomeRows.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["sharedIncomeRows"],
        message: "Add at least one shared income source",
      });
    }
  });

export type JointIncomeForm = z.infer<typeof jointIncomeSchema>;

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

const blankSharedIncome = () => ({
  id: makeId("sinc"),
  description: "",
  source: "",
  annualIncome: "",
  ...blankTreatment,
});

const EMPTY_FORM: JointIncomeForm = {
  hasSharedIncome: "",
  sharedIncomeRows: [],
};

/* -------------------------------------------------------------------------- */
/*  Data extraction: API section  <->  form values                             */
/* -------------------------------------------------------------------------- */

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
const choice = (value: unknown): "Yes" | "No" | "" =>
  value === "Yes" || value === "No" ? value : "";
const rows = (value: unknown) =>
  (Array.isArray(value) ? value : []) as Record<string, unknown>[];

/** `jointInformation.jointIncomeAndRevenue` -> the form values. */
export function fromApi(saved: Record<string, unknown> | undefined): JointIncomeForm {
  if (!saved) return EMPTY_FORM;

  return {
    hasSharedIncome: choice(saved.hasSharedIncome),
    sharedIncomeRows: rows(saved.sharedIncomeRows).map((row) => ({
      id: text(row.id) || makeId("sinc"),
      description: text(row.description),
      source: text(row.source),
      annualIncome: text(row.annualIncome),
      treatment: text(row.treatment),
      contributionText: text(row.contributionText),
      percentageValue: text(row.percentageValue),
      customText: text(row.customText),
    })),
  };
}

/** The form values -> the body posted to the questionnaire endpoint. */
export function toPayload(values: JointIncomeForm) {
  return {
    hasSharedIncome: values.hasSharedIncome,
    sharedIncomeRows: values.sharedIncomeRows,
  };
}

/* -------------------------------------------------------------------------- */
/*  Reading the form                                                           */
/* -------------------------------------------------------------------------- */

type Form = UseFormReturn<JointIncomeForm>;
type Path = FieldPath<JointIncomeForm>;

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

/** The message the list itself carries, e.g. "add at least one source". */
function listError(errors: unknown): string | undefined {
  const node = (errors as Record<string, unknown> | undefined)?.sharedIncomeRows as
    | { message?: string; root?: { message?: string } }
    | undefined;
  return node?.root?.message ?? (typeof node?.message === "string" ? node.message : undefined);
}

/** Whether anything in this row was refused, so the row can be outlined. */
function rowHasError(errors: unknown, index: number): boolean {
  const list = (errors as Record<string, unknown> | undefined)?.sharedIncomeRows;
  return Boolean(Array.isArray(list) ? list[index] : undefined);
}

/* -------------------------------------------------------------------------- */
/*  Small UI building blocks                                                   */
/* -------------------------------------------------------------------------- */

/** Numeric input without browser spin buttons. */
const noSpinnerClass =
  "[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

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
      className={`mt-5 mb-5 rounded-2xl border p-5 sm:p-6 ${error ? "border-rose-300 bg-rose-50/40" : "border-slate-200/80 bg-slate-50/70"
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

/** One row of the list, with a numbered heading and the button that removes it. */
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
      className={`relative rounded-xl border bg-white p-5 shadow-xs transition-all ${hasError ? "border-rose-300 ring-1 ring-rose-200" : "border-slate-200/90"
        }`}
    >
      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
        {title ? (
          <div className="flex items-center gap-2.5 min-w-0">
            {typeof index === "number" && (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#EEF2FF] text-[11px] font-bold text-[#4F46E5]">
                {index + 1}
              </span>
            )}
            <span className="truncate text-[13.5px] font-bold text-slate-900">{title}</span>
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
 * How one shared income stream should be treated. Three of the four answers
 * ask a follow-up question, which appears once that answer is chosen.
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
  const selectId = `treatment_${rowPath.replace(/\./g, "_")}`;

  return (
    <div className="mt-1">
      <SectionSubHeading>AGREEMENT PREFERENCE</SectionSubHeading>
      <FieldQuestionLabel htmlFor={selectId} required info={TIPS.treatment}>
        How should this income be treated under the agreement?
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
        options={SHARED_TREATMENTS}
        placeholder="Select an option..."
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
          >
            <WrappedInput
              type="number"
              min={0}
              max={100}
              placeholder="Percentage (%)"
              className={noSpinnerClass}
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

/**
 * The joint forms add the joint questionnaire's own navigation to the shared
 * props: a fixed step label, the turn banner, and Back / Next links.
 */
export type JointSectionFormProps<P> = SectionFormProps<P> & {
  /** The pill above the heading, e.g. "Step 1 of 4". Hidden when not set. */
  stepLabel?: string;
  /** Shown between the heading and the form, e.g. whose turn it is. */
  banner?: React.ReactNode;
  /** Where Back goes. Hidden when not set. */
  prevHref?: string;
  /** Where Next goes while the form is read only. No footer when not set. */
  nextHref?: string;
};

export type JointIncomePayload = ReturnType<typeof toPayload>;

export default function JointIncomeForm({
  initialValues,
  onSubmit,
  onValuesChange,
  readOnly = false,
  embedded = false,
  isSaving = false,
  submitDisabled = false,
  stepLabel,
  banner,
  exitHref,
  prevHref,
  nextHref,
  title,
  description,
  submitLabel,
  status,
  onEdit,
}: JointSectionFormProps<JointIncomePayload>) {
  // The joint forms are shared, so only one partner may edit at a time.
  const canEdit = !readOnly;

  const form = useForm<JointIncomeForm>({
    resolver: zodResolver(jointIncomeSchema),
    defaultValues: fromApi(initialValues),
    mode: "onSubmit",
    reValidateMode: "onChange",
    shouldFocusError: false,
  });

  const { control, register, handleSubmit, getValues, setValue, formState } = form;
  const { errors } = formState;

  const sharedIncome = useFieldArray({ control, name: "sharedIncomeRows" });

  /* 1. LOAD: shows the answers handed in; edits are reported back ---------- */
  useSectionFormSync(form, { initialValues, fromApi, toPayload, onValuesChange, onEdit });

  /* 3. VALIDATE -> 4. EXTRACT -> 5. SAVE (by the caller) -------------------- */
  const handleFormSubmit = handleSubmit(
    (values) => onSubmit?.(toPayload(values)),
    (fieldErrors) => focusFirstError(fieldErrors),
  );

  /**
   * Every answer, watched: the yes/no toggle decides whether the list is open,
   * and each treatment choice decides whether a follow-up is asked.
   */
  const values = useWatch({ control, defaultValue: EMPTY_FORM }) as JointIncomeForm;

  /** Answering "yes" opens the list with one row ready to fill, "no" closes it. */
  const toggleList = register("hasSharedIncome", {
    onChange: (event) => {
      if (event.target.value === "Yes") {
        if (getValues("sharedIncomeRows").length === 0) {
          setValue("sharedIncomeRows", [blankSharedIncome()]);
        }
      } else {
        setValue("sharedIncomeRows", []);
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
            {stepLabel && (
              <div className="mb-2 flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-50 to-purple-50 px-3 py-1 text-[11.5px] font-semibold text-indigo-700 border border-indigo-100/90 shadow-2xs">
                  {stepLabel}
                </span>
              </div>
            )}

            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F89AA8] via-[#E28691] to-[#C0374F] text-white shadow-md shadow-slate-900/10 ring-1 ring-white/30 ring-inset [&>svg]:h-5.5 [&>svg]:w-5.5 [&>svg]:stroke-[2.2] [&>svg]:text-white [&>svg]:drop-shadow-xs">
                <Banknote className="h-5 w-5" />
              </div>
              <h1 className="text-2xl sm:text-[27px] font-bold tracking-tight text-slate-900">
                {title ?? <>Shared Income &amp; Revenue</>}
              </h1>
            </div>

            <p className="mt-2 sm:pl-[58px] max-w-2xl text-[13.5px] leading-relaxed text-[#64748B]">
              {description ?? (
                <>
                  Please declare any income that you and your partner receive jointly and how you
                  would like that income to be treated under your prenuptial agreement.
                </>
              )}
            </p>
          </div>

          <HeaderIllustration />
        </header>

        {banner}

        <form onSubmit={handleFormSubmit} noValidate>
          {/* Everything is locked while it is the other partner's turn. */}
          <fieldset disabled={!canEdit} className="m-0 min-w-0 border-0 p-0 space-y-6">
            <Section
              icon={<TrendingUp className="h-5 w-5" />}
              title="Shared Income"
              info={TIPS.sharedIncome}
            >
              <QuestionLabel>
                "Do you and your partner jointly receive any income, such as rental income,
                business income, dividends, trust distributions, royalties or investment income?"
              </QuestionLabel>

              <div className="mb-4 grid grid-cols-2 gap-3 sm:gap-4">
                {(["Yes", "No"] as const).map((option) => (
                  <RadioCard
                    key={option}
                    id={`has_shared_income_${option}`}
                    label={option}
                    checked={values.hasSharedIncome === option}
                    registration={toggleList}
                  />
                ))}
              </div>
              <FieldError
                path="hasSharedIncome"
                error={errors.hasSharedIncome?.message}
                className="mt-2"
              />

              {values.hasSharedIncome === "Yes" && (
                <MatrixBox
                  title="Shared Income Sources"
                  path="sharedIncomeRows"
                  error={listError(errors)}
                  addLabel="Add Another Shared Income Source"
                  onAdd={() => sharedIncome.append(blankSharedIncome())}
                >
                  {sharedIncome.fields.map((row, index) => {
                    const current = values.sharedIncomeRows?.[index];
                    const rowPath = `sharedIncomeRows.${index}`;
                    return (
                      <RowItem
                        key={row.id}
                        index={index}
                        title={current?.description?.trim() || "Shared Income Source"}
                        hasError={rowHasError(errors, index)}
                        onDelete={() => sharedIncome.remove(index)}
                      >
                        <SectionSubHeading first>SHARED INCOME DETAILS</SectionSubHeading>
                        <div className="mb-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 items-start">
                          <div>
                            <BoxedField
                              label="Income Source Description"
                              htmlFor={`${rowPath}.description`}
                              required
                              info={TIPS.description}
                              hasError={!!errorAt(errors, `${rowPath}.description`)}
                            >
                              <WrappedInput
                                id={`${rowPath}.description`}
                                type="text"
                                required
                                placeholder="e.g. Rental Income, Dividends, Business Income"
                                title={TIPS.description}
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
                              label="Income Source / Payer"
                              htmlFor={`${rowPath}.source`}
                              required
                              hasError={!!errorAt(errors, `${rowPath}.source`)}
                            >
                              <WrappedInput
                                id={`${rowPath}.source`}
                                type="text"
                                required
                                placeholder="e.g. Company name, tenant, investment provider."
                                {...register(`${rowPath}.source` as Path)}
                              />
                            </BoxedField>
                            <FieldError
                              path={`${rowPath}.source`}
                              error={errorAt(errors, `${rowPath}.source`)}
                            />
                          </div>

                          <div>
                            <BoxedField
                              label="Annual Income (GBP)"
                              htmlFor={`${rowPath}.annualIncome`}
                              required
                              info={TIPS.annualIncome}
                              hasError={!!errorAt(errors, `${rowPath}.annualIncome`)}
                            >
                              <WrappedInput
                                id={`${rowPath}.annualIncome`}
                                type="number"
                                required
                                placeholder="£ Enter amount"
                                title={TIPS.annualIncome}
                                className={noSpinnerClass}
                                {...register(`${rowPath}.annualIncome` as Path)}
                              />
                            </BoxedField>
                            <FieldError
                              path={`${rowPath}.annualIncome`}
                              error={errorAt(errors, `${rowPath}.annualIncome`)}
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
          </fieldset>

          {/* ------------------------------ Footer ----------------------------- */}
          {/* Only when the form saves itself; an embedded form uses its parent's save. */}
          {canEdit && onSubmit ? (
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

                {!summary && status?.tone === "error" && (
                  <p
                    role={status.tone === "error" ? "alert" : "status"}
                    className={`text-[12.5px] font-semibold sm:mr-1 ${status.tone === "error" ? "text-rose-600" : "text-emerald-700"}`}
                  >
                    {status.text}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  {prevHref && (
                    <Link
                      href={prevHref}
                      className="inline-flex h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 text-[13.5px] font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:border-slate-300"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Back
                    </Link>
                  )}

                  <button
                    type="submit"
                    disabled={isSaving || submitDisabled}
                    className="inline-flex h-[42px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-[#5B4DF5] hover:from-indigo-700 hover:to-[#4E3EEA] px-7 text-[13.5px] font-semibold text-white shadow-md shadow-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/30 transition-all focus:outline-none focus:ring-2 focus:ring-[#5B4DF5]/30 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                  >
                    {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                    {isSaving ? "Saving..." : (submitLabel ?? "Save & Continue →")}
                  </button>
                </div>
              </div>
            </footer>
          ) : nextHref ? (
            <footer className="mt-8 flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between border-t border-slate-200/80">
              <Link
                href={exitHref ?? "/dashboard"}
                className="inline-flex h-[42px] w-fit items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-[#5B4DF5] hover:from-indigo-700 hover:to-[#4E3EEA] px-6 text-[13.5px] font-semibold text-white shadow-md shadow-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/30 transition-all focus:outline-none focus:ring-2 focus:ring-[#5B4DF5]/30 cursor-pointer"
              >
                Save &amp; Exit
              </Link>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={prevHref ?? "/dashboard"}
                  className="inline-flex h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 text-[13.5px] font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:border-slate-300"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </Link>
                <Link
                  href={nextHref}
                  className="inline-flex h-[42px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-[#5B4DF5] hover:from-indigo-700 hover:to-[#4E3EEA] px-7 text-[13.5px] font-semibold text-white shadow-md shadow-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/30 transition-all focus:outline-none focus:ring-2 focus:ring-[#5B4DF5]/30 cursor-pointer"
                >
                  Next: Shared Liabilities &amp; Debts →
                </Link>
              </div>
            </footer>
          ) : null}
        </form>

        {status?.tone === "ok" && (
          <p className="mt-4 text-right text-sm text-emerald-600">
            {status.text}
          </p>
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
