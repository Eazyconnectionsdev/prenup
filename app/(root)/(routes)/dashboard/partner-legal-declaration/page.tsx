"use client";

/**
 * app/(root)/(routes)/dashboard/partner-legal-declaration/page.tsx
 *
 * The partner's Legal Declarations, read-only.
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
import { FileText, Loader2, ShieldCheck } from "lucide-react";
import type { z } from "zod";
import { useQuestionnaire } from "@/components/questionnaire/useQuestionnaire";
import { EditingPartnerProvider } from "@/components/questionnaire/EditingPartnerContext";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import { DECLARATIONS } from "@/components/questionnaire/declarations";
import OwnForm, { legalDeclarationSchema } from "../legal-declaration/page";

/* -------------------------------------------------------------------------- */
/*  Form shape                                                                 */
/* -------------------------------------------------------------------------- */

type LegalDeclarationForm = z.infer<typeof legalDeclarationSchema>;

const EMPTY_FORM: LegalDeclarationForm = {
  agreementObjectives: "",
  livingSituationFuture: "",
  confirmPersonalEffects: false,
  confirmHouseholdDivision: false,
  acknowledgeCourtChildren: false,
  confirmCostSharing: false,
  confirmUndueInfluence: false,
  confirmIla: false,
  confirmPlatformDisclaimer: false,
  confirmAccuracy: false,
};

/* -------------------------------------------------------------------------- */
/*  Data extraction: API section -> the values shown                           */
/* -------------------------------------------------------------------------- */

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
const flag = (value: unknown) => value === true;

function fromApi(saved: Record<string, unknown> | undefined): LegalDeclarationForm {
  return {
    agreementObjectives: text(saved?.agreementObjectives),
    livingSituationFuture: text(saved?.livingSituationFuture),
    confirmPersonalEffects: flag(saved?.confirmPersonalEffects),
    confirmHouseholdDivision: flag(saved?.confirmHouseholdDivision),
    acknowledgeCourtChildren: flag(saved?.acknowledgeCourtChildren),
    confirmCostSharing: flag(saved?.confirmCostSharing),
    confirmUndueInfluence: flag(saved?.confirmUndueInfluence),
    confirmIla: flag(saved?.confirmIla),
    confirmPlatformDisclaimer: flag(saved?.confirmPlatformDisclaimer),
    confirmAccuracy: flag(saved?.confirmAccuracy),
  };
}

/* -------------------------------------------------------------------------- */
/*  Small UI building blocks                                                   */
/* -------------------------------------------------------------------------- */

/** The written answers, shown on a white card and not editable. */
const readOnlyTextareaClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13.5px] font-medium text-slate-900 transition-all duration-200 placeholder:text-slate-400 outline-none disabled:cursor-not-allowed disabled:opacity-70 min-h-[90px] resize-y";

/** The numbered badge colours, cycling green, orange, blue. */
const QUESTION_BADGES = [
  "from-emerald-400 via-emerald-500 to-teal-600 shadow-[0_8px_20px_rgba(16,185,129,0.30)]",
  "from-amber-400 via-orange-500 to-amber-600 shadow-[0_8px_20px_rgba(245,158,11,0.30)]",
  "from-blue-400 via-blue-500 to-indigo-600 shadow-[0_8px_20px_rgba(37,99,235,0.30)]",
];

/** A question on its own numbered card, with the answer given inside. */
function Question({
  number,
  question,
  children,
}: {
  number: number;
  question: string;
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
        <span className="text-[14px] sm:text-[14.5px] font-bold leading-relaxed text-slate-900 flex-1">
          {question}
        </span>
      </div>
      {children}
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

/** One declaration, showing whether the partner confirmed it. */
function CheckCard({
  id,
  title,
  description,
  checked,
}: {
  id: string;
  title: string;
  description: string;
  checked: boolean;
}) {
  return (
    <label
      htmlFor={id}
      className={`group relative mb-3 flex items-start gap-3.5 rounded-xl border p-4.5 transition-all duration-200 cursor-pointer ${
        checked
          ? "border-[#6366F1] bg-[#6366F1]/5 ring-2 ring-[#6366F1]/20 shadow-xs"
          : "border-slate-200 bg-slate-50 cursor-not-allowed opacity-75"
      }`}
    >
      <input type="checkbox" id={id} checked={checked} disabled readOnly className="sr-only" />
      <span
        className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border-2 transition-all duration-200 ${
          checked ? "border-[#6366F1] bg-[#6366F1]" : "border-slate-300 bg-white"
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
          className={`text-[13.5px] font-semibold leading-snug ${
            checked ? "text-[#4338CA]" : "text-slate-900"
          }`}
        >
          {title}
        </div>
        <div className="mt-1 text-[12.5px] font-normal leading-relaxed text-slate-500">
          {description}
        </div>
      </div>
    </label>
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

function PartnerLegalDeclarationsView() {
  const [values, setValues] = useState<LegalDeclarationForm>(EMPTY_FORM);

  const { isLoading } = useQuestionnaire({
    step: "legal-declaration",
    source: "partner",
    onLoad: (section) => {
      if (section?.legalDeclaration) setValues(fromApi(section.legalDeclaration));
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
                <FileText className="h-5 w-5" />
              </div>
              <h1 className="text-2xl sm:text-[27px] font-bold tracking-tight text-slate-900">
                Partner&apos;s Legal Declarations
              </h1>
            </div>

            <p className="mt-2 pl-[58px] max-w-2xl text-[13.5px] leading-relaxed text-[#64748B]">
              A read-only view of the legal declarations your partner has provided.
            </p>
          </div>

          <HeaderIllustration />
        </header>

        <div className="space-y-6">
          {/* ------------------------ The written answers ---------------------- */}
          <Question
            number={1}
            question="A brief overview of what you are both aiming to achieve with this agreement and the primary reasons for putting it in place."
          >
            <textarea
              rows={4}
              value={values.agreementObjectives}
              disabled
              readOnly
              className={readOnlyTextareaClass}
            />
          </Question>

          <Question
            number={2}
            question="A summary of current living arrangements and any significant future plans (e.g., upcoming property purchases, relocating abroad, or major career changes)."
          >
            <textarea
              rows={4}
              value={values.livingSituationFuture}
              disabled
              readOnly
              className={readOnlyTextareaClass}
            />
          </Question>

          {/* --------------------- Declarations of understanding --------------- */}
          <SectionTitle icon={<ShieldCheck className="h-5 w-5" />}>
            Declarations of Understanding
          </SectionTitle>

          {DECLARATIONS.map((declaration) => (
            <CheckCard
              key={declaration.id}
              id={declaration.id}
              title={declaration.title}
              description={declaration.description}
              checked={values[declaration.name] === true}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function PartnerLegalDeclarationPage() {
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

  return <PartnerLegalDeclarationsView />;
}
