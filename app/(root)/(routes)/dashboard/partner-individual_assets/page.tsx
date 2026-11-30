"use client";

/**
 * app/(root)/(routes)/dashboard/partner-individual_assets/page.tsx
 *
 * The partner's Individual Assets, read-only.
 *
 * DATA FLOW
 *   1. LOAD   useQuestionnaire({ source: "partner" })
 *             -> GET /cases/{caseId}/section/{the other partner's section}
 *             -> fromApi() -> useState
 *   2. SHOW   the same seven cards as the editable form, every control disabled
 *             and the questions asked about them rather than about you
 *
 * There is nothing to validate or save here, so this page has no schema and no
 * submit: it reads the shape of the answers from the editable form next door.
 *
 * The one exception is the partner who sent the case back for changes -- they
 * edit their partner's answers in the real form, so they get that instead.
 */

import React, { useState } from "react";
import {
  Boxes,
  Briefcase,
  ChartColumnIncreasing,
  ChevronDown,
  FileText,
  Gem,
  Home,
  Landmark,
  Loader2,
  Umbrella,
} from "lucide-react";
import type { z } from "zod";
import { useQuestionnaire } from "@/components/questionnaire/useQuestionnaire";
import { EditingPartnerProvider } from "@/components/questionnaire/EditingPartnerContext";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import { Tooltip } from "@/components/questionnaire/QuestionnaireUI";
import OwnForm, { individualAssetsSchema } from "../individual_assets/page";

/* -------------------------------------------------------------------------- */
/*  Form shape                                                                 */
/* -------------------------------------------------------------------------- */

type AssetsForm = z.infer<typeof individualAssetsSchema>;

type Option = { value: string; label: string };

const PROPERTY_TYPES: Option[] = [
  { value: "House", label: "House" },
  { value: "Flat", label: "Flat" },
  { value: "Commercial", label: "Commercial" },
];

const OWNERSHIP_MODES: Option[] = [
  { value: "Solely", label: "Solely Owned" },
  { value: "Jointly", label: "Jointly Owned (with family, business partners, etc.)" },
];

const YES_NO_OPTIONS: Option[] = [
  { value: "No", label: "No" },
  { value: "Yes", label: "Yes" },
];

const ACCOUNT_TYPES: Option[] = [
  { value: "Current", label: "Current Account" },
  { value: "Savings", label: "Savings Account" },
  { value: "ISA", label: "ISA" },
  { value: "Investment", label: "Investment Portfolio" },
  { value: "Other", label: "Other" },
];

const ENTITY_TYPES: Option[] = [
  { value: "Ltd", label: "Limited Company (Ltd)" },
  { value: "LLP", label: "LLP" },
  { value: "Sole", label: "Sole Trader" },
];

const IP_TYPES: Option[] = [
  { value: "Patent", label: "Patent" },
  { value: "Website", label: "Website / Online Platform" },
  { value: "Trademark", label: "Trademark" },
  { value: "Copyright", label: "Copyright" },
  { value: "Software", label: "Software / Source Code" },
  { value: "Domain", label: "Domain Name" },
  { value: "Licence", label: "Licence / Royalty Rights" },
  { value: "Design", label: "Registered Design" },
  { value: "Other", label: "Other" },
];

const CHATTEL_CATEGORIES: Option[] = [
  { value: "Vehicles", label: "Motor Vehicles (Cars, Motorcycles, Boats)" },
  { value: "Luxury", label: "Luxury Items (Jewellery, Watches, Designer Goods)" },
  { value: "Art", label: "Fine Art, Antiques & Collectibles" },
  { value: "Digital", label: "Digital Assets (Cryptocurrency, NFTs)" },
  { value: "Other", label: "Other High-Value Physical Property" },
];

const ALL_TREATMENTS: Option[] = [
  { value: "KeepSeparate", label: "Keep it Separate" },
  { value: "ShareEqually", label: "Share Equally (50/50)" },
  { value: "Contribution", label: "Split by Contribution" },
  { value: "Percentage", label: "Share by Percentage" },
  { value: "Custom", label: "Custom Arrangement" },
];

const BUSINESS_TREATMENTS: Option[] = [
  { value: "KeepSeparate", label: "Keep it Separate" },
  { value: "ShareEqually", label: "Share Equally (50/50)" },
  { value: "Custom", label: "Custom Arrangement" },
];

const TIPS = {
  unsureValue:
    "An estimate is sufficient at this stage. Your solicitor may request supporting documentation or updated valuations later in the process.",
  ownershipShare:
    "Please provide your approximate ownership percentage if the asset is not wholly owned by you.",
  ownershipMode:
    'If another person has a legal or beneficial interest in the asset, please select "Jointly Owned" and provide further details.',
  thirdParty:
    "Third-party interests may include family loans, trust arrangements, or any person with a financial claim over the asset.",
  justification:
    "Please explain how you estimated the value (e.g., latest statement, market estimate, accountant valuation, or book value).",
  shared:
    "This records your current intentions. Your independent solicitors will review whether the proposed arrangements are appropriate and legally workable.",
  treated:
    "This helps us understand your intentions. Your independent solicitor will discuss whether these arrangements are appropriate and legally workable.",
  contributionShared:
    "Explain how ownership or future proceeds should be divided based on financial contributions made by each party.",
  contributionTreated:
    "Explain how ownership or entitlement should be determined, for example, based on deposits paid, income contributions, or other financial inputs.",
  percentageShared:
    "Specify the percentage allocation you would like applied to this asset (e.g., 60% / 40%).",
  percentageTreated:
    "Please specify the percentage allocation you would like applied to this asset (e.g., 70% / 30%).",
  customShared:
    "Describe any bespoke arrangement you would like your solicitors to consider when preparing the draft agreement.",
  customTreated:
    "Describe any bespoke arrangements you would like your solicitor to consider when preparing your agreement.",
};

const EMPTY_FORM: AssetsForm = {
  hasRealEstate: "No",
  realEstate: [],
  hasSavings: "No",
  savings: [],
  hasPensions: "No",
  pensions: [],
  hasBusinesses: "No",
  businesses: [],
  hasIP: "No",
  ipAssets: [],
  hasChattels: "No",
  chattels: [],
  hasOtherAssets: "No",
  otherAssets: [],
};

/* -------------------------------------------------------------------------- */
/*  Data extraction: API section -> the values shown                           */
/* -------------------------------------------------------------------------- */

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
const flag = (value: unknown) => value === true;
const choice = (value: unknown): "Yes" | "No" => (value === "Yes" ? "Yes" : "No");
const rows = (value: unknown) =>
  (Array.isArray(value) ? value : []) as Record<string, unknown>[];

const treatmentFrom = (row: Record<string, unknown>) => ({
  treatment: text(row.treatment),
  contributionText: text(row.contributionText),
  percentageValue: text(row.percentageValue),
  customText: text(row.customText),
});

function fromApi(saved: Record<string, unknown> | undefined): AssetsForm {
  if (!saved) return EMPTY_FORM;

  return {
    hasRealEstate: choice(saved.hasRealEstate),
    realEstate: rows(saved.realEstate).map((row, index) => ({
      id: text(row.id) || `re_${index}`,
      addressLine1: text(row.addressLine1),
      addressLine2: text(row.addressLine2),
      postcode: text(row.postcode),
      propertyType: text(row.propertyType),
      value: text(row.value),
      valueUnknown: flag(row.valueUnknown),
      mortgageBalance: text(row.mortgageBalance),
      earlyPenalty: text(row.earlyPenalty),
      ownershipShare: text(row.ownershipShare),
      ownershipMode: text(row.ownershipMode),
      coOwnerDetails: text(row.coOwnerDetails),
      thirdPartyInterest: text(row.thirdPartyInterest),
      thirdPartyDetail: text(row.thirdPartyDetail),
      ...treatmentFrom(row),
    })),

    hasSavings: choice(saved.hasSavings),
    savings: rows(saved.savings).map((row, index) => ({
      id: text(row.id) || `sav_${index}`,
      institution: text(row.institution),
      accountType: text(row.accountType),
      balance: text(row.balance),
      ...treatmentFrom(row),
    })),

    hasPensions: choice(saved.hasPensions),
    pensions: rows(saved.pensions).map((row, index) => ({
      id: text(row.id) || `pen_${index}`,
      provider: text(row.provider),
      value: text(row.value),
      valueUnknown: flag(row.valueUnknown),
      ...treatmentFrom(row),
    })),

    hasBusinesses: choice(saved.hasBusinesses),
    businesses: rows(saved.businesses).map((row, index) => ({
      id: text(row.id) || `biz_${index}`,
      name: text(row.name),
      entityType: text(row.entityType),
      turnover: text(row.turnover),
      netProfit: text(row.netProfit),
      ownershipPercent: text(row.ownershipPercent),
      valueOfStake: text(row.valueOfStake),
      valueUnknown: flag(row.valueUnknown),
      justification: text(row.justification),
      ...treatmentFrom(row),
    })),

    hasIP: choice(saved.hasIP),
    ipAssets: rows(saved.ipAssets).map((row, index) => ({
      id: text(row.id) || `ip_${index}`,
      name: text(row.name),
      ipType: text(row.ipType),
      value: text(row.value),
      valueUnknown: flag(row.valueUnknown),
      registrationNumber: text(row.registrationNumber),
      description: text(row.description),
      ...treatmentFrom(row),
    })),

    hasChattels: choice(saved.hasChattels),
    chattels: rows(saved.chattels).map((row, index) => ({
      id: text(row.id) || `chat_${index}`,
      description: text(row.description),
      category: text(row.category),
      value: text(row.value),
      valueUnknown: flag(row.valueUnknown),
      ...treatmentFrom(row),
    })),

    hasOtherAssets: choice(saved.hasOtherAssets),
    otherAssets: rows(saved.otherAssets).map((row, index) => ({
      id: text(row.id) || `other_${index}`,
      description: text(row.description),
      value: text(row.value),
      valueUnknown: flag(row.valueUnknown),
      ...treatmentFrom(row),
    })),
  };
}

/* -------------------------------------------------------------------------- */
/*  Small UI building blocks                                                   */
/* -------------------------------------------------------------------------- */

/** The answers are shown in the same boxes as the form, but not editable. */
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

/** A row of fields inside one list row. */
function RowGrid({ columns, children }: { columns: string; children: React.ReactNode }) {
  return (
    <div className={`mb-3.5 grid grid-cols-1 gap-3.5 items-start ${columns}`}>{children}</div>
  );
}

/** One text or number box inside a row. */
function ReadText({
  value,
  placeholder,
  info,
  type = "text",
}: {
  value: string;
  placeholder: string;
  info?: string;
  type?: string;
}) {
  return (
    <div className="w-full">
      <div className="relative w-full">
        <input
          type={type}
          value={value}
          placeholder={placeholder}
          title={info}
          disabled
          readOnly
          className={readOnlyClass(info ? "pr-9" : "")}
        />
        {info && (
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
            <Tooltip text={info} />
          </div>
        )}
      </div>
    </div>
  );
}

/** One dropdown inside a row. */
function ReadSelect({
  value,
  placeholder,
  options,
  info,
}: {
  value: string;
  placeholder: string;
  options: Option[];
  info?: string;
}) {
  return (
    <div className="w-full">
      <div className="relative w-full">
        <select
          value={value}
          disabled
          title={info}
          className={readOnlyClass(
            `appearance-none ${info ? "pr-16" : "pr-10"} cursor-pointer ${
              value ? "text-slate-900 font-medium" : "text-slate-400"
            }`,
          )}
        >
          <option value="" disabled className="text-slate-400">
            {placeholder}
          </option>
          {options.map((option) => (
            <option key={option.value} value={option.value} className="text-slate-900 font-medium">
              {option.label}
            </option>
          ))}
        </select>
        <div
          className={`pointer-events-none absolute ${
            info ? "right-9" : "right-3.5"
          } top-1/2 -translate-y-1/2 text-slate-400`}
        >
          <ChevronDown className="h-4 w-4" />
        </div>
        {info && (
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
            <Tooltip text={info} />
          </div>
        )}
      </div>
    </div>
  );
}

/** A value box with the "I am unsure" tick beside it. */
function ReadValue({
  value,
  unknown,
  placeholder,
}: {
  value: string;
  unknown: boolean;
  placeholder: string;
}) {
  return (
    <div>
      <input
        type="number"
        value={unknown ? "" : value}
        placeholder={unknown ? "Value unknown" : placeholder}
        disabled
        readOnly
        className={readOnlyClass()}
      />
      <div className="mt-2 flex items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-[12.5px] font-medium text-slate-600">
          <input
            type="checkbox"
            checked={unknown}
            disabled
            readOnly
            className="h-4 w-4 rounded-md border-slate-300 accent-indigo-600"
          />
          I am unsure of the current value.
        </label>
        <Tooltip text={TIPS.unsureValue} />
      </div>
    </div>
  );
}

/** How the partner said one asset should be treated. */
function ReadTreatment({
  row,
  label = "How should this be shared?",
  options = ALL_TREATMENTS,
  shared = true,
}: {
  row: {
    treatment: string;
    contributionText: string;
    percentageValue: string;
    customText: string;
  };
  label?: string;
  options?: Option[];
  shared?: boolean;
}) {
  const selectTip = shared ? TIPS.shared : TIPS.treated;

  return (
    <div className="mt-3.5">
      <div className="relative">
        <select
          value={row.treatment}
          disabled
          title={selectTip}
          className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13.5px] font-medium text-slate-900 shadow-2xs transition-all outline-none cursor-pointer pr-16 disabled:cursor-not-allowed disabled:opacity-70"
        >
          <option value="">{label}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <div className="pointer-events-none absolute right-9 top-1/2 -translate-y-1/2 text-slate-400">
          <ChevronDown className="h-4.5 w-4.5" />
        </div>
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
          <Tooltip text={selectTip} />
        </div>
      </div>

      {row.treatment === "Contribution" && (
        <div className="mt-3.5 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-4 shadow-xs">
          <label className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-slate-800">
            <span>Define contribution (e.g., salary, initial deposit):</span>
            <Tooltip text={shared ? TIPS.contributionShared : TIPS.contributionTreated} />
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
            <Tooltip text={shared ? TIPS.percentageShared : TIPS.percentageTreated} />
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
            <Tooltip text={shared ? TIPS.customShared : TIPS.customTreated} />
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

/** One row of a list. Nothing can be removed here. */
function RowItem({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all">
      {children}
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

/** One asset category: its own card, the yes/no answer, and the rows given. */
function Category({
  index,
  icon,
  title,
  info,
  question,
  flagValue,
  matrixTitle,
  children,
}: {
  index: number;
  icon: React.ReactNode;
  title: string;
  info: string;
  question: string;
  flagValue: string;
  matrixTitle: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_24px_rgba(99,102,241,0.06)] hover:border-slate-300/90 transition-all duration-300">
      <div className="mb-5 flex items-center gap-3.5">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${
            SECTION_BADGES[index % SECTION_BADGES.length]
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

      <div className="[&>*:last-child]:mb-0">
        <div className="mb-3 block text-[14px] sm:text-[14.5px] font-bold tracking-tight text-slate-900 leading-relaxed">
          {question}
        </div>
        <div className="mb-4 grid grid-cols-2 gap-4">
          {(["Yes", "No"] as const).map((option) => (
            <RadioCard key={option} label={option} checked={flagValue === option} />
          ))}
        </div>

        {flagValue === "Yes" && <MatrixBox title={matrixTitle}>{children}</MatrixBox>}
      </div>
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
/*  The read-only view                                                         */
/* -------------------------------------------------------------------------- */

function PartnerIndividualAssetsView() {
  const [values, setValues] = useState<AssetsForm>(EMPTY_FORM);

  const { isLoading } = useQuestionnaire({
    step: "individual_assets",
    source: "partner",
    onLoad: (section) => setValues(fromApi(section?.individualAssets)),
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
                <Landmark className="h-5 w-5" />
              </div>
              <h1 className="text-2xl sm:text-[27px] font-bold tracking-tight text-slate-900">
                Partner&apos;s Individual Assets
              </h1>
            </div>

            <p className="mt-2 pl-[58px] max-w-2xl text-[13.5px] leading-relaxed text-[#64748B]">
              A read-only view of the individual assets your partner has declared.
            </p>
          </div>

          <HeaderIllustration />
        </header>

        <div className="space-y-6">
          {/* -------------------- 1. Property & real estate -------------------- */}
          <Category
            index={0}
            icon={<Home className="h-5 w-5" />}
            title="Property & Real Estate"
            info="Include any property you own entirely or partly, including overseas properties and interests held with family members, trusts, or business partners."
            question="Do they own, partly own, or have a financial interest in any real estate / properties?"
            flagValue={values.hasRealEstate}
            matrixTitle="Properties"
          >
            {values.realEstate.map((row) => (
              <RowItem key={row.id}>
                <RowGrid columns="sm:grid-cols-2">
                  <ReadText value={row.addressLine1} placeholder="Address line 1" />
                  <ReadText value={row.addressLine2} placeholder="Address line 2 (optional)" />
                </RowGrid>

                <RowGrid columns="sm:grid-cols-3">
                  <ReadText value={row.postcode} placeholder="Postcode" />
                  <ReadSelect
                    value={row.propertyType}
                    placeholder="Property type"
                    options={PROPERTY_TYPES}
                  />
                  <ReadValue
                    value={row.value}
                    unknown={row.valueUnknown}
                    placeholder="Value (GBP)"
                  />
                </RowGrid>

                <RowGrid columns="sm:grid-cols-3">
                  <ReadText
                    value={row.mortgageBalance}
                    placeholder="Mortgage balance (£)"
                    type="number"
                  />
                  <ReadText
                    value={row.earlyPenalty}
                    placeholder="Early penalty charges (£)"
                    type="number"
                  />
                  <ReadText
                    value={row.ownershipShare}
                    placeholder="Ownership share %"
                    type="number"
                    info={TIPS.ownershipShare}
                  />
                </RowGrid>

                <RowGrid columns="sm:grid-cols-2">
                  <ReadSelect
                    value={row.ownershipMode}
                    placeholder="Ownership mode"
                    options={OWNERSHIP_MODES}
                    info={TIPS.ownershipMode}
                  />
                  <ReadSelect
                    value={row.thirdPartyInterest}
                    placeholder="Third-party interest?"
                    options={YES_NO_OPTIONS}
                    info={TIPS.thirdParty}
                  />
                </RowGrid>

                {row.ownershipMode === "Jointly" && (
                  <textarea
                    value={row.coOwnerDetails}
                    placeholder="Specify co-owner names, shares, and relationship."
                    disabled
                    readOnly
                    className={`${readOnlyTextareaClass} mb-3.5`}
                  />
                )}

                {row.thirdPartyInterest === "Yes" && (
                  <textarea
                    value={row.thirdPartyDetail}
                    placeholder="Specify who holds the interest (e.g. parent loan) and if a written agreement exists."
                    disabled
                    readOnly
                    className={`${readOnlyTextareaClass} mb-3.5`}
                  />
                )}

                <ReadTreatment row={row} />
              </RowItem>
            ))}
          </Category>

          {/* ------------------- 2. Savings & investments ---------------------- */}
          <Category
            index={1}
            icon={<ChartColumnIncreasing className="h-5 w-5" />}
            title="Savings & Investments"
            info="Include bank accounts, ISAs, investment portfolios, premium bonds, cryptocurrency holdings, and cash savings held in your sole name."
            question="Do they currently hold any personal bank accounts, cash savings, premium bonds, or investment portfolios?"
            flagValue={values.hasSavings}
            matrixTitle="Savings & investment accounts"
          >
            {values.savings.map((row) => (
              <RowItem key={row.id}>
                <RowGrid columns="sm:grid-cols-3">
                  <ReadText value={row.institution} placeholder="Institution / bank name" />
                  <ReadSelect
                    value={row.accountType}
                    placeholder="Account type"
                    options={ACCOUNT_TYPES}
                  />
                  <ReadText value={row.balance} placeholder="Balance (GBP)" type="number" />
                </RowGrid>
                <ReadTreatment row={row} />
              </RowItem>
            ))}
          </Category>

          {/* --------------- 3. Pensions & retirement funds -------------------- */}
          <Category
            index={2}
            icon={<Umbrella className="h-5 w-5" />}
            title="Pensions & Retirement Funds"
            info="Pension values may be relevant during relationship breakdowns. Please provide your most recent valuation where available."
            question="Do they hold any private, corporate, or state pension pots or retirement annuities?"
            flagValue={values.hasPensions}
            matrixTitle="Pensions"
          >
            {values.pensions.map((row) => (
              <RowItem key={row.id}>
                <RowGrid columns="sm:grid-cols-2">
                  <ReadText value={row.provider} placeholder="Pension provider name" />
                  <ReadValue
                    value={row.value}
                    unknown={row.valueUnknown}
                    placeholder="Current CETV valuation (£)"
                  />
                </RowGrid>
                <ReadTreatment row={row} />
              </RowItem>
            ))}
          </Category>

          {/* -------------------- 4. Business interests ------------------------ */}
          <Category
            index={3}
            icon={<Briefcase className="h-5 w-5" />}
            title="Business Interests"
            info="Include any companies, partnerships, sole trader businesses, or shareholdings, whether active, dormant, or awaiting sale."
            question="Are they a director, shareholder, partner, or sole trader in any active or dormant business?"
            flagValue={values.hasBusinesses}
            matrixTitle="Businesses"
          >
            {values.businesses.map((row) => (
              <RowItem key={row.id}>
                <RowGrid columns="sm:grid-cols-[2fr_1fr]">
                  <ReadText value={row.name} placeholder="Registered business name" />
                  <ReadSelect
                    value={row.entityType}
                    placeholder="Entity structure"
                    options={ENTITY_TYPES}
                  />
                </RowGrid>

                <RowGrid columns="sm:grid-cols-3">
                  <ReadText
                    value={row.turnover}
                    placeholder="Turnover (£) (optional)"
                    type="number"
                  />
                  <ReadText
                    value={row.netProfit}
                    placeholder="Net profit (£) (optional)"
                    type="number"
                  />
                  <ReadText
                    value={row.ownershipPercent}
                    placeholder="Ownership %"
                    type="number"
                    info={TIPS.ownershipShare}
                  />
                </RowGrid>

                <RowGrid columns="sm:grid-cols-2">
                  <ReadValue
                    value={row.valueOfStake}
                    unknown={row.valueUnknown}
                    placeholder="Value of stake (£)"
                  />
                  <div className="relative w-full">
                    <input
                      type="text"
                      value={row.valueUnknown ? "" : row.justification}
                      placeholder={
                        row.valueUnknown
                          ? "Not required (value unknown)"
                          : "Valuation justification (e.g. book value)"
                      }
                      title={TIPS.justification}
                      disabled
                      readOnly
                      className={readOnlyClass("pr-9")}
                    />
                    <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                      <Tooltip text={TIPS.justification} />
                    </div>
                  </div>
                </RowGrid>

                <ReadTreatment row={row} options={BUSINESS_TREATMENTS} />
              </RowItem>
            ))}
          </Category>

          {/* -------------------- 5. Intellectual property -------------------- */}
          <Category
            index={4}
            icon={<FileText className="h-5 w-5" />}
            title="Intellectual Property"
            info="Intellectual property may include patents, trademarks, copyrights, websites, software, domain names, and royalty arrangements with financial value."
            question="Do they personally own any intellectual property or licensing rights that have financial value?"
            flagValue={values.hasIP}
            matrixTitle="Intellectual property"
          >
            {values.ipAssets.map((row) => (
              <RowItem key={row.id}>
                <RowGrid columns="sm:grid-cols-[1.5fr_1fr]">
                  <ReadText value={row.name} placeholder="Intellectual property name" />
                  <ReadSelect value={row.ipType} placeholder="IP type" options={IP_TYPES} />
                </RowGrid>

                <RowGrid columns="sm:grid-cols-2">
                  <ReadValue
                    value={row.value}
                    unknown={row.valueUnknown}
                    placeholder="Estimated value (£)"
                  />
                  <ReadText
                    value={row.registrationNumber}
                    placeholder="Registration / reference number (optional)"
                  />
                </RowGrid>

                <textarea
                  value={row.description}
                  placeholder="Brief description (optional)"
                  disabled
                  readOnly
                  className={`${readOnlyTextareaClass} mb-3.5`}
                />

                <ReadTreatment
                  row={row}
                  label="How should this be treated?"
                  shared={false}
                />
              </RowItem>
            ))}
          </Category>

          {/* ------------- 6. High-value personal belongings ------------------- */}
          <Category
            index={5}
            icon={<Gem className="h-5 w-5" />}
            title="High-Value Personal Belongings"
            info="Include items valued individually at more than £5,000, such as vehicles, jewellery, artwork, watches, or digital assets."
            question="Do they own any personal belongings valued individually over £5,000 (such as vehicles, jewellery, artwork, or cryptocurrency)?"
            flagValue={values.hasChattels}
            matrixTitle="High-value items"
          >
            {values.chattels.map((row) => (
              <RowItem key={row.id}>
                <RowGrid columns="sm:grid-cols-[2fr_1.5fr_1fr]">
                  <ReadText value={row.description} placeholder="Item description / name" />
                  <ReadSelect
                    value={row.category}
                    placeholder="Category"
                    options={CHATTEL_CATEGORIES}
                  />
                  <ReadValue
                    value={row.value}
                    unknown={row.valueUnknown}
                    placeholder="Value (GBP)"
                  />
                </RowGrid>
                <ReadTreatment row={row} />
              </RowItem>
            ))}
          </Category>

          {/* ------------------- 7. Other personal assets --------------------- */}
          <Category
            index={6}
            icon={<Boxes className="h-5 w-5" />}
            title="Other Personal Assets"
            info="Include any inheritances, trust interests, offshore accounts, future entitlements, or assets not captured elsewhere in this questionnaire."
            question="Do they own or expect to receive any other assets, financial interests, inheritances, or property not listed above?"
            flagValue={values.hasOtherAssets}
            matrixTitle="Other assets"
          >
            {values.otherAssets.map((row) => (
              <RowItem key={row.id}>
                <RowGrid columns="sm:grid-cols-[2fr_1fr]">
                  <ReadText
                    value={row.description}
                    placeholder="Asset name / description (e.g. trust interest, offshore account)"
                  />
                  <ReadValue
                    value={row.value}
                    unknown={row.valueUnknown}
                    placeholder="Estimated value (GBP)"
                  />
                </RowGrid>
                <ReadTreatment
                  row={row}
                  label="How should this be treated?"
                  shared={false}
                />
              </RowItem>
            ))}
          </Category>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function PartnerIndividualAssetsPage() {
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

  return <PartnerIndividualAssetsView />;
}
