"use client";

/**
 * app/(root)/(routes)/dashboard/partner-liabilities_debts/page.tsx
 *
 * The partner's Personal Liabilities, read-only.
 *
 * DATA FLOW
 *   1. LOAD   useQuestionnaire({ source: "partner" })
 *             -> GET /cases/{caseId}/section/{the other partner's section}
 *             -> fromApi() -> useState
 *   2. SHOW   the same two cards as the editable form, every control disabled
 *             and the questions asked about them rather than about you
 *
 * There is nothing to validate or save here, so this page has no schema and no
 * submit: it reads the shape of the answers from the editable form next door.
 *
 * The one exception is the partner who sent the case back for changes -- they
 * edit their partner's answers in the real form, so they get that instead.
 */

import React, { useState } from "react";
import { ChevronDown, CreditCard, HandCoins, Loader2, Wallet } from "lucide-react";
import type { z } from "zod";
import { useQuestionnaire } from "@/components/questionnaire/useQuestionnaire";
import { EditingPartnerProvider } from "@/components/questionnaire/EditingPartnerContext";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import { Tooltip } from "@/components/questionnaire/QuestionnaireUI";
import OwnForm, { liabilitiesSchema } from "../liabilities_debts/page";

/* -------------------------------------------------------------------------- */
/*  Form shape                                                                 */
/* -------------------------------------------------------------------------- */

type LiabilitiesForm = z.infer<typeof liabilitiesSchema>;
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

const EMPTY_FORM: LiabilitiesForm = {
  hasDebts: "No",
  debts: [],
  hasMaintenance: "No",
  maintenance: [],
};

/* -------------------------------------------------------------------------- */
/*  Data extraction: API section -> the values shown                           */
/* -------------------------------------------------------------------------- */

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
const choice = (value: unknown): "Yes" | "No" => (value === "Yes" ? "Yes" : "No");
const rows = (value: unknown) =>
  (Array.isArray(value) ? value : []) as Record<string, unknown>[];

const treatmentFrom = (row: Record<string, unknown>) => ({
  treatment: text(row.treatment),
  contributionText: text(row.contributionText),
  percentageValue: text(row.percentageValue),
  customText: text(row.customText),
});

function fromApi(saved: Record<string, unknown> | undefined): LiabilitiesForm {
  if (!saved) return EMPTY_FORM;

  return {
    hasDebts: choice(saved.hasDebts),
    debts: rows(saved.debts).map((row, index) => ({
      id: text(row.id) || `debt_${index}`,
      lenderName: text(row.lenderName),
      debtType: text(row.debtType),
      outstandingBalance: text(row.outstandingBalance),
      ...treatmentFrom(row),
    })),
    hasMaintenance: choice(saved.hasMaintenance),
    maintenance: rows(saved.maintenance).map((row, index) => ({
      id: text(row.id) || `maint_${index}`,
      dependentLink: text(row.dependentLink),
      monthlyPayment: text(row.monthlyPayment),
      projectedEndDate: text(row.projectedEndDate),
      ...treatmentFrom(row),
    })),
  };
}

/* -------------------------------------------------------------------------- */
/*  Small UI building blocks                                                   */
/* -------------------------------------------------------------------------- */

const readOnlyClass = (extra = "") =>
  [
    "w-full rounded-xl border border-slate-200 bg-[#FBFBFE] px-4 py-3 text-[13.5px] font-medium text-slate-900",
    "transition-all duration-200 placeholder:text-slate-400 outline-none",
    "disabled:cursor-not-allowed disabled:opacity-70 min-h-[46px] h-[46px]",
    extra,
  ].join(" ");

const readOnlyTextareaClass =
  "w-full rounded-xl border border-slate-200 bg-[#FBFBFE] px-4 py-3 text-[13.5px] font-medium text-slate-900 transition-all duration-200 placeholder:text-slate-400 outline-none disabled:cursor-not-allowed disabled:opacity-70 min-h-[90px] resize-y";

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

/** The Yes / No pair above a list. */
function YesNoCards({ value }: { value: string }) {
  return (
    <div className="mb-4 grid grid-cols-2 gap-4">
      {(["Yes", "No"] as const).map((option) => (
        <RadioCard key={option} label={option} checked={value === option} />
      ))}
    </div>
  );
}

/** The box a list of rows sits in. Nothing can be added here. */
function MatrixBox({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-5 mb-5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 sm:p-6">
      <div className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-500">
        {title}
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

/** One row of a list. Nothing can be removed here. */
function RowItem({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all">
      {children}
    </div>
  );
}

/** How the partner said one liability should be settled. */
function SettlementSelect({
  row,
}: {
  row: {
    treatment: string;
    contributionText: string;
    percentageValue: string;
    customText: string;
  };
}) {
  return (
    <div className="mt-3.5">
      <div className="relative">
        <select
          value={row.treatment}
          disabled
          title={TIPS.settlement}
          className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13.5px] font-medium text-slate-900 shadow-2xs transition-all outline-none cursor-pointer pr-16 disabled:cursor-not-allowed disabled:opacity-70"
        >
          <option value="">How should this be settled?</option>
          {SETTLEMENT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <div className="pointer-events-none absolute right-9 top-1/2 -translate-y-1/2 text-slate-400">
          <ChevronDown className="h-4.5 w-4.5" />
        </div>
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
          <Tooltip text={TIPS.settlement} />
        </div>
      </div>

      {row.treatment === "Contribution" && (
        <div className="mt-3.5 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-4 shadow-xs">
          <label className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-slate-800">
            <span>Define contribution (e.g., salary, initial deposit):</span>
            <Tooltip text={TIPS.contribution} />
          </label>
          <input
            type="text"
            value={row.contributionText}
            placeholder="Explain your contribution logic"
            disabled
            readOnly
            className={readOnlyClass()}
          />
        </div>
      )}

      {row.treatment === "Percentage" && (
        <div className="mt-3.5 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-4 shadow-xs">
          <label className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-slate-800">
            <span>Specify percentage (e.g., 60/40):</span>
            <Tooltip text={TIPS.percentage} />
          </label>
          <input
            type="number"
            value={row.percentageValue}
            placeholder="Percentage (%)"
            disabled
            readOnly
            className={readOnlyClass()}
          />
        </div>
      )}

      {row.treatment === "Custom" && (
        <div className="mt-3.5 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-4 shadow-xs">
          <label className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-slate-800">
            <span>Custom arrangement details:</span>
            <Tooltip text={TIPS.custom} />
          </label>
          <textarea
            value={row.customText}
            placeholder="Create your own arrangement..."
            disabled
            readOnly
            className={readOnlyTextareaClass}
          />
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
/*  The read-only view                                                         */
/* -------------------------------------------------------------------------- */

function PartnerLiabilitiesView() {
  const [values, setValues] = useState<LiabilitiesForm>(EMPTY_FORM);

  const { isLoading } = useQuestionnaire({
    step: "liabilities_debts",
    source: "partner",
    onLoad: (section) => setValues(fromApi(section?.liabilitiesAndDebts)),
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
                <Wallet className="h-5 w-5" />
              </div>
              <h1 className="text-2xl sm:text-[27px] font-bold tracking-tight text-slate-900">
                Partner&apos;s Personal Liabilities
              </h1>
            </div>

            <p className="mt-2 pl-[58px] max-w-2xl text-[13.5px] leading-relaxed text-[#64748B]">
              A read-only view of the debts and financial obligations your partner has declared.
            </p>
          </div>

          <HeaderIllustration />
        </header>

        <div className="space-y-6">
          {/* ------------------------ Personal debts & loans ------------------- */}
          <Section
            icon={<CreditCard className="h-5 w-5" />}
            colorIndex={0}
            title={<>Personal Debts &amp; Loans</>}
            info={TIPS.debts}
          >
            <QuestionLabel>
              Do they currently have any personal debts or financial obligations, such as loans,
              credit cards, overdrafts or other money owed?
            </QuestionLabel>
            <YesNoCards value={values.hasDebts} />

            {values.hasDebts === "Yes" && (
              <MatrixBox title="Debts & financial obligations">
                {values.debts.map((row) => (
                  <RowItem key={row.id}>
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-[1.5fr_1fr_1fr] items-start">
                      <div className="w-full">
                        <div className="relative w-full">
                          <input
                            type="text"
                            value={row.lenderName}
                            placeholder="Lender / creditor name"
                            title={TIPS.lender}
                            disabled
                            readOnly
                            className={readOnlyClass("pr-9")}
                          />
                          <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                            <Tooltip text={TIPS.lender} />
                          </div>
                        </div>
                      </div>

                      <div className="w-full">
                        <div className="relative w-full">
                          <select
                            value={row.debtType}
                            disabled
                            title={TIPS.debtType}
                            className={readOnlyClass(
                              `appearance-none pr-16 cursor-pointer ${
                                row.debtType ? "text-slate-900 font-medium" : "text-slate-400"
                              }`,
                            )}
                          >
                            <option value="" disabled className="text-slate-400">
                              Type of debt
                            </option>
                            {DEBT_TYPES.map((option) => (
                              <option
                                key={option.value}
                                value={option.value}
                                className="text-slate-900 font-medium"
                              >
                                {option.label}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="pointer-events-none absolute right-9 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                          <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                            <Tooltip text={TIPS.debtType} />
                          </div>
                        </div>
                      </div>

                      <div className="w-full">
                        <div className="relative w-full">
                          <input
                            type="number"
                            value={row.outstandingBalance}
                            placeholder="Outstanding balance (£)"
                            title={TIPS.balance}
                            disabled
                            readOnly
                            className={readOnlyClass("pr-9")}
                          />
                          <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                            <Tooltip text={TIPS.balance} />
                          </div>
                        </div>
                      </div>
                    </div>

                    <SettlementSelect row={row} />
                  </RowItem>
                ))}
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
                Are they currently required to make regular child maintenance or spousal
                maintenance payments?
              </QuestionLabel>
              <YesNoCards value={values.hasMaintenance} />
            </div>

            {values.hasMaintenance === "Yes" && (
              <MatrixBox title="Maintenance & support payments">
                {values.maintenance.map((row) => (
                  <RowItem key={row.id}>
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-[1.5fr_1fr_1fr] items-start">
                      <div className="w-full">
                        <div className="relative w-full">
                          <select
                            value={row.dependentLink}
                            disabled
                            className={readOnlyClass(
                              `appearance-none pr-10 cursor-pointer ${
                                row.dependentLink
                                  ? "text-slate-900 font-medium"
                                  : "text-slate-400"
                              }`,
                            )}
                          >
                            <option value="" disabled className="text-slate-400">
                              Link to dependent
                            </option>
                            {DEPENDENT_LINKS.map((option) => (
                              <option
                                key={option.value}
                                value={option.value}
                                className="text-slate-900 font-medium"
                              >
                                {option.label}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        </div>
                      </div>

                      <div className="w-full">
                        <input
                          type="number"
                          value={row.monthlyPayment}
                          placeholder="Monthly payment (£)"
                          disabled
                          readOnly
                          className={readOnlyClass()}
                        />
                      </div>

                      <div className="relative w-full">
                        <input
                          type="text"
                          value={row.projectedEndDate}
                          placeholder="Projected end date (e.g., age 18)"
                          title={TIPS.endDate}
                          disabled
                          readOnly
                          className={readOnlyClass("pr-9")}
                        />
                        <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                          <Tooltip text={TIPS.endDate} />
                        </div>
                      </div>
                    </div>

                    <SettlementSelect row={row} />
                  </RowItem>
                ))}
              </MatrixBox>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function PartnerLiabilitiesPage() {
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

  return <PartnerLiabilitiesView />;
}
