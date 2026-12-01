"use client";

/**
 * components/questionnaire/forms/PersonalInformationForm.tsx
 *
 * The Personal Information form, shared by every place that edits it:
 *   - the couple's questionnaire   (app/(root)/(routes)/dashboard/personal-info)
 *   - the case manager Update case (app/(root)/(routes)/cm/.../update-case/personal-information)
 *   - the lawyer Update case       (app/(root)/(routes)/lawyer/.../update-case/personal-information)
 *
 * The form owns its fields, validation, design and the payload it produces.
 * Where the answers come from and what happens on submit belong to the page
 * that renders it, and are passed in as props:
 *
 *   initialValues  the saved `personalInformation` section (raw, from the API)
 *   onSubmit       called with the validated payload when the form is submitted
 *
 * Everything else (step badge, intro text, footer links, button label, lock,
 * status message) is optional, so each place shows only what fits it.
 */

import React, { useEffect } from "react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Globe, Home, Loader2, TriangleAlert, UserRound } from "lucide-react";
import { Tooltip } from "@/components/questionnaire/QuestionnaireUI";

/* -------------------------------------------------------------------------- */
/*  Config                                                                     */
/* -------------------------------------------------------------------------- */

/** A wedding closer than this brings up the timeline guidance. */
const WEDDING_NOTICE_DAYS = 28;

/** Set to true while developing to see the extracted payload under the form. */
const SHOW_PAYLOAD_PREVIEW = false;

const COUNTRIES = [
  { value: "GB", label: "United Kingdom" },
  { value: "US", label: "United States" },
  { value: "CA", label: "Canada" },
  { value: "AU", label: "Australia" },
  { value: "IE", label: "Ireland" },
];

/** What the address country shows while no nationality has been chosen. */
const DEFAULT_COUNTRY = "GB";

const ENGLISH_LEVELS = [
  { value: "Yes", label: "Yes, fully fluent in English" },
  { value: "No", label: "No, language assistance needed" },
];

const TIPS = {
  weddingDate:
    "Prenuptial agreements are generally strongest when completed well in advance of the ceremony. If your wedding or registration is within 28 days, additional legal considerations may apply.",
  profession:
    "Please provide your current occupation, business role, or primary source of income.",
  english:
    "If English is not your first language, your solicitor may recommend independent translation assistance before signing any legal documents.",
  domicile:
    "Your domicile and country of residence may affect which courts have jurisdiction over your agreement. For example, you may live abroad while remaining domiciled in England or Wales.",
  address:
    "Please provide your primary residential address. This is required for identification and legal jurisdiction purposes.",
};

/* -------------------------------------------------------------------------- */
/*  Validation schema                                                          */
/* -------------------------------------------------------------------------- */

const isRealDate = (value: string) => !Number.isNaN(new Date(value).getTime());

/** Whole years between a date of birth and today. */
function ageOn(dateOfBirth: string) {
  const dob = new Date(dateOfBirth);
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const monthDiff = now.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) age -= 1;
  return age;
}

export const personalInfoSchema = z
  .object({
    /* Personal details */
    firstName: z
      .string()
      .trim()
      .min(1, "Legal first name is required")
      .max(50, "Legal first name is too long"),
    middleName: z.string().trim().max(100, "This answer is too long"),
    lastName: z
      .string()
      .trim()
      .min(1, "Legal last name is required")
      .max(50, "Legal last name is too long"),
    dateOfBirth: z
      .string()
      .trim()
      .min(1, "Date of birth is required")
      .refine(isRealDate, "Enter a valid date of birth"),
    nationality: z.string().trim().min(1, "Select your nationality"),
    marriageDate: z
      .string()
      .trim()
      .refine(
        (value) => value === "" || isRealDate(value),
        "Enter a valid planned wedding date",
      ),
    currentProfession: z.string().trim().max(120, "This answer is too long"),

    /* Language and residency */
    languageFluency: z.string().trim().min(1, "Select your level of english fluency"),
    domicileStatus: z
      .string()
      .trim()
      .min(1, "Select your domicile or residency status"),

    /* Home address */
    street1: z.string().trim().max(160, "This answer is too long"),
    county: z.string().trim().max(160, "This answer is too long"),
    city: z.string().trim().max(80, "This answer is too long"),
    postcode: z.string().trim().max(16, "This answer is too long"),
  })
  .superRefine((values, ctx) => {
    // The agreement is between adults, and nobody is born tomorrow.
    if (!isRealDate(values.dateOfBirth)) return;

    if (new Date(values.dateOfBirth).getTime() > Date.now()) {
      ctx.addIssue({
        code: "custom",
        path: ["dateOfBirth"],
        message: "Date of birth cannot be in the future",
      });
    } else if (ageOn(values.dateOfBirth) < 18) {
      ctx.addIssue({
        code: "custom",
        path: ["dateOfBirth"],
        message: "Parties must be at least 18 years of age",
      });
    }
  });

export type PersonalInfoForm = z.infer<typeof personalInfoSchema>;

const EMPTY_FORM: PersonalInfoForm = {
  firstName: "",
  middleName: "",
  lastName: "",
  dateOfBirth: "",
  nationality: "",
  marriageDate: "",
  currentProfession: "",
  languageFluency: "",
  domicileStatus: "",
  street1: "",
  county: "",
  city: "",
  postcode: "",
};

/* -------------------------------------------------------------------------- */
/*  Data extraction: API section  <->  form values                             */
/* -------------------------------------------------------------------------- */

/** A saved answer, as text an input can hold. */
const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));

/** A saved date, trimmed to the yyyy-mm-dd an `<input type="date">` accepts. */
const dateText = (value: unknown) => text(value).slice(0, 10);

/** `myInformation.personalInformation` -> the form values. */
export function fromApi(saved: Record<string, unknown> | undefined): PersonalInfoForm {
  return {
    firstName: text(saved?.firstName),
    middleName: text(saved?.middleName),
    lastName: text(saved?.lastName),
    dateOfBirth: dateText(saved?.dateOfBirth),
    nationality: text(saved?.nationality),
    marriageDate: dateText(saved?.marriageDate),
    currentProfession: text(saved?.currentProfession),
    languageFluency: text(saved?.languageFluency),
    domicileStatus: text(saved?.domicileStatus),
    street1: text(saved?.street1),
    county: text(saved?.county),
    city: text(saved?.city),
    postcode: text(saved?.postcode),
  };
}

/**
 * The form values -> the body posted to the questionnaire endpoint. The schema
 * has already trimmed everything; a blank answer stays a blank string, which
 * is what the section has always stored.
 */
export function toPayload(values: PersonalInfoForm) {
  return {
    firstName: values.firstName,
    middleName: values.middleName,
    lastName: values.lastName,
    dateOfBirth: values.dateOfBirth,
    languageFluency: values.languageFluency,
    nationality: values.nationality,
    domicileStatus: values.domicileStatus,
    currentProfession: values.currentProfession,
    street1: values.street1,
    city: values.city,
    county: values.county,
    postcode: values.postcode,
    marriageDate: values.marriageDate,
  };
}

/* -------------------------------------------------------------------------- */
/*  Small UI building blocks                                                   */
/* -------------------------------------------------------------------------- */

/** Every control looks the same, and turns rose when its answer was refused. */
const inputClass = (hasError: boolean) =>
  [
    "w-full rounded-xl border px-4 py-3 text-[13.5px] font-medium text-slate-900 transition-all duration-200",
    "placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-4",
    "disabled:cursor-not-allowed disabled:opacity-60 min-h-[46px]",
    hasError
      ? "border-rose-300 bg-rose-50/40 focus:border-rose-400 focus:ring-rose-500/10"
      : "border-slate-200 bg-[#FBFBFE] focus:border-[#6366F1] focus:ring-[#6366F1]/10",
  ].join(" ");

/** A label, its control, and the one message or hint that belongs under it. */
function Field({
  id,
  label,
  required,
  info,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  info?: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-2 flex items-center text-[13.5px] font-bold text-slate-900 leading-none"
      >
        <span>
          {label}
          {required && <span className="ml-1 text-red-500 font-bold">*</span>}
        </span>
        {info && <Tooltip text={info} />}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-[11px] font-medium text-red-500">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-[11px] text-slate-500">{hint}</p>
      )}
    </div>
  );
}

/** One card of the form: an icon badge, a heading, and the fields inside it. */
function Section({
  icon,
  iconClass,
  title,
  description,
  info,
  gap = "normal",
  children,
}: {
  icon: React.ReactNode;
  iconClass: string;
  title: string;
  description: string;
  info?: string;
  gap?: "normal" | "tight";
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_24px_rgba(99,102,241,0.06)] hover:border-slate-300/90 transition-all duration-300">
      <div className="mb-6 flex items-start gap-3.5">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white ring-1 ring-white/20 ring-inset ${iconClass}`}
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
          <p className="mt-0.5 text-[12.5px] sm:text-[13px] text-slate-500 leading-relaxed">
            {description}
          </p>
        </div>
      </div>
      <div className={gap === "tight" ? "space-y-4" : "space-y-5"}>{children}</div>
    </section>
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

/** Brings the first field that failed into view and puts the cursor in it. */
function focusFirstError(names: string[]) {
  const target = names[0] ? document.getElementById(names[0]) : null;
  if (!target) return;
  target.scrollIntoView({ behavior: "smooth", block: "center" });
  target.focus({ preventScroll: true });
}

/** How many days from now until a date, or null while there is no date. */
function daysUntil(dateValue: string): number | null {
  if (!dateValue) return null;
  return Math.ceil((new Date(dateValue).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

/* -------------------------------------------------------------------------- */
/*  Form                                                                       */
/* -------------------------------------------------------------------------- */

export type PersonalInfoPayload = ReturnType<typeof toPayload>;

export type PersonalInformationFormProps = {
  /** The saved `personalInformation` section, as the API returns it. */
  initialValues?: Record<string, unknown>;
  /**
   * Receives the validated payload; the caller decides how to save it. Leave it
   * out when a parent saves (embedded use): the footer is then not shown.
   */
  onSubmit?: (payload: PersonalInfoPayload) => unknown;
  /** Each edit as field + value, for a parent that holds the data and saves it. */
  onFieldChange?: (field: string, value: string) => void;
  /** Every control disabled, e.g. a staff view outside edit mode. */
  readOnly?: boolean;
  /** Drops the full-page background and padding, for use inside a tab or card. */
  embedded?: boolean;
  /** The page heading. */
  title?: string;
  isSaving?: boolean;
  /** Keeps the submit button disabled, e.g. while the section is locked. */
  submitDisabled?: boolean;
  /** The pill above the heading, e.g. "Step 1 of 6". Hidden when empty. */
  stepLabel?: string | null;
  /** The line under the heading. */
  description?: React.ReactNode;
  submitLabel?: string;
  /** Where "Save and exit" and "Back" go. Both are hidden when it is not set. */
  exitHref?: string;
  /** A result line beside the button, e.g. "Saved successfully." */
  status?: { tone: "ok" | "error"; text: string } | null;
  /** Called whenever the person edits a field. */
  onEdit?: () => void;
};

export default function PersonalInformationForm({
  initialValues,
  onSubmit,
  onFieldChange,
  readOnly = false,
  embedded = false,
  title = "Personal Information",
  isSaving = false,
  submitDisabled = false,
  stepLabel,
  description,
  submitLabel = "Continue →",
  exitHref,
  status,
  onEdit,
}: PersonalInformationFormProps) {
  const {
    control,
    register,
    handleSubmit,
    reset,
    getValues,
    formState: { errors },
  } = useForm<PersonalInfoForm>({
    resolver: zodResolver(personalInfoSchema),
    defaultValues: fromApi(initialValues),
    // Nothing is checked until the person asks to continue; after that each
    // field re-checks as it is edited, so a message goes once it is answered.
    mode: "onSubmit",
    reValidateMode: "onChange",
    // The cursor is placed by hand below, so the field is scrolled to the
    // middle of the screen rather than jumped to.
    shouldFocusError: false,
  });

  // Whenever the caller hands in different answers, the form shows them. An
  // embedded form gets its own edits echoed back on every keystroke; those
  // already match, so they are left alone and the cursor stays put.
  useEffect(() => {
    const next = fromApi(initialValues);
    if (JSON.stringify(next) !== JSON.stringify(getValues())) reset(next);
  }, [initialValues, reset, getValues]);

  // Edits go to the caller as they happen: as a nudge (onEdit) and, for an
  // embedded form, as the field and its new value (onFieldChange).
  const handleChange = (event: React.FormEvent<HTMLFormElement>) => {
    onEdit?.();
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    if (onFieldChange && target.name) onFieldChange(target.name, target.value);
  };

  /* VALIDATE -> EXTRACT -> hand to the caller ------------------------------ */
  const onContinue = handleSubmit(
    (values) => onSubmit?.(toPayload(values)),
    (fieldErrors) => focusFirstError(Object.keys(fieldErrors)),
  );

  // Both the nationality and the address country write this one answer, so the
  // selects are driven by its value rather than by the DOM, to stay in step.
  const nationality = useWatch({ control, name: "nationality" });

  const marriageDate = useWatch({ control, name: "marriageDate" });
  const daysToWedding = daysUntil(marriageDate);
  const showTimelineWarning =
    daysToWedding !== null && daysToWedding >= 0 && daysToWedding < WEDDING_NOTICE_DAYS;

  const summary = errorSummary(Object.keys(errors).length);
  // A development aid only, so it is read rather than subscribed to: it
  // refreshes whenever the form re-renders.
  const livePayload = SHOW_PAYLOAD_PREVIEW ? toPayload(getValues()) : null;

  return (
    <div className={embedded ? "" : "min-h-full bg-[#F8FAFC] px-4 py-8 sm:px-8 lg:px-12"}>
      <div className={embedded ? "" : "mx-auto max-w-5xl"}>
        <header className="mb-7 flex items-start justify-between gap-6">
          <div>
            {stepLabel && (
              <div className="mb-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-50 to-purple-50 px-3 py-1 text-[11.5px] font-semibold text-indigo-700 border border-indigo-100/90 shadow-2xs">
                  {stepLabel}
                </span>
              </div>
            )}

            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F89AA8] via-[#E28691] to-[#C0374F] text-white shadow-md shadow-slate-900/10 ring-1 ring-white/30 ring-inset">
                <UserRound className="h-5.5 w-5.5 text-white stroke-[2.2] drop-shadow-xs" />
              </div>
              <h1 className="text-2xl sm:text-[27px] font-bold tracking-tight text-slate-900">
                {title}
              </h1>
            </div>

            <p className="mt-2 pl-[58px] max-w-2xl text-[13.5px] leading-relaxed text-[#64748B]">
              {description}
            </p>
          </div>

          <HeaderIllustration />
        </header>

        {/* Every input and select bubbles its change up here, so the caller hears about edits (not resets). */}
        <form onSubmit={onContinue} onChange={handleChange} noValidate className="space-y-6">
          {/* A disabled fieldset disables every control inside it, for read-only views. */}
          <fieldset disabled={readOnly} className="m-0 min-w-0 space-y-6 border-0 p-0">
          {/* ------------------------- Personal details ------------------------ */}
          <Section
            icon={<UserRound className="h-5.5 w-5.5 text-white stroke-[2.2]" />}
            iconClass="from-emerald-400 via-emerald-500 to-teal-600 shadow-md shadow-emerald-500/25"
            title="Personal details"
            description="Enter your full legal name and basic information."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field id="firstName" label="Legal first name" required error={errors.firstName?.message}>
                <input
                  type="text"
                  id="firstName"
                  required
                  autoComplete="given-name"
                  placeholder="First name"
                  className={inputClass(!!errors.firstName)}
                  {...register("firstName")}
                />
              </Field>

              <Field id="middleName" label="Middle name(s) (optional)" error={errors.middleName?.message}>
                <input
                  type="text"
                  id="middleName"
                  autoComplete="additional-name"
                  placeholder="Middle name(s)"
                  className={inputClass(!!errors.middleName)}
                  {...register("middleName")}
                />
              </Field>

              <Field id="lastName" label="Legal last name" required error={errors.lastName?.message}>
                <input
                  type="text"
                  id="lastName"
                  required
                  autoComplete="family-name"
                  placeholder="Last name"
                  className={inputClass(!!errors.lastName)}
                  {...register("lastName")}
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field id="dateOfBirth" label="Date of birth" required error={errors.dateOfBirth?.message}>
                <input
                  type="date"
                  id="dateOfBirth"
                  required
                  className={inputClass(!!errors.dateOfBirth)}
                  {...register("dateOfBirth")}
                />
              </Field>

              <Field id="nationality" label="Nationality" required error={errors.nationality?.message}>
                <select
                  id="nationality"
                  required
                  className={inputClass(!!errors.nationality)}
                  {...register("nationality")}
                  value={nationality}
                >
                  <option value="">Select country</option>
                  {COUNTRIES.map((country) => (
                    <option key={country.value} value={country.value}>
                      {country.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                id="marriageDate"
                label="Planned wedding date"
                info={TIPS.weddingDate}
                error={errors.marriageDate?.message}
              >
                <input
                  type="date"
                  id="marriageDate"
                  className={inputClass(!!errors.marriageDate)}
                  {...register("marriageDate")}
                />
                {showTimelineWarning && (
                  <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-800 leading-relaxed">
                    <strong>Timeline guidance:</strong> Prenuptial agreements are generally
                    strongest when completed well before the wedding. If your wedding is less
                    than 28 days away, your solicitor will discuss any potential implications
                    with you.
                  </p>
                )}
              </Field>

              <Field
                id="currentProfession"
                label="Current profession / occupation"
                info={TIPS.profession}
                error={errors.currentProfession?.message}
              >
                <input
                  type="text"
                  id="currentProfession"
                  autoComplete="organization-title"
                  placeholder="Primary job title"
                  className={inputClass(!!errors.currentProfession)}
                  {...register("currentProfession")}
                />
              </Field>
            </div>
          </Section>

          {/* ---------------------- Language and residency --------------------- */}
          <Section
            icon={<Globe className="h-5.5 w-5.5 text-white stroke-[2.2]" />}
            iconClass="from-amber-400 via-orange-500 to-amber-600 shadow-md shadow-orange-500/25"
            title="Language and residency"
            description="Let us know about your language proficiency and where you live."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                id="languageFluency"
                label="English language proficiency"
                required
                info={TIPS.english}
                error={errors.languageFluency?.message}
              >
                <select
                  id="languageFluency"
                  required
                  className={inputClass(!!errors.languageFluency)}
                  {...register("languageFluency")}
                >
                  <option value="">Select option</option>
                  {ENGLISH_LEVELS.map((level) => (
                    <option key={level.value} value={level.value}>
                      {level.label}
                    </option>
                  ))}
                </select>
              </Field>

              <Field
                id="domicileStatus"
                label="Domicile & residency"
                required
                info={TIPS.domicile}
                error={errors.domicileStatus?.message}
              >
                <input
                  type="text"
                  id="domicileStatus"
                  required
                  maxLength={100}
                  placeholder="Country of domicile and current residence"
                  className={inputClass(!!errors.domicileStatus)}
                  {...register("domicileStatus")}
                />
              </Field>
            </div>
          </Section>

          {/* ---------------------------- Home address ------------------------- */}
          <Section
            icon={<Home className="h-5.5 w-5.5 text-white stroke-[2.2]" />}
            iconClass="from-blue-400 via-blue-500 to-indigo-600 shadow-md shadow-blue-500/25"
            title="Home address"
            description="Enter your current residential address."
            info={TIPS.address}
            gap="tight"
          >
            <Field id="street1" label="Address line 1" error={errors.street1?.message}>
              <input
                type="text"
                id="street1"
                autoComplete="address-line1"
                placeholder="Street address line 1"
                className={inputClass(!!errors.street1)}
                {...register("street1")}
              />
            </Field>

            <Field id="county" label="Address line 2 (optional)" error={errors.county?.message}>
              <input
                type="text"
                id="county"
                autoComplete="address-line2"
                placeholder="Apartment, suite, unit, etc."
                className={inputClass(!!errors.county)}
                {...register("county")}
              />
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field id="city" label="Town or city" error={errors.city?.message}>
                <input
                  type="text"
                  id="city"
                  autoComplete="address-level2"
                  placeholder="Town or city"
                  className={inputClass(!!errors.city)}
                  {...register("city")}
                />
              </Field>

              <Field id="postcode" label="Postcode" error={errors.postcode?.message}>
                <input
                  type="text"
                  id="postcode"
                  autoComplete="postal-code"
                  placeholder="Postcode"
                  className={inputClass(!!errors.postcode)}
                  {...register("postcode")}
                />
              </Field>

              {/* The same answer as Nationality above, shown as the address country. */}
              <Field id="country" label="Country" required error={errors.nationality?.message}>
                <select
                  id="country"
                  className={inputClass(!!errors.nationality)}
                  {...register("nationality")}
                  value={nationality || DEFAULT_COUNTRY}
                >
                  {COUNTRIES.map((country) => (
                    <option key={country.value} value={country.value}>
                      {country.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </Section>

          </fieldset>

          {/* ------------------------------ Footer ----------------------------- */}
          {/* Only when the form saves itself; an embedded form uses its parent's save. */}
          {onSubmit && (
          <footer className="mt-8 flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between border-t border-slate-200/80">
            {exitHref ? (
              <Link
                href={exitHref}
                className="text-[13.5px] font-semibold text-[#5B4DF5] transition hover:text-[#4338CA] text-left cursor-pointer"
              >
                Save and exit
              </Link>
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

              {exitHref && (
                <Link
                  href={exitHref}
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
                {isSaving ? "Saving..." : submitLabel}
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
