"use client";

/**
 * components/questionnaire/forms/FamilyForm.tsx
 *
 * Shared by the couple's questionnaire, the partner's read-only view, the staff
 * "Update case" pages and the case detail Forms tab. Where the answers come
 * from and what a submit does are props: see ./sectionForm.ts
 *
 * Step 3 of 6 - Family & Dependents
 * Stack: Next.js (App Router) + react-hook-form + zod + lucide-react + Tailwind
 *
 * DATA FLOW
 *   1. LOAD     useQuestionnaire -> GET /cases/{caseId}/section/{section}
 *                               -> fromApi() -> reset(form values)
 *   2. EDIT     react-hook-form holds the answers; the children are a useFieldArray
 *   3. VALIDATE familySchema (below) through zodResolver, on "Save & continue" only
 *   4. EXTRACT  toPayload(): the flat object the API expects, children included
 *   5. SAVE     useQuestionnaire.save() -> POST /cases/{caseId}/questionnaire/family-and-dependents
 *   6. NAVIGATE save() raises the saved toast, whose countdown moves to the next step
 *
 * Everything this page needs is in this file, apart from the option lists,
 * which the partner's read-only view shows too and so live in one place:
 * components/questionnaire/family.ts
 */

import React from "react";
import Link from "next/link";
import { useFieldArray, useForm, useWatch, type UseFormRegisterReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  Baby,
  History,
  Loader2,
  PawPrint,
  Trash2,
  TriangleAlert,
  UsersRound,
} from "lucide-react";
import { Tooltip } from "@/components/questionnaire/QuestionnaireUI";
import {
  pageInnerClass,
  pageShellClass,
  useSectionFormSync,
  type SectionFormProps,
} from "./sectionForm";
import {
  PARENTAL_INTENTION_OPTIONS,
  PARENTAL_RELATIONSHIP_OPTIONS,
} from "@/components/questionnaire/family";

/* -------------------------------------------------------------------------- */
/*  Config                                                                     */
/* -------------------------------------------------------------------------- */

const PREVIOUS_STEP = "/dashboard/legal-declaration";

/** Set to true while developing to see the extracted payload under the form. */
const SHOW_PAYLOAD_PREVIEW = false;

/** The one answer that asks whether the divorce has gone through. */
const PREVIOUSLY_DIVORCED = "Yes, previously divorced";

const PRIOR_MARRIAGE_OPTIONS = [
  { id: "prior-never", value: "No, never married" },
  { id: "prior-divorced", value: PREVIOUSLY_DIVORCED },
  { id: "prior-widowed", value: "Yes, widowed" },
] as const;

const TIPS = {
  priorMarriage:
    "Please include any previous marriages or civil partnerships, whether in the UK or overseas.",
  separated:
    "You may continue completing your questionnaire; however, your agreement may not be finalized until your divorce or dissolution has been legally completed.",
  children:
    "Please include all biological children, legally adopted children, and stepchildren from current or previous relationships.",
  childDetails:
    "Provide the child's full legal name, date of birth, and their relationship to you. This information helps your solicitor understand any existing or future family considerations.",
  futureChildren:
    "This helps determine whether provisions relating to future children should be considered as part of your agreement.",
  pets: "Family pets can be included in an agreement to clarify ownership, care arrangements, and responsibility should circumstances change.",
};

/* -------------------------------------------------------------------------- */
/*  Validation schema                                                          */
/* -------------------------------------------------------------------------- */

const isRealDate = (value: string) => !Number.isNaN(new Date(value).getTime());

/** One child. The row keeps the id the server stores it under. */
const childRow = z.object({
  id: z.string().optional(),
  fullName: z
    .string()
    .trim()
    .min(1, "The child's full name is required")
    .max(120, "The child's full name is too long"),
  dob: z
    .string()
    .trim()
    .min(1, "The child's date of birth is required")
    .refine(isRealDate, "Enter a valid the child's date of birth"),
  parentalRelationship: z.string().trim().min(1, "Select the parental relationship"),
});

export const familySchema = z
  .object({
    priorMarriageStatus: z
      .string()
      .trim()
      .min(1, "Select whether you have previously been married"),
    isLegallySeparated: z.boolean(),
    hasLivingChildren: z.string().trim().min(1, "Select whether you have living children"),
    children: z.array(childRow),
    futureParentalIntentions: z
      .string()
      .trim()
      .min(1, "Select your intentions about children"),
    hasFamilyPets: z.string().trim().min(1, "Select whether you have family pets"),
  })
  .superRefine((values, ctx) => {
    // Saying "yes, I have children" and then adding none leaves the question
    // unanswered rather than answered with an empty list.
    if (values.hasLivingChildren === "Yes" && values.children.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["children"],
        message: "Add the details of at least one child",
      });
    }
  });

export type FamilyForm = z.infer<typeof familySchema>;
type ChildRow = FamilyForm["children"][number];

const EMPTY_FORM: FamilyForm = {
  priorMarriageStatus: "",
  isLegallySeparated: false,
  hasLivingChildren: "",
  children: [],
  futureParentalIntentions: "",
  hasFamilyPets: "",
};

/** A row id in the shape the rest of the questionnaire uses. */
const makeId = (prefix: string) =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

const emptyChild = (): ChildRow => ({
  id: makeId("child"),
  fullName: "",
  dob: "",
  parentalRelationship: "",
});

/* -------------------------------------------------------------------------- */
/*  Data extraction: API section  <->  form values                             */
/* -------------------------------------------------------------------------- */

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
const dateText = (value: unknown) => text(value).slice(0, 10);
const flag = (value: unknown) => value === true;

/** `myInformation.familyAndDependents` -> the form values. */
export function fromApi(saved: Record<string, unknown> | undefined): FamilyForm {
  const savedChildren = Array.isArray(saved?.children) ? saved.children : [];

  return {
    priorMarriageStatus: text(saved?.priorMarriageStatus),
    isLegallySeparated: flag(saved?.isLegallySeparated),
    hasLivingChildren: text(saved?.hasLivingChildren),
    children: savedChildren.map((row: Record<string, unknown>) => ({
      id: text(row?.id) || makeId("child"),
      fullName: text(row?.fullName),
      dob: dateText(row?.dob),
      parentalRelationship: text(row?.parentalRelationship),
    })),
    futureParentalIntentions: text(saved?.futureParentalIntentions),
    hasFamilyPets: text(saved?.hasFamilyPets),
  };
}

/** The form values -> the body posted to the questionnaire endpoint. */
export function toPayload(values: FamilyForm) {
  return {
    priorMarriageStatus: values.priorMarriageStatus,
    isLegallySeparated: values.isLegallySeparated,
    hasLivingChildren: values.hasLivingChildren,
    children: values.children.map((child) => ({
      id: child.id,
      fullName: child.fullName,
      dob: child.dob,
      parentalRelationship: child.parentalRelationship,
    })),
    futureParentalIntentions: values.futureParentalIntentions,
    hasFamilyPets: values.hasFamilyPets,
  };
}

/* -------------------------------------------------------------------------- */
/*  Small UI building blocks                                                   */
/* -------------------------------------------------------------------------- */

/** Every control looks the same, and turns rose when its answer was refused. */
const inputClass = (hasError: boolean) =>
  [
    "w-full rounded-xl border px-4 py-3 text-[13.5px] font-medium text-slate-900 transition-all duration-200",
    "placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:ring-4 outline-none",
    "disabled:cursor-not-allowed disabled:opacity-70 min-h-[46px] h-[46px]",
    hasError
      ? "border-rose-300 bg-rose-50/40 focus:border-rose-400 focus:ring-rose-500/10"
      : "border-slate-200 bg-[#FBFBFE] focus:border-[#6366F1] focus:ring-[#6366F1]/10",
  ].join(" ");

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
  info?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_24px_rgba(99,102,241,0.06)] hover:border-slate-300/90 transition-all duration-300">
      <div className="mb-5 flex items-center gap-3.5">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${
            SECTION_BADGES[colorIndex % SECTION_BADGES.length]
          } text-white shadow-md ring-1 ring-white/20 ring-inset [&>svg]:h-5.5 [&>svg]:w-5.5 [&>svg]:stroke-[2.2] [&>svg]:text-white [&>svg]:drop-shadow-xs`}
        >
          {icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-[17px] font-bold text-slate-900 tracking-tight">
              {title}
            </h2>
            {info && <Tooltip text={info} />}
          </div>
        </div>
      </div>
      <div className="[&>*:last-child]:mb-0">{children}</div>
    </section>
  );
}

/** The question above a group of answers. */
function QuestionLabel({
  htmlFor,
  info,
  children,
}: {
  htmlFor?: string;
  info?: string;
  children: React.ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={`mb-3 text-[14px] sm:text-[14.5px] font-bold tracking-tight text-slate-900 leading-relaxed ${
        info ? "flex items-center justify-between gap-2" : "block"
      }`}
    >
      <span>{children}</span>
      {info && <Tooltip text={info} />}
    </label>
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

/** A short aside under an answer. */
function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-3.5 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-[13px] leading-relaxed text-amber-900 shadow-xs">
      {children}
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

/** The message a list itself carries, e.g. "add at least one child". */
const listError = (field: unknown) => {
  const value = field as { message?: string; root?: { message?: string } } | undefined;
  return value?.root?.message ?? value?.message;
};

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

export type FamilyPayload = ReturnType<typeof toPayload>;

export default function FamilyForm({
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
}: SectionFormProps<FamilyPayload>) {
  const form = useForm<FamilyForm>({
    resolver: zodResolver(familySchema),
    defaultValues: fromApi(initialValues),
    mode: "onSubmit",
    reValidateMode: "onChange",
    shouldFocusError: false,
  });
  const {
    control,
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors },
  } = form;

  const {
    fields: children,
    append: addChild,
    remove: removeChild,
  } = useFieldArray({ control, name: "children" });

  // Nothing can be saved while the partner is reviewing or editing.
  const iAmWaitingForReview = submitDisabled;

  // LOAD: shows the answers handed in; edits are reported back to the caller.
  useSectionFormSync(form, { initialValues, fromApi, toPayload, onValuesChange, onEdit });

  /* 3. VALIDATE -> 4. EXTRACT -> 5. SAVE ----------------------------------- */
  const onContinue = handleSubmit(
    (values) => onSubmit?.(toPayload(values)),
    (fieldErrors) => focusFirstError(fieldErrors),
  );

  // The choices drive which follow-up questions are shown, so they are watched.
  const [priorMarriageStatus, isLegallySeparated, hasLivingChildren, hasFamilyPets] = useWatch({
    control,
    name: [
      "priorMarriageStatus",
      "isLegallySeparated",
      "hasLivingChildren",
      "hasFamilyPets",
    ],
  });

  const isDivorced = priorMarriageStatus === PREVIOUSLY_DIVORCED;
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
                <UsersRound className="h-5 w-5" />
              </div>
              <h1 className="text-2xl sm:text-[27px] font-bold tracking-tight text-slate-900">
                {title ?? <>Family &amp; Dependents</>}
              </h1>
            </div>

            <p className="mt-2 pl-[58px] max-w-2xl text-[13.5px] leading-relaxed text-[#64748B]">
              {description ?? (
                <>
                  Tell us about any previous marriages or civil partnerships, your children, your
                  future family plans, and any family pets you would like this agreement to cover.
                </>
              )}
            </p>
          </div>

          <HeaderIllustration />
        </header>

        <form onSubmit={onContinue} noValidate className="space-y-6">
          {/* A disabled fieldset disables every control inside it, for read-only views. */}
          <fieldset disabled={readOnly} className="m-0 min-w-0 space-y-6 border-0 p-0">
          {/* ------------------------ Prior marital history -------------------- */}
          <Section
            icon={<History className="h-5 w-5" />}
            colorIndex={0}
            title="Prior Marital History"
            info={TIPS.priorMarriage}
          >
            <QuestionLabel>
              Have you previously been married or in a civil partnership before this relationship?
            </QuestionLabel>
            <p className="mb-4 text-[13px] text-slate-500 leading-relaxed">
              If your previous relationship was a civil partnership, please choose the equivalent
              option below.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {PRIOR_MARRIAGE_OPTIONS.map((option) => (
                <RadioCard
                  key={option.id}
                  id={option.id}
                  label={option.value}
                  checked={priorMarriageStatus === option.value}
                  registration={register("priorMarriageStatus", {
                    // The separation question only belongs to "previously
                    // divorced", so it is put away again with any other answer.
                    onChange: (event) => {
                      if (event.target.value !== PREVIOUSLY_DIVORCED) {
                        setValue("isLegallySeparated", false);
                      }
                    },
                  })}
                />
              ))}
            </div>
            <FieldError
              path="priorMarriageStatus"
              error={errors.priorMarriageStatus?.message}
              className="mt-2"
            />

            {isDivorced && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-[10px] border border-dashed border-slate-300 bg-slate-50 p-4">
                <label className="flex cursor-pointer items-center gap-3 flex-1">
                  <input
                    type="checkbox"
                    id="isLegallySeparated"
                    className="h-[18px] w-[18px] cursor-pointer accent-indigo-600"
                    {...register("isLegallySeparated")}
                  />
                  <span className="text-[0.9rem] font-semibold text-slate-900">
                    I am currently legally separated, and my divorce has not yet been finalised.
                  </span>
                </label>
                <Tooltip text={TIPS.separated} />
              </div>
            )}

            {isDivorced && isLegallySeparated && (
              <Notice>
                <strong>Important timeline note:</strong> You can continue completing your
                questionnaire. However, your prenuptial agreement cannot usually be finalised
                until your previous divorce has been legally completed. Your independent
                solicitor will advise you on the appropriate timing.
              </Notice>
            )}
          </Section>

          {/* ---------------------------- The children ------------------------- */}
          <Section
            icon={<Baby className="h-5 w-5" />}
            colorIndex={1}
            title="Current Children"
            info={TIPS.children}
          >
            <QuestionLabel>
              Do you have any children, including biological, adopted, or stepchildren, from this
              relationship or a previous relationship?
            </QuestionLabel>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(["Yes", "No"] as const).map((option) => (
                <RadioCard
                  key={option}
                  id={`children_${option}`}
                  label={option}
                  checked={hasLivingChildren === option}
                  registration={register("hasLivingChildren", {
                    // Answering "yes" opens the list with one row ready to fill.
                    onChange: (event) => {
                      if (
                        event.target.value === "Yes" &&
                        getValues("children").length === 0
                      ) {
                        addChild(emptyChild());
                      }
                    },
                  })}
                />
              ))}
            </div>
            <FieldError
              path={errors.hasLivingChildren ? "hasLivingChildren" : "children"}
              error={errors.hasLivingChildren?.message ?? listError(errors.children)}
              className="mt-2"
            />

            {hasLivingChildren === "Yes" && (
              <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-6">
                <div className="mb-4 flex items-center gap-2 text-[0.8rem] font-bold uppercase tracking-wide text-slate-500">
                  <span>Children&apos;s details</span>
                  <Tooltip text={TIPS.childDetails} />
                </div>

                {children.map((child, index) => {
                  const rowErrors = errors.children?.[index];
                  return (
                    <div
                      key={child.id}
                      className={`mb-3 grid grid-cols-1 items-start gap-3.5 rounded-[10px] border bg-white p-4 sm:grid-cols-[2fr_1.5fr_2fr_auto] ${
                        rowErrors ? "border-rose-300" : "border-slate-200"
                      }`}
                    >
                      <div>
                        <input
                          type="text"
                          placeholder="Child's full name"
                          title="Enter the legal first and last name of the child."
                          className={inputClass(!!rowErrors?.fullName)}
                          {...register(`children.${index}.fullName`)}
                        />
                        <FieldError
                          path={`children.${index}.fullName`}
                          error={rowErrors?.fullName?.message}
                        />
                      </div>

                      <div>
                        <input
                          type="date"
                          title="Date of birth determines dependency status. Under UK family law, children under 18 (or older with special care needs) carry statutory priority rights."
                          className={inputClass(!!rowErrors?.dob)}
                          {...register(`children.${index}.dob`)}
                        />
                        <FieldError
                          path={`children.${index}.dob`}
                          error={rowErrors?.dob?.message}
                        />
                      </div>

                      <div>
                        <select
                          title="Specify the child's relational background."
                          className={inputClass(!!rowErrors?.parentalRelationship)}
                          {...register(`children.${index}.parentalRelationship`)}
                        >
                          <option value="">Select parental relationship</option>
                          {PARENTAL_RELATIONSHIP_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                        <FieldError
                          path={`children.${index}.parentalRelationship`}
                          error={rowErrors?.parentalRelationship?.message}
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => removeChild(index)}
                        aria-label="Remove child"
                        className="flex h-9 w-9 items-center justify-center justify-self-start rounded-full text-slate-400 transition hover:bg-red-50 hover:text-red-500"
                      >
                        <Trash2 className="h-[18px] w-[18px]" />
                      </button>
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() => addChild(emptyChild())}
                  className="flex w-full items-center justify-center gap-2 rounded-[10px] border-2 border-dashed border-indigo-400 bg-white/60 px-6 py-3 font-semibold text-indigo-600 transition hover:border-solid hover:border-indigo-600 hover:bg-indigo-50"
                >
                  + Add child
                </button>
              </div>
            )}
          </Section>

          {/* --------------------- Future family plans & pets ------------------ */}
          <Section
            icon={<PawPrint className="h-5 w-5" />}
            colorIndex={2}
            title={<>Future Family Plans &amp; Pets</>}
          >
            <div className="mb-6">
              <QuestionLabel htmlFor="futureParentalIntentions" info={TIPS.futureChildren}>
                Do you and your partner plan, or think you may decide in the future, to have or
                adopt children together?
              </QuestionLabel>
              <select
                id="futureParentalIntentions"
                className={inputClass(!!errors.futureParentalIntentions)}
                {...register("futureParentalIntentions")}
              >
                <option value="" disabled>
                  Select an option...
                </option>
                {PARENTAL_INTENTION_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <FieldError
                path="futureParentalIntentions"
                error={errors.futureParentalIntentions?.message}
              />
            </div>

            <div>
              <QuestionLabel info={TIPS.pets}>
                Do you currently own, or expect to have, any pets whose ownership or care you
                would like to include in this agreement?
              </QuestionLabel>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(["Yes", "No"] as const).map((option) => (
                  <RadioCard
                    key={option}
                    id={`pets_${option}`}
                    label={option}
                    checked={hasFamilyPets === option}
                    registration={register("hasFamilyPets")}
                  />
                ))}
              </div>
              <FieldError
                path="hasFamilyPets"
                error={errors.hasFamilyPets?.message}
                className="mt-2"
              />
            </div>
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
                className="text-[13.5px] font-semibold text-[#5B4DF5] transition hover:text-[#4338CA] text-left cursor-pointer"
              >
                Save and exit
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

              <div className="flex items-center gap-3">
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
                  {isSaving ? "Saving..." : (submitLabel ?? "Save & continue →")}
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