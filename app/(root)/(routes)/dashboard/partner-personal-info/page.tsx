"use client";

/**
 * app/(root)/(routes)/dashboard/partner-personal-info/page.tsx
 *
 * The partner's Personal Information, read-only.
 *
 * DATA FLOW
 *   1. LOAD   useQuestionnaire({ source: "partner" })
 *             -> GET /cases/{caseId}/section/{the other partner's section}
 *             -> fromApi() -> useState
 *   2. SHOW   the same three cards as the editable form, every control disabled
 *
 * There is nothing to validate or save here, so this page has no schema and no
 * submit: it reads the shape of the answers from the editable form next door.
 *
 * The one exception is the partner who sent the case back for changes -- they
 * edit their partner's answers in the real form, so they get that instead.
 */

import React, { useState } from "react";
import { Globe, Home, Loader2, UserRound } from "lucide-react";
import type { z } from "zod";
import { useQuestionnaire } from "@/components/questionnaire/useQuestionnaire";
import { EditingPartnerProvider } from "@/components/questionnaire/EditingPartnerContext";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import OwnForm, { personalInfoSchema } from "../personal-info/page";

/* -------------------------------------------------------------------------- */
/*  Form shape                                                                 */
/* -------------------------------------------------------------------------- */

type PersonalInfoForm = z.infer<typeof personalInfoSchema>;

const COUNTRIES = [
  { value: "GB", label: "United Kingdom" },
  { value: "US", label: "United States" },
  { value: "CA", label: "Canada" },
  { value: "AU", label: "Australia" },
  { value: "IE", label: "Ireland" },
];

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
/*  Data extraction: API section -> the values shown                           */
/* -------------------------------------------------------------------------- */

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
const dateText = (value: unknown) => text(value).slice(0, 10);

function fromApi(saved: Record<string, unknown> | undefined): PersonalInfoForm {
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

/* -------------------------------------------------------------------------- */
/*  Small UI building blocks                                                   */
/* -------------------------------------------------------------------------- */

/** The answers are shown in the same boxes as the form, but not editable. */
const readOnlyClass =
  "w-full rounded-xl border border-slate-200 bg-[#FBFBFE] px-4 py-3 text-[13.5px] font-medium text-slate-900 transition-all duration-200 placeholder:text-slate-400 outline-none disabled:cursor-not-allowed disabled:opacity-70 min-h-[46px] h-[46px]";

/** The card badge colours, cycling green, orange, blue. */
const SECTION_BADGES = [
  "from-emerald-400 via-emerald-500 to-teal-600 shadow-[0_8px_20px_rgba(16,185,129,0.30)]",
  "from-amber-400 via-orange-500 to-amber-600 shadow-[0_8px_20px_rgba(245,158,11,0.30)]",
  "from-blue-400 via-blue-500 to-indigo-600 shadow-[0_8px_20px_rgba(37,99,235,0.30)]",
];

/** One section of the page, boxed into its own card. */
function Section({
  icon,
  colorIndex,
  title,
  subtitle,
  gap = "normal",
  children,
}: {
  icon: React.ReactNode;
  colorIndex: number;
  title: string;
  subtitle: string;
  gap?: "normal" | "tight";
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_24px_rgba(99,102,241,0.06)] hover:border-slate-300/90 transition-all duration-300">
      <div className="mb-5 flex items-start gap-3.5">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${
            SECTION_BADGES[colorIndex % SECTION_BADGES.length]
          } text-white shadow-md ring-1 ring-white/20 ring-inset [&>svg]:h-5.5 [&>svg]:w-5.5 [&>svg]:stroke-[2.2] [&>svg]:text-white [&>svg]:drop-shadow-xs`}
        >
          {icon}
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-base sm:text-[17px] font-bold text-slate-900 tracking-tight">
            {title}
          </h2>
          <p className="mt-0.5 text-[12.5px] sm:text-[13px] text-slate-500 leading-relaxed">
            {subtitle}
          </p>
        </div>
      </div>
      <div className="[&>*:last-child]:mb-0">
        <div className={gap === "tight" ? "space-y-4" : "space-y-5"}>{children}</div>
      </div>
    </section>
  );
}

/** The label above one answer. */
function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-2 block text-[13.5px] font-bold text-slate-900">{children}</div>
  );
}

/** One answer, shown as a disabled box. */
function ReadText({
  value,
  placeholder,
  type = "text",
}: {
  value: string;
  placeholder?: string;
  type?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      placeholder={placeholder}
      disabled
      readOnly
      className={readOnlyClass}
    />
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
/*  The read-only view                                                         */
/* -------------------------------------------------------------------------- */

function PartnerPersonalInfoView() {
  const [values, setValues] = useState<PersonalInfoForm>(EMPTY_FORM);

  const { isLoading } = useQuestionnaire({
    step: "personal-info",
    source: "partner",
    onLoad: (section) => {
      if (section?.personalInformation) setValues(fromApi(section.personalInformation));
    },
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm font-medium text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
        Loading your information...
      </div>
    );
  }

  return (
    <div className="min-h-full bg-[#F8FAFC] px-4 py-8 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-5xl">
        {/* ------------------------------ Header ------------------------------ */}
        <header className="mb-7 flex items-start justify-between gap-6">
          <div>
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F89AA8] via-[#E28691] to-[#C0374F] text-white shadow-md shadow-slate-900/10 ring-1 ring-white/30 ring-inset [&>svg]:h-5.5 [&>svg]:w-5.5 [&>svg]:stroke-[2.2] [&>svg]:text-white [&>svg]:drop-shadow-xs">
                <UserRound className="h-5 w-5" />
              </div>
              <h1 className="text-2xl sm:text-[27px] font-bold tracking-tight text-slate-900">
                Partner&apos;s Personal Information
              </h1>
            </div>

            <p className="mt-2 pl-[58px] max-w-2xl text-[13.5px] leading-relaxed text-[#64748B]">
              A read-only view of the personal information your partner has provided.
            </p>
          </div>

          <HeaderIllustration />
        </header>

        <div className="space-y-6">
          {/* ------------------------- Personal details ------------------------ */}
          <Section
            icon={<UserRound className="h-5.5 w-5.5 text-white stroke-[2.2]" />}
            colorIndex={0}
            title="Personal details"
            subtitle="Enter your full legal name and basic information."
          >
            <div>
              <FieldLabel>Full legal name</FieldLabel>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[2fr_1.5fr_2fr]">
                <ReadText value={values.firstName} placeholder="First name" />
                <ReadText value={values.middleName} placeholder="Middle name(s)" />
                <ReadText value={values.lastName} placeholder="Last name" />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel>Date of birth</FieldLabel>
                <ReadText value={values.dateOfBirth} type="date" />
              </div>

              <div>
                <FieldLabel>Nationality</FieldLabel>
                <select value={values.nationality} disabled className={readOnlyClass}>
                  <option value="">Select country</option>
                  {COUNTRIES.map((country) => (
                    <option key={country.value} value={country.value}>
                      {country.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel>Planned wedding date</FieldLabel>
                <ReadText value={values.marriageDate} type="date" />
              </div>

              <div>
                <FieldLabel>Current profession / occupation</FieldLabel>
                <ReadText value={values.currentProfession} placeholder="Primary job title" />
              </div>
            </div>
          </Section>

          {/* ---------------------- Language and residency --------------------- */}
          <Section
            icon={<Globe className="h-5.5 w-5.5 text-white stroke-[2.2]" />}
            colorIndex={1}
            title="Language and residency"
            subtitle="Let us know about your language proficiency and where you live."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel>English language proficiency</FieldLabel>
                <select value={values.languageFluency} disabled className={readOnlyClass}>
                  <option value="">Select option</option>
                  <option value="Yes">Yes, fully fluent in English</option>
                  <option value="No">No, language assistance needed</option>
                </select>
              </div>

              <div>
                <FieldLabel>Domicile &amp; residency</FieldLabel>
                <ReadText
                  value={values.domicileStatus}
                  placeholder="Country of domicile and current residence"
                />
              </div>
            </div>
          </Section>

          {/* ---------------------------- Home address ------------------------- */}
          <Section
            icon={<Home className="h-5.5 w-5.5 text-white stroke-[2.2]" />}
            colorIndex={2}
            title="Home address"
            subtitle="Enter your current residential address."
            gap="tight"
          >
            <div>
              <FieldLabel>Address line 1</FieldLabel>
              <ReadText value={values.street1} placeholder="Street address line 1" />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <FieldLabel>Town or city</FieldLabel>
                <ReadText value={values.city} placeholder="Town or city" />
              </div>
              <div>
                <FieldLabel>County</FieldLabel>
                <ReadText value={values.county} placeholder="County" />
              </div>
              <div>
                <FieldLabel>Postcode</FieldLabel>
                <ReadText value={values.postcode} placeholder="Postcode" />
              </div>
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function PartnerPersonalInfoPage() {
  const { iDisapproved } = useJointSectionStatus();

  // The partner who sent the case back for changes edits their partner's
  // answers in the real form; everyone else sees the read-only view.
  if (iDisapproved) {
    return (
      <EditingPartnerProvider>
        <OwnForm />
      </EditingPartnerProvider>
    );
  }

  return <PartnerPersonalInfoView />;
}
