"use client";

/**
 * app/(root)/(routes)/dashboard/partner-family/page.tsx
 *
 * The partner's Family & Dependents, read-only.
 *
 * DATA FLOW
 *   1. LOAD   useQuestionnaire({ source: "partner" })
 *             -> GET /cases/{caseId}/section/{the other partner's section}
 *             -> fromApi() -> useState
 *   2. SHOW   the same cards as the editable form, with every control disabled
 *
 * There is nothing to validate or save here, so this page has no schema and no
 * submit: it reads the shape of the answers from the editable form next door.
 *
 * The one exception is the partner who sent the case back for changes -- they
 * edit their partner's answers in the real form, so they get that instead.
 */

import React, { useState } from "react";
import { Baby, History, Loader2, PawPrint, UsersRound } from "lucide-react";
import type { z } from "zod";
import { useQuestionnaire } from "@/components/questionnaire/useQuestionnaire";
import { EditingPartnerProvider } from "@/components/questionnaire/EditingPartnerContext";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import {
  PARENTAL_INTENTION_OPTIONS,
  PARENTAL_RELATIONSHIP_OPTIONS,
  PRIOR_MARRIAGE_OPTIONS,
} from "@/components/questionnaire/family";
import OwnForm, { familySchema } from "../family/page";

/* -------------------------------------------------------------------------- */
/*  Form shape                                                                 */
/* -------------------------------------------------------------------------- */

type FamilyForm = z.infer<typeof familySchema>;

const PREVIOUSLY_DIVORCED = "Yes, previously divorced";

const EMPTY_FORM: FamilyForm = {
  priorMarriageStatus: "",
  isLegallySeparated: false,
  hasLivingChildren: "",
  children: [],
  futureParentalIntentions: "",
  hasFamilyPets: "",
};

/* -------------------------------------------------------------------------- */
/*  Data extraction: API section -> the values shown                           */
/* -------------------------------------------------------------------------- */

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
const dateText = (value: unknown) => text(value).slice(0, 10);
const flag = (value: unknown) => value === true;

function fromApi(saved: Record<string, unknown> | undefined): FamilyForm {
  const savedChildren = Array.isArray(saved?.children) ? saved.children : [];

  return {
    priorMarriageStatus: text(saved?.priorMarriageStatus),
    isLegallySeparated: flag(saved?.isLegallySeparated),
    hasLivingChildren: text(saved?.hasLivingChildren),
    children: savedChildren.map((row: Record<string, unknown>, index: number) => ({
      id: text(row?.id) || `child_${index}`,
      fullName: text(row?.fullName),
      dob: dateText(row?.dob),
      parentalRelationship: text(row?.parentalRelationship),
    })),
    futureParentalIntentions: text(saved?.futureParentalIntentions),
    hasFamilyPets: text(saved?.hasFamilyPets),
  };
}

/* -------------------------------------------------------------------------- */
/*  Small UI building blocks                                                   */
/* -------------------------------------------------------------------------- */

/** The answers are shown in the same boxes as the form, but not editable. */
const readOnlyInputClass =
  "w-full rounded-xl border border-slate-200 bg-[#FBFBFE] px-4 py-3 text-[13.5px] font-medium text-slate-900 transition-all duration-200 placeholder:text-slate-400 outline-none disabled:cursor-not-allowed disabled:opacity-70 min-h-[46px] h-[46px]";

/** Every card on this page carries the first badge colour. */
const SECTION_BADGE =
  "from-emerald-400 via-emerald-500 to-teal-600 shadow-[0_8px_20px_rgba(16,185,129,0.30)]";

/** One section of the page, boxed into its own card. */
function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: React.ReactNode;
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
          <h2 className="text-base sm:text-[17px] font-bold text-slate-900 tracking-tight">
            {title}
          </h2>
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

/** One choice, as a card, showing whether the partner picked it. */
function RadioCard({ label, checked }: { label: string; checked: boolean }) {
  return (
    <div
      className={`group relative flex items-center gap-3.5 rounded-xl border p-4 text-left transition-all duration-200 cursor-not-allowed opacity-75 ${
        checked
          ? "border-[#6366F1] bg-[#6366F1]/5 ring-2 ring-[#6366F1]/20 shadow-xs"
          : "border-slate-200 bg-white"
      }`}
    >
      <span
        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200 ${
          checked ? "border-[#6366F1] bg-[#6366F1]" : "border-slate-300 bg-white"
        }`}
      >
        {checked && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
      </span>
      <span
        className={`text-[13.5px] ${
          checked ? "font-bold text-[#4338CA]" : "font-semibold text-slate-900"
        }`}
      >
        {label}
      </span>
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
/*  The read-only view                                                         */
/* -------------------------------------------------------------------------- */

function PartnerFamilyView() {
  const [values, setValues] = useState<FamilyForm>(EMPTY_FORM);

  const { isLoading } = useQuestionnaire({
    step: "family",
    source: "partner",
    onLoad: (section) => {
      if (section?.familyAndDependents) setValues(fromApi(section.familyAndDependents));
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
                <UsersRound className="h-5 w-5" />
              </div>
              <h1 className="text-2xl sm:text-[27px] font-bold tracking-tight text-slate-900">
                Partner&apos;s Family &amp; Dependents
              </h1>
            </div>

            <p className="mt-2 pl-[58px] max-w-2xl text-[13.5px] leading-relaxed text-[#64748B]">
              A read-only view of the family and dependents information your partner has provided.
            </p>
          </div>

          <HeaderIllustration />
        </header>

        <div className="space-y-6">
          {/* ------------------------ Prior marital history -------------------- */}
          <Section icon={<History className="h-5 w-5" />} title="Prior Marital History">
            <QuestionLabel>
              Previously married or in a civil partnership before this relationship?
            </QuestionLabel>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {PRIOR_MARRIAGE_OPTIONS.map((option) => (
                <RadioCard
                  key={option.id}
                  label={option.value}
                  checked={values.priorMarriageStatus === option.value}
                />
              ))}
            </div>

            {values.priorMarriageStatus === PREVIOUSLY_DIVORCED && (
              <div className="mt-4 flex items-center gap-3 rounded-[10px] border border-dashed border-slate-300 bg-slate-50 p-4">
                <input
                  type="checkbox"
                  checked={values.isLegallySeparated}
                  disabled
                  readOnly
                  className="h-[18px] w-[18px] accent-indigo-600"
                />
                <span className="text-[0.9rem] font-semibold text-slate-900">
                  Currently legally separated, and the divorce has not yet been finalised.
                </span>
              </div>
            )}
          </Section>

          {/* ---------------------------- The children ------------------------- */}
          <Section icon={<Baby className="h-5 w-5" />} title="Current Children">
            <QuestionLabel>
              Any children, including biological, adopted, or stepchildren, from this relationship
              or a previous relationship?
            </QuestionLabel>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(["Yes", "No"] as const).map((option) => (
                <RadioCard
                  key={option}
                  label={option}
                  checked={values.hasLivingChildren === option}
                />
              ))}
            </div>

            {values.hasLivingChildren === "Yes" && (
              <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-6">
                <div className="mb-4 text-[0.8rem] font-bold uppercase tracking-wide text-slate-500">
                  Children&apos;s details
                </div>
                {values.children.map((child) => (
                  <div
                    key={child.id}
                    className="mb-3 grid grid-cols-1 items-center gap-3.5 rounded-[10px] border border-slate-200 bg-white p-4 sm:grid-cols-3"
                  >
                    <input
                      type="text"
                      placeholder="Child's full name"
                      value={child.fullName}
                      disabled
                      readOnly
                      className={readOnlyInputClass}
                    />
                    <input
                      type="date"
                      value={child.dob}
                      disabled
                      readOnly
                      className={readOnlyInputClass}
                    />
                    <select
                      value={child.parentalRelationship}
                      disabled
                      className={readOnlyInputClass}
                    >
                      <option value="">Parental relationship</option>
                      {PARENTAL_RELATIONSHIP_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </Section>

          {/* --------------------- Future family plans & pets ------------------ */}
          <Section
            icon={<PawPrint className="h-5 w-5" />}
            title={<>Future Family Plans &amp; Pets</>}
          >
            <div className="mb-6">
              <QuestionLabel>
                Plans to have or adopt children together in the future?
              </QuestionLabel>
              <select
                value={values.futureParentalIntentions}
                disabled
                className={readOnlyInputClass}
              >
                <option value="">Not answered</option>
                {PARENTAL_INTENTION_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <QuestionLabel>
                Any pets whose ownership or care should be included in this agreement?
              </QuestionLabel>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(["Yes", "No"] as const).map((option) => (
                  <RadioCard
                    key={option}
                    label={option}
                    checked={values.hasFamilyPets === option}
                  />
                ))}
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

export default function PartnerFamilyPage() {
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

  return <PartnerFamilyView />;
}
