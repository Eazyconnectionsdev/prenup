"use client";

/**
 * app/(root)/(routes)/dashboard/partner-income_revenue/page.tsx
 *
 * The partner's Income & Revenue, read-only.
 *
 * DATA FLOW
 *   1. LOAD   useQuestionnaire({ source: "partner" })
 *             -> GET /cases/{caseId}/section/{the other partner's section}
 *             -> fromApi() -> useState
 *   2. SHOW   the same three cards as the editable form, every control disabled
 *             and the questions asked about them rather than about you
 *
 * There is nothing to validate or save here, so this page has no schema and no
 * submit: it reads the shape of the answers from the editable form next door.
 *
 * The one exception is the partner who sent the case back for changes -- they
 * edit their partner's answers in the real form, so they get that instead.
 */

import React, { useState } from "react";
import { Banknote, Briefcase, ChevronDown, Home, Loader2, TrendingUp } from "lucide-react";
import type { z } from "zod";
import { useQuestionnaire } from "@/components/questionnaire/useQuestionnaire";
import { EditingPartnerProvider } from "@/components/questionnaire/EditingPartnerContext";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import { Tooltip } from "@/components/questionnaire/QuestionnaireUI";
import OwnForm, { incomeSchema } from "../income_revenue/page";

/* -------------------------------------------------------------------------- */
/*  Form shape                                                                 */
/* -------------------------------------------------------------------------- */

type IncomeForm = z.infer<typeof incomeSchema>;
type Option = { value: string; label: string };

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
    "Please provide your current annual income before tax and deductions. An estimate is acceptable if your income varies throughout the year.",
  bonuses:
    "Include regular bonuses, commissions, overtime payments, RSUs, share options, carried interest, and profit-sharing arrangements.",
  alternative:
    "Include any recurring income not received through employment, including rental income, dividends, royalties, maintenance payments, pension income, or trust distributions.",
  sourceName:
    "Examples include Rental Income, Dividend Payments, Pension Income, Child Maintenance, Royalty Payments, or Trust Distributions.",
  annualAmount:
    "Please provide your best estimate of the annual amount received from this income source.",
  treatment:
    "This records your current intentions. Your independent solicitor will discuss whether these arrangements are appropriate and legally workable.",
  contribution:
    "Explain how entitlement should be determined, for example, based on financial contributions or other agreed arrangements.",
  percentage:
    "Specify the percentage allocation you would like applied to this income stream (e.g., 60% / 40%).",
  custom:
    "Describe any bespoke arrangement you would like considered when preparing your agreement.",
};

const blankTreatment = {
  treatment: "",
  contributionText: "",
  percentageValue: "",
  customText: "",
};

const EMPTY_FORM: IncomeForm = {
  grossAnnualIncome: "",
  salaryTreatment: { ...blankTreatment },
  hasPrimaryBonus: "No",
  primaryIncomeRows: [],
  hasAlternativeIncome: "No",
  altIncomeRows: [],
};

/* -------------------------------------------------------------------------- */
/*  Data extraction: API section -> the values shown                           */
/* -------------------------------------------------------------------------- */

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
const choice = (value: unknown): "Yes" | "No" => (value === "Yes" ? "Yes" : "No");
const rows = (value: unknown) =>
  (Array.isArray(value) ? value : []) as Record<string, unknown>[];

const treatmentFrom = (row: Record<string, unknown> | undefined) => ({
  treatment: text(row?.treatment),
  contributionText: text(row?.contributionText),
  percentageValue: text(row?.percentageValue),
  customText: text(row?.customText),
});

const incomeRowsFrom = (value: unknown, prefix: string) =>
  rows(value).map((row, index) => ({
    id: text(row.id) || `${prefix}_${index}`,
    description: text(row.description),
    amount: text(row.amount),
    ...treatmentFrom(row),
  }));

function fromApi(saved: Record<string, unknown> | undefined): IncomeForm {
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

/* -------------------------------------------------------------------------- */
/*  Small UI building blocks                                                   */
/* -------------------------------------------------------------------------- */

const readOnlyIncomeClass =
  "w-full rounded-xl border border-slate-200 bg-[#FBFBFE] px-4 py-3 text-[13.5px] font-medium text-slate-900 placeholder:text-slate-400 transition-all duration-200 outline-none disabled:cursor-not-allowed disabled:opacity-70";

const readOnlyRowClass =
  "w-full rounded-xl border border-slate-200 bg-[#FBFBFE] px-3.5 py-2.5 text-[13px] text-slate-900 placeholder:text-slate-400 outline-none transition-all disabled:cursor-not-allowed disabled:opacity-70";

const readOnlyFollowUpClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[13.5px] text-slate-900 placeholder:text-slate-400 outline-none transition-all disabled:cursor-not-allowed disabled:opacity-70";

/** One card of the page: an icon badge, a heading with its note, the answers. */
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

/** A Yes / No choice, as a pill, showing which one the partner picked. */
function PillChoice({ label, checked }: { label: "Yes" | "No"; checked: boolean }) {
  return (
    <div
      className={`group relative flex items-center gap-3.5 rounded-xl px-5 py-3.5 text-left transition-all duration-200 outline-none cursor-not-allowed opacity-75 ${
        checked
          ? "border-2 border-[#6366F1] bg-[#F5F3FF] shadow-xs ring-2 ring-[#6366F1]/10"
          : "border border-slate-200 bg-white"
      }`}
    >
      <span
        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full transition-all duration-200 ${
          checked
            ? "border-2 border-[#6366F1] bg-[#6366F1] scale-105"
            : "border-2 border-slate-300 bg-white"
        }`}
      >
        {checked && <span className="h-1.5 w-1.5 rounded-full bg-white shadow-xs" />}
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

/** How the partner said one income stream should be treated. */
function TreatmentSelect({
  fields,
  options = ALL_TREATMENTS,
  placeholder = "How should this be shared?",
}: {
  fields: {
    treatment: string;
    contributionText: string;
    percentageValue: string;
    customText: string;
  };
  options?: Option[];
  placeholder?: string;
}) {
  return (
    <div className="w-full">
      <div className="relative group flex items-center">
        <select
          value={fields.treatment}
          disabled
          title={TIPS.treatment}
          className={`w-full appearance-none rounded-xl border border-slate-200 bg-[#FBFBFE] px-4 py-3 pr-16 text-[13.5px] font-medium leading-relaxed transition-all duration-200 outline-none disabled:cursor-not-allowed disabled:opacity-70 ${
            fields.treatment ? "text-slate-900 font-semibold" : "text-slate-600"
          }`}
        >
          <option value="" disabled className="text-slate-600 font-medium">
            {placeholder}
          </option>
          {options.map((option) => (
            <option key={option.value} value={option.value} className="text-slate-900 font-medium">
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-9 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
          <Tooltip text={TIPS.treatment} />
        </div>
      </div>

      {fields.treatment === "Contribution" && (
        <div className="mt-3.5 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-4 shadow-xs">
          <label className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-slate-800">
            <span>Define contribution (e.g., salary, initial deposit):</span>
            <Tooltip text={TIPS.contribution} />
          </label>
          <input
            type="text"
            value={fields.contributionText}
            placeholder="Explain your contribution logic"
            disabled
            readOnly
            className={readOnlyFollowUpClass}
          />
        </div>
      )}

      {fields.treatment === "Percentage" && (
        <div className="mt-3.5 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-4 shadow-xs">
          <label className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-slate-800">
            <span>Specify percentage (e.g., 60/40):</span>
            <Tooltip text={TIPS.percentage} />
          </label>
          <input
            type="number"
            value={fields.percentageValue}
            placeholder="Percentage (%)"
            disabled
            readOnly
            className={readOnlyFollowUpClass}
          />
        </div>
      )}

      {fields.treatment === "Custom" && (
        <div className="mt-3.5 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-4 shadow-xs">
          <label className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-slate-800">
            <span>Custom arrangement details:</span>
            <Tooltip text={TIPS.custom} />
          </label>
          <textarea
            value={fields.customText}
            rows={3}
            placeholder="Create your own arrangement..."
            disabled
            readOnly
            className={`${readOnlyFollowUpClass} resize-y`}
          />
        </div>
      )}
    </div>
  );
}

/** One list of income entries the partner gave. */
function RowsBox({
  listKey,
  title,
  entries,
  descriptionPlaceholder,
  amountPlaceholder,
}: {
  listKey: "primaryIncomeRows" | "altIncomeRows";
  title: string;
  entries: IncomeForm["primaryIncomeRows"];
  descriptionPlaceholder: string;
  amountPlaceholder: string;
}) {
  return (
    <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6">
      <div className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-500">
        {title}
      </div>

      <div className="space-y-4">
        {entries.map((row, index) => (
          <div
            key={row.id}
            className="relative rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs font-semibold text-slate-500">Entry #{index + 1}</div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 mb-3.5">
              <div>
                <label className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-600">
                  <span>{listKey === "altIncomeRows" ? "Source Name" : "Description"}</span>
                  {listKey === "altIncomeRows" && <Tooltip text={TIPS.sourceName} />}
                </label>
                <input
                  type="text"
                  value={row.description}
                  placeholder={descriptionPlaceholder}
                  disabled
                  readOnly
                  className={readOnlyRowClass}
                />
              </div>

              <div>
                <label className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-600">
                  <span>Estimated Annual Amount</span>
                  <Tooltip text={TIPS.annualAmount} />
                </label>
                <input
                  type="number"
                  value={row.amount}
                  placeholder={amountPlaceholder}
                  disabled
                  readOnly
                  className={readOnlyRowClass}
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                Treatment under agreement
              </label>
              <TreatmentSelect fields={row} />
            </div>
          </div>
        ))}
      </div>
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

function PartnerIncomeRevenueView() {
  const [values, setValues] = useState<IncomeForm>(EMPTY_FORM);

  const { isLoading } = useQuestionnaire({
    step: "income_revenue",
    source: "partner",
    onLoad: (section) => setValues(fromApi(section?.incomeAndRevenue)),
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
                <Banknote className="h-5 w-5" />
              </div>
              <h1 className="text-2xl sm:text-[27px] font-bold tracking-tight text-slate-900">
                Partner&apos;s Income &amp; Revenue
              </h1>
            </div>

            <p className="mt-2 pl-[58px] max-w-2xl text-[13.5px] leading-relaxed text-[#64748B]">
              A read-only view of the income and revenue your partner has declared.
            </p>
          </div>

          <HeaderIllustration />
        </header>

        <div className="space-y-6">
          {/* ------------------------ Employment income ------------------------ */}
          <Section
            icon={<Briefcase className="h-5.5 w-5.5 text-white stroke-[2.2]" />}
            iconClass="from-emerald-400 via-emerald-500 to-teal-600 shadow-md shadow-emerald-500/25"
            title="Employment Income"
            info={TIPS.employment}
          >
            <div className="mb-5">
              <label className="mb-2 flex items-center justify-between gap-2 text-[14px] sm:text-[14.5px] font-bold leading-relaxed text-slate-900">
                <span>Current annual gross employment income (before tax)</span>
                <Tooltip text={TIPS.grossIncome} />
              </label>
              <input
                type="number"
                value={values.grossAnnualIncome}
                placeholder="£ Amount in GBP"
                disabled
                readOnly
                className={readOnlyIncomeClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-[14px] sm:text-[14.5px] font-bold leading-relaxed text-slate-900">
                How their employment income should be treated under this agreement
              </label>
              <TreatmentSelect
                fields={values.salaryTreatment}
                options={SALARY_TREATMENTS}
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
              Apart from base salary, do they regularly receive bonuses, commissions, share
              options, share awards (RSUs), profit-sharing payments, or other employment
              incentives?
            </p>

            <div className="grid grid-cols-2 gap-4">
              {(["Yes", "No"] as const).map((option) => (
                <PillChoice
                  key={option}
                  label={option}
                  checked={values.hasPrimaryBonus === option}
                />
              ))}
            </div>

            {values.hasPrimaryBonus === "Yes" && (
              <RowsBox
                listKey="primaryIncomeRows"
                title="Bonus & incentive income"
                entries={values.primaryIncomeRows}
                descriptionPlaceholder="Description (e.g. Annual Bonus)"
                amountPlaceholder="Estimated annual amount (£)"
              />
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
              Do they personally receive income from sources other than employment, such as
              rental property income, dividends, trust distributions, business income, royalties,
              maintenance payments, pension income, or other investment income?
            </p>

            <div className="grid grid-cols-2 gap-4">
              {(["Yes", "No"] as const).map((option) => (
                <PillChoice
                  key={option}
                  label={option}
                  checked={values.hasAlternativeIncome === option}
                />
              ))}
            </div>

            {values.hasAlternativeIncome === "Yes" && (
              <RowsBox
                listKey="altIncomeRows"
                title="Alternative income sources"
                entries={values.altIncomeRows}
                descriptionPlaceholder="Source name (e.g. Dividend, Rental Yield)"
                amountPlaceholder="Annual income (£)"
              />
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

export default function PartnerIncomeRevenuePage() {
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

  return <PartnerIncomeRevenueView />;
}
