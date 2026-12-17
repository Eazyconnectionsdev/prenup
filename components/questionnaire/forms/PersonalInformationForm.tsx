"use client";

/**
 * components/questionnaire/forms/PersonalInformationForm.tsx
 *
 * The Personal Information form, shared by every place that edits it:
 *   - the couple's questionnaire   (app/(root)/(routes)/dashboard/personal-info)
 *   - the partner's read-only view (app/(root)/(routes)/dashboard/partner-personal-info)
 *   - the case manager / lawyer Update case pages
 *
 * The form owns its fields, wording, validation, the planned-wedding timing
 * checks and the payload it produces. The page that renders it decides where
 * the answers come from and what happens on submit, through the props below.
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSelector } from "react-redux";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  BadgeCheck,
  Globe,
  Home,
  Loader2,
  Phone,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import type { RootState } from "@/store/store";
import { DownwardSelect, Tooltip } from "@/components/questionnaire/QuestionnaireUI";
import { CeremonyBlockedModal } from "@/components/questionnaire/CeremonyBlockedModal";
import {
  CEREMONY_ACK_TEXT,
  ceremonyTimingStatus,
  daysUntilCeremony,
} from "@/lib/ceremonyTiming";
import { COUNTRIES } from "@/lib/countries";

/* -------------------------------------------------------------------------- */
/*  Wording                                                                    */
/* -------------------------------------------------------------------------- */

const WEDDING_DATE_TOOLTIP =
  "Please enter the planned date of your wedding or civil partnership registration. This date helps us assess whether there is sufficient time for both parties to complete financial disclosure, obtain independent legal advice, review and agree the terms, and sign the agreement well in advance of the ceremony.\n\n" +
  "If your date has not yet been confirmed, please enter your best estimate and update it when known.";

const ADDRESS_TOOLTIP =
  "Please provide your primary residential address. This is required for identification and legal jurisdiction purposes.";

const PROFESSION_PLACEHOLDER = "e.g., Software Engineer, Teacher, Homemaker, Retired, Student";
const PROFESSION_TOOLTIP =
  "Solicitors require your current occupation or employment status (including if you are a homemaker, student, or retired) for identity checks and to assess future earning capacity.";

const LANGUAGE_OPTIONS = [
  { value: "Yes", label: "Yes, I am fully fluent in English" },
  { value: "No", label: "No, I require language assistance" },
];
const LANGUAGE_NOTE =
  "Your solicitor will be notified. Additional charges will apply for arranging an interpreter or translation.";
const LANGUAGE_TOOLTIP =
  "If English is not your first language, your solicitor may recommend independent translation assistance before signing any legal documents.";

const DOMICILE_QUESTION = "Are you currently living and domiciled in the UK?";
const DOMICILE_DETAIL_LABEL = "Please state your country of current residence and domicile";
const DOMICILE_DETAIL_PLACEHOLDER = "e.g., Living in UK, domiciled in India";
const DOMICILE_TOOLTIP =
  "Your domicile and country of residence may affect which courts have jurisdiction over your agreement. For example, you may live abroad while remaining domiciled in England or Wales.";

/** Set to true while developing to see the extracted payload under the form. */
const SHOW_PAYLOAD_PREVIEW = false;

/* -------------------------------------------------------------------------- */
/*  Validation                                                                 */
/* -------------------------------------------------------------------------- */

const isRealDate = (value: string) => !Number.isNaN(new Date(value).getTime());

/** A date whose year has been typed in full, not one still being typed. */
const isWholeYear = (value: string) => Number(value?.slice(0, 4)) >= 1900;

export const personalInfoSchema = z
  .object({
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
    currentProfession: z
      .string()
      .trim()
      .min(1, "Current profession / occupation is required")
      .max(120, "This answer is too long"),
    marriageDate: z
      .string()
      .trim()
      .min(1, "Planned wedding / civil partnership date is required")
      .refine(isRealDate, "Enter a valid planned wedding date"),
    ceremonyTimingAcknowledged: z.boolean(),
    email: z.string().trim().max(254, "This answer is too long"),
    mobilePhone: z
      .string()
      .trim()
      .min(1, "Mobile telephone number is required")
      .refine((value) => /^\+?[\d\s()-]{7,}$/.test(value), "Enter a valid mobile telephone number"),
    languageFluency: z.string().trim().min(1, "Select your English language proficiency"),
    requiredLanguage: z.string().trim().max(80, "This answer is too long"),
    ukDomiciled: z
      .string()
      .trim()
      .min(1, "Select whether you live and are domiciled in the UK"),
    domicileStatus: z.string().trim().max(160, "This answer is too long"),
    street1: z.string().trim().min(1, "Address line 1 is required").max(160, "This answer is too long"),
    street2: z.string().trim().max(160, "This answer is too long"),
    city: z.string().trim().min(1, "Town or city is required").max(80, "This answer is too long"),
    postcode: z.string().trim().min(1, "Postcode is required").max(16, "This answer is too long"),
    country: z.string().trim().min(1, "Select your country"),
  })
  .superRefine((values, ctx) => {
    // Each "No" opens a follow-up that has to be answered.
    if (values.languageFluency === "No" && !values.requiredLanguage.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["requiredLanguage"],
        message: "Tell us which language you require",
      });
    }
    if (values.ukDomiciled === "No" && !values.domicileStatus.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["domicileStatus"],
        message: "State your country of current residence and domicile",
      });
    }
    // 29-35 days away: allowed only once the timing risk is acknowledged.
    // (28 days or fewer is stopped before validation, with its own pop-up.)
    if (
      ceremonyTimingStatus(values.marriageDate) === "TIGHT_TIMELINE_ACK" &&
      !values.ceremonyTimingAcknowledged
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["ceremonyTimingAcknowledged"],
        message: "Tick the acknowledgement to continue with this date",
      });
    }
  })
  .superRefine((values, ctx) => {
    // The agreement is between adults, and nobody is born tomorrow.
    const dob = new Date(values.dateOfBirth);
    if (Number.isNaN(dob.getTime())) return;

    const now = new Date();
    let age = now.getFullYear() - dob.getFullYear();
    const monthDiff = now.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) age -= 1;

    if (dob.getTime() > now.getTime()) {
      ctx.addIssue({
        code: "custom",
        path: ["dateOfBirth"],
        message: "Date of birth cannot be in the future",
      });
    } else if (age < 18) {
      ctx.addIssue({
        code: "custom",
        path: ["dateOfBirth"],
        message: "Parties must be at least 18 years of age",
      });
    }
  });

export type PersonalInfoForm = z.infer<typeof personalInfoSchema>;

/* -------------------------------------------------------------------------- */
/*  Data extraction: API section  <->  form values                             */
/* -------------------------------------------------------------------------- */

/** A saved answer, as text an input can hold. */
const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));

/** A saved date, trimmed to the yyyy-mm-dd an `<input type="date">` accepts. */
const dateText = (value: unknown) => text(value).slice(0, 10);

/**
 * `myInformation.personalInformation` -> the form values. Address line 2 used to
 * be stored as `county`; that is read as a fallback. The account email is used
 * only while the section has none saved yet.
 */
export function fromApi(
  saved: Record<string, unknown> | undefined,
  fallbackEmail = "",
): PersonalInfoForm {
  return {
    firstName: text(saved?.firstName),
    middleName: text(saved?.middleName),
    lastName: text(saved?.lastName),
    dateOfBirth: dateText(saved?.dateOfBirth),
    nationality: text(saved?.nationality),
    currentProfession: text(saved?.currentProfession),
    marriageDate: dateText(saved?.marriageDate),
    ceremonyTimingAcknowledged: saved?.ceremonyTimingAcknowledged === true,
    email: text(saved?.email) || fallbackEmail,
    mobilePhone: text(saved?.mobilePhone),
    languageFluency: text(saved?.languageFluency),
    requiredLanguage: text(saved?.requiredLanguage),
    ukDomiciled: text(saved?.ukDomiciled),
    domicileStatus: text(saved?.domicileStatus),
    street1: text(saved?.street1),
    street2: text(saved?.street2) || text(saved?.county),
    city: text(saved?.city),
    postcode: text(saved?.postcode),
    country: text(saved?.country),
  };
}

/**
 * The form values -> the body posted to the questionnaire endpoint. The
 * language and domicile follow-ups are sent only when their "No" applies.
 */
export function toPayload(values: PersonalInfoForm) {
  return {
    firstName: values.firstName,
    middleName: values.middleName,
    lastName: values.lastName,
    dateOfBirth: values.dateOfBirth,
    nationality: values.nationality,
    currentProfession: values.currentProfession,
    marriageDate: values.marriageDate,
    ceremonyTimingAcknowledged: values.ceremonyTimingAcknowledged,
    email: values.email,
    mobilePhone: values.mobilePhone,
    languageFluency: values.languageFluency,
    requiredLanguage: values.languageFluency === "No" ? values.requiredLanguage : "",
    ukDomiciled: values.ukDomiciled,
    domicileStatus: values.ukDomiciled === "No" ? values.domicileStatus : "",
    street1: values.street1,
    street2: values.street2,
    city: values.city,
    postcode: values.postcode,
    country: values.country,
  };
}

export type PersonalInfoPayload = ReturnType<typeof toPayload>;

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

/** One labelled field: the label with its tooltip, the control, and its message. */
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
  children,
}: {
  icon: React.ReactNode;
  iconClass: string;
  title: string;
  description: string;
  info?: string;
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
      <div className="space-y-5">{children}</div>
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
/*  Helpers                                                                    */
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

/* -------------------------------------------------------------------------- */
/*  Form                                                                       */
/* -------------------------------------------------------------------------- */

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
  submitLabel = "Save & Continue →",
  exitHref,
  status,
  onEdit,
}: PersonalInformationFormProps) {
  // The signed-in account's email is offered only until the section has one saved.
  const accountEmail = useSelector((state: RootState) => state.auth.user?.email ?? "");
  const [blockedOpen, setBlockedOpen] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    reset,
    getValues,
    setValue,
    formState: { errors, submitCount },
  } = useForm<PersonalInfoForm>({
    resolver: zodResolver(personalInfoSchema),
    defaultValues: fromApi(initialValues, readOnly ? "" : accountEmail),
    // Nothing is checked until the person asks to continue; after that each
    // field re-checks as it is edited, so a message goes once it is answered.
    mode: "onSubmit",
    reValidateMode: "onChange",
    shouldFocusError: false,
  });

  // Whenever the caller hands in different answers, the form shows them.
  useEffect(() => {
    const next = fromApi(initialValues, readOnly ? "" : accountEmail);
    if (JSON.stringify(next) !== JSON.stringify(getValues())) reset(next);
  }, [initialValues, accountEmail, readOnly, reset, getValues]);

  // Edits go to the caller as they happen.
  const handleChange = (event: React.FormEvent<HTMLFormElement>) => {
    onEdit?.();
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    if (onFieldChange && target.name) onFieldChange(target.name, target.value);
  };

  // A new wedding date needs its own acknowledgement; a date inside 28 days
  // opens the pop-up once the year has been typed in full.
  const marriageDateField = register("marriageDate", {
    onChange: (event) => {
      setValue("ceremonyTimingAcknowledged", false);
      const value = String(event.target.value ?? "");
      if (isWholeYear(value) && ceremonyTimingStatus(value) === "UNDER_28_DAYS_BLOCKED") {
        setBlockedOpen(true);
      }
    },
  });

  /* VALIDATE -> EXTRACT -> hand to the caller ------------------------------ */
  const onValid = handleSubmit(
    (values) => onSubmit?.(toPayload(values)),
    (fieldErrors) => focusFirstError(Object.keys(fieldErrors)),
  );

  // Inside the 28-day window the details cannot be saved online at all; the
  // pop-up explains why and comes back on every attempt.
  const onContinue = (event: React.FormEvent<HTMLFormElement>) => {
    if (ceremonyTimingStatus(getValues("marriageDate")) === "UNDER_28_DAYS_BLOCKED") {
      event.preventDefault();
      setBlockedOpen(true);
      return;
    }
    void onValid(event);
  };

  // Watched values drive the follow-up questions and the timing messages.
  const marriageDate = useWatch({ control, name: "marriageDate" });
  const nationality = useWatch({ control, name: "nationality" });
  const languageFluency = useWatch({ control, name: "languageFluency" });
  const ukDomiciled = useWatch({ control, name: "ukDomiciled" });
  const country = useWatch({ control, name: "country" });
  const updateSelect = (field: "nationality" | "languageFluency" | "ukDomiciled" | "country", value: string) => {
    setValue(field, value, {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: submitCount > 0,
    });
    onEdit?.();
    onFieldChange?.(field, value);
  };
  const timing = isWholeYear(marriageDate) ? ceremonyTimingStatus(marriageDate) : null;
  const daysLeft = daysUntilCeremony(marriageDate);

  const summary = errorSummary(Object.keys(errors).length);
  // A development aid only, so it is read rather than subscribed to.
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

        {/* Every input and select bubbles its change up here, so the caller hears about edits. */}
        <form onSubmit={onContinue} onChange={handleChange} noValidate className="space-y-6">
          {/* A disabled fieldset disables every control inside it, for read-only views. */}
          {/* Read-only while the partner reviews or edits (submitDisabled). */}
          <fieldset disabled={readOnly || submitDisabled} className="m-0 min-w-0 space-y-6 border-0 p-0">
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
                  <DownwardSelect
                    id="nationality"
                    name="nationality"
                    value={nationality ?? ""}
                    onChange={(next) => updateSelect("nationality", next)}
                    options={COUNTRIES}
                    placeholder="Select country"
                    hasError={!!errors.nationality}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <Field
                    id="marriageDate"
                    label="Planned wedding / civil partnership date"
                    required
                    info={WEDDING_DATE_TOOLTIP}
                    error={errors.marriageDate?.message}
                  >
                    <input
                      type="date"
                      id="marriageDate"
                      required
                      className={inputClass(!!errors.marriageDate)}
                      {...marriageDateField}
                    />
                    {daysLeft !== null && daysLeft >= 0 && !errors.marriageDate && (
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        {daysLeft === 1 ? "1 day" : `${daysLeft} days`} until the ceremony
                      </p>
                    )}
                  </Field>
                </div>

                <Field
                  id="currentProfession"
                  label="Current profession / occupation"
                  required
                  info={PROFESSION_TOOLTIP}
                  error={errors.currentProfession?.message}
                >
                  <input
                    type="text"
                    id="currentProfession"
                    required
                    autoComplete="organization-title"
                    placeholder={PROFESSION_PLACEHOLDER}
                    className={inputClass(!!errors.currentProfession)}
                    {...register("currentProfession")}
                  />
                </Field>
              </div>

              {/* 29-35 days: amber warning with a mandatory acknowledgement */}
              {timing === "TIGHT_TIMELINE_ACK" && (
                <div
                  data-error-path="ceremonyTimingAcknowledged"
                  className={`rounded-xl border p-4 text-[12.5px] leading-relaxed ${errors.ceremonyTimingAcknowledged
                    ? "border-rose-300 bg-rose-50/60"
                    : "border-amber-200 bg-amber-50/80"
                    }`}
                >
                  <p className="flex items-start gap-2 font-semibold text-amber-900">
                    <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    Your ceremony is {daysLeft} days away. This is a tight timeline for preparing
                    your agreement.
                  </p>
                  <label
                    htmlFor="ceremonyTimingAcknowledged"
                    className="mt-3 flex cursor-pointer items-start gap-3 text-amber-950"
                  >
                    <input
                      id="ceremonyTimingAcknowledged"
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-indigo-600"
                      {...register("ceremonyTimingAcknowledged")}
                    />
                    <span>
                      {CEREMONY_ACK_TEXT}
                      <span className="ml-1 font-bold text-red-500">*</span>
                    </span>
                  </label>
                  {errors.ceremonyTimingAcknowledged && (
                    <p className="mt-2 text-[11px] font-medium text-red-500">
                      {errors.ceremonyTimingAcknowledged.message}
                    </p>
                  )}
                </div>
              )}

              {/* 28 days or fewer: blocked; the pop-up explains */}
              {timing === "UNDER_28_DAYS_BLOCKED" && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-4 text-[12.5px] leading-relaxed text-rose-800">
                  <p className="font-semibold">
                    Your planned wedding or civil partnership date is within 28 days.
                  </p>
                  <p className="mt-1">
                    We cannot proceed with our standard online prenup process for this date, so
                    these details cannot be saved.{" "}
                    <button
                      type="button"
                      onClick={() => setBlockedOpen(true)}
                      className="font-semibold underline underline-offset-2 hover:text-rose-950"
                    >
                      What happens next?
                    </button>
                  </p>
                </div>
              )}
            </Section>

            {/* ------------------------- Contact details ------------------------- */}
            <Section
              icon={<Phone className="h-5.5 w-5.5 text-white stroke-[2.2]" />}
              iconClass="from-violet-400 via-violet-500 to-purple-600 shadow-md shadow-violet-500/25"
              title="Contact details"
              description="Please provide your basic contact details."
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="email"
                    className="mb-2 flex items-center gap-2 text-[13.5px] font-bold text-slate-900 leading-none"
                  >
                    Email address
                    {getValues("email") && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                        <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Verified
                      </span>
                    )}
                  </label>
                  <input
                    id="email"
                    type="email"
                    readOnly
                    className={`${inputClass(false)} cursor-not-allowed bg-slate-50 text-slate-600`}
                    {...register("email")}
                  />
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Your registered account email.
                  </p>
                </div>
                <Field id="mobilePhone" label="Mobile / Telephone number" required error={errors.mobilePhone?.message}>
                  <input
                    type="tel"
                    id="mobilePhone"
                    required
                    autoComplete="tel"
                    placeholder="e.g., 07700 900123"
                    className={inputClass(!!errors.mobilePhone)}
                    {...register("mobilePhone")}
                  />
                </Field>
              </div>
            </Section>

            {/* --------------------- Language and residency ---------------------- */}
            <Section
              icon={<Globe className="h-5.5 w-5.5 text-white stroke-[2.2]" />}
              iconClass="from-amber-400 via-orange-500 to-amber-600 shadow-md shadow-orange-500/25"
              title="Language and residency"
              description="Let us know about your language proficiency and where you live."
            >
              <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
                <div>
                  <Field
                    id="languageFluency"
                    label="English language proficiency"
                    required
                    info={LANGUAGE_TOOLTIP}
                    error={errors.languageFluency?.message}
                  >
                    <DownwardSelect
                      id="languageFluency"
                      name="languageFluency"
                      value={languageFluency ?? ""}
                      onChange={(next) => updateSelect("languageFluency", next)}
                      options={LANGUAGE_OPTIONS}
                      placeholder="Select option"
                      hasError={!!errors.languageFluency}
                    />
                  </Field>
                  {languageFluency === "No" && (
                    <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4">
                      <Field
                        id="requiredLanguage"
                        label="Which language do you require?"
                        required
                        error={errors.requiredLanguage?.message}
                      >
                        <input
                          type="text"
                          id="requiredLanguage"
                          required
                          maxLength={80}
                          placeholder="e.g., Tamil, Hindi, Polish, French"
                          className={inputClass(!!errors.requiredLanguage)}
                          {...register("requiredLanguage")}
                        />
                      </Field>
                      <p className="mt-2 text-[12px] leading-relaxed text-amber-900">
                        <strong>Note:</strong> {LANGUAGE_NOTE}
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <Field
                    id="ukDomiciled"
                    label={DOMICILE_QUESTION}
                    required
                    info={DOMICILE_TOOLTIP}
                    error={errors.ukDomiciled?.message}
                  >
                    <DownwardSelect
                      id="ukDomiciled"
                      name="ukDomiciled"
                      value={ukDomiciled ?? ""}
                      onChange={(next) => updateSelect("ukDomiciled", next)}
                      options={[
                        { value: "Yes", label: "Yes" },
                        { value: "No", label: "No" },
                      ]}
                      placeholder="Select option"
                      hasError={!!errors.ukDomiciled}
                    />
                  </Field>
                  {ukDomiciled === "No" && (
                    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                      <Field
                        id="domicileStatus"
                        label={DOMICILE_DETAIL_LABEL}
                        required
                        error={errors.domicileStatus?.message}
                      >
                        <input
                          type="text"
                          id="domicileStatus"
                          required
                          maxLength={160}
                          placeholder={DOMICILE_DETAIL_PLACEHOLDER}
                          className={inputClass(!!errors.domicileStatus)}
                          {...register("domicileStatus")}
                        />
                      </Field>
                    </div>
                  )}
                </div>
              </div>
            </Section>

            {/* ------------------------- Home address ---------------------------- */}
            <Section
              icon={<Home className="h-5.5 w-5.5 text-white stroke-[2.2]" />}
              iconClass="from-blue-400 via-blue-500 to-indigo-600 shadow-md shadow-blue-500/25"
              title="Home address"
              description="Enter your current residential address."
              info={ADDRESS_TOOLTIP}
            >
              <Field id="street1" label="Address line 1" required error={errors.street1?.message}>
                <input
                  type="text"
                  id="street1"
                  required
                  autoComplete="address-line1"
                  placeholder="Street address line 1"
                  className={inputClass(!!errors.street1)}
                  {...register("street1")}
                />
              </Field>
              <Field id="street2" label="Address line 2 (optional)" error={errors.street2?.message}>
                <input
                  type="text"
                  id="street2"
                  autoComplete="address-line2"
                  placeholder="Apartment, suite, unit, etc."
                  className={inputClass(!!errors.street2)}
                  {...register("street2")}
                />
              </Field>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Field id="city" label="Town or city" required error={errors.city?.message}>
                  <input
                    type="text"
                    id="city"
                    required
                    autoComplete="address-level2"
                    placeholder="Town or city"
                    className={inputClass(!!errors.city)}
                    {...register("city")}
                  />
                </Field>
                <Field id="postcode" label="Postcode" required error={errors.postcode?.message}>
                  <input
                    type="text"
                    id="postcode"
                    required
                    autoComplete="postal-code"
                    placeholder="Postcode"
                    className={inputClass(!!errors.postcode)}
                    {...register("postcode")}
                  />
                </Field>
                <Field id="country" label="Country" required error={errors.country?.message}>
                  <DownwardSelect
                    id="country"
                    name="country"
                    value={country ?? ""}
                    onChange={(next) => updateSelect("country", next)}
                    options={COUNTRIES}
                    placeholder="Select country"
                    hasError={!!errors.country}
                  />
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
                  className="inline-flex h-[42px] w-fit items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-[#5B4DF5] hover:from-indigo-700 hover:to-[#4E3EEA] px-6 text-[13.5px] font-semibold text-white shadow-md shadow-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/30 transition-all focus:outline-none focus:ring-2 focus:ring-[#5B4DF5]/30 cursor-pointer"
                >
                  Save &amp; Exit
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
                    className="inline-flex h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 text-[13.5px] font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </Link>
                )}

                <button
                  type="submit"
                  disabled={isSaving || submitDisabled}
                  className="inline-flex h-[42px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-[#5B4DF5] hover:from-indigo-700 hover:to-[#4E3EEA] px-7 text-[13.5px] font-semibold text-white shadow-md transition disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isSaving ? "Saving..." : submitLabel}
                </button>
              </div>
            </footer>
          )}
        </form>

        <CeremonyBlockedModal open={blockedOpen} onClose={() => setBlockedOpen(false)} />

        {livePayload && (
          <pre className="mt-8 overflow-auto rounded-xl bg-slate-900 p-4 text-xs text-emerald-300">
            {JSON.stringify(livePayload, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}
