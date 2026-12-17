"use client";

import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { partyName } from "@/lib/partyNames";
import {
  CRITICAL_ILLNESS_LABELS,
  DEATH_WILLS_LABELS,
  labelFor,
} from "@/lib/matrimonialAgreementLabels";

/**
 * Staff form for the couple's joint Matrimonial Agreement & Intentions
 * (`jointInformation.matrimonialAgreement`): the same questions and answers
 * the couple chose from, read only unless CM editing is on. Each change is
 * reported as one top-level field of the section, like the other staff forms.
 *
 * The stored codes are the backend's (MatrimonialAgreementDto); an answer
 * saved under an older code is still shown, as an extra "earlier answer".
 */

type Choice = { value: string; title: string; desc: string };

const FUTURE_ASSETS_OPTIONS: Choice[] = [
  {
    value: "SeparateToAcquirer",
    title: "Keep separate",
    desc: "Each person keeps assets acquired in their own name, subject to the agreement and applicable law.",
  },
  {
    value: "FamilyUseJoint",
    title: "Family assets shared",
    desc: "Assets acquired for family use, such as a family home, are intended to be shared; other assets remain separate.",
  },
  {
    value: "PooledEqually",
    title: "Share assets equally",
    desc: "Assets acquired during the marriage are intended to be shared equally.",
  },
  { value: "Custom", title: "Other", desc: "A different arrangement, described below." },
];

const FUTURE_GIFTS_OPTIONS: Choice[] = [
  {
    value: "SeparateToRecipient",
    title: "Keep the gift separate for the person receiving it",
    desc: "The gift remains the separate property of the person who receives it.",
  },
  {
    value: "JointEqually",
    title: "Treat the gift as shared between us",
    desc: "The gift is treated as a shared asset between both of us.",
  },
  { value: "Custom", title: "Other", desc: "A different arrangement, described below." },
];

const INHERITANCE_OPTIONS: Choice[] = [
  {
    value: "NoneExpected",
    title: "No inheritance to record",
    desc: "Neither of us expects, or is currently receiving, an inheritance we wish to record.",
  },
  {
    value: "LogDetails",
    title: "Yes, we would like to provide details",
    desc: "Each expected, pending or received inheritance is recorded below.",
  },
];

const SPOUSAL_MAINTENANCE_OPTIONS: Choice[] = [
  {
    value: "MutualWaiver",
    title: "No ongoing maintenance intended – clean break",
    desc: "Neither person should pay ongoing spousal maintenance to the other.",
  },
  {
    value: "CareerSacrificeOnly",
    title: "Maintenance may be appropriate in certain circumstances",
    desc: "For example, where one person has reduced their working hours or given up their career to care for children or family.",
  },
  { value: "Custom", title: "Other", desc: "A different arrangement, described below." },
];

const CRITICAL_ILLNESS_OPTIONS: Choice[] = [
  {
    value: "ReviewAgreement",
    title: "Yes – review the agreement",
    desc: "Review the financial arrangements if either of us experiences a serious illness or disability.",
  },
  {
    value: "NoSpecificReview",
    title: "No specific review arrangement",
    desc: "No specific review arrangement for this situation.",
  },
  { value: "Custom", title: "Other", desc: "A different arrangement, described below." },
];

const DEATH_WILLS_OPTIONS: Choice[] = [
  {
    value: "FollowWills",
    title: "Follow our Wills and estate plans",
    desc: "Existing or future Wills and estate plans guide how the assets are distributed.",
  },
  {
    value: "ReviewOnDeath",
    title: "Review our arrangements if either of us dies",
    desc: "The financial arrangements and estate plans are reviewed if either of us dies.",
  },
  { value: "Custom", title: "Other", desc: "A different arrangement, described below." },
];

const REVIEW_TRIGGER_OPTIONS: Choice[] = [
  { value: "Never", title: "Never", desc: "No particular review milestones." },
  {
    value: "Standard",
    title: "Standard Life Milestones",
    desc: "The agreement is reviewed at certain major life milestones.",
  },
  { value: "Custom", title: "Custom Schedule", desc: "Their own review milestones, described below." },
];

const MILESTONE_OPTIONS = [
  { value: "child_birth", label: "Upon the birth or adoption of a child" },
  {
    value: "career_change",
    label: "Following a significant change in health, disability or ability to work",
  },
  { value: "financial_change", label: "Upon a significant change in financial circumstances" },
  { value: "5_year", label: "On our 5th wedding anniversary" },
  { value: "10_year", label: "On our 10th wedding anniversary" },
];

const INHERITANCE_STATUSES = [
  { value: "FutureExpectation", label: "Expected" },
  { value: "PendingProbate", label: "Pending (in probate or settlement)" },
  { value: "Received", label: "Received" },
];

const TREATMENTS = [
  { value: "KeepSeparate", label: "Keep Separate" },
  { value: "ShareEqually", label: "Share Equally (50/50)" },
  { value: "Contribution", label: "Split by Contribution" },
  { value: "Percentage", label: "Share by Percentage" },
  { value: "Custom", label: "Custom Arrangement" },
];

const CURRENCIES = [
  { value: "GBP", label: "GBP (£)" },
  { value: "USD", label: "USD ($)" },
  { value: "EUR", label: "EUR (€)" },
  { value: "AUD", label: "AUD ($)" },
  { value: "CAD", label: "CAD ($)" },
];

const SPECIAL_CIRCUMSTANCES: { key: string; tag: string; question: string }[] = [
  {
    key: "pregnancyOrAdoption",
    tag: "Pregnancy",
    question: "Is either of you currently pregnant, or actively pursuing adoption?",
  },
  {
    key: "sharedBusiness",
    tag: "Shared Commerce",
    question: "Do you jointly own, operate or manage a business?",
  },
  {
    key: "financialReliance",
    tag: "Financial Reliance",
    question:
      "Is either of you financially dependent on the other, unable to work, or on extended sick leave?",
  },
  {
    key: "coOwnedRealEstate",
    tag: "Co-Owned Real Estate",
    question:
      "Is your family home or another property jointly owned with someone outside your relationship?",
  },
  {
    key: "highValueAssets",
    tag: "High-Value Threshold",
    question:
      "Do your combined worldwide net assets have an estimated value of £3 million or more?",
  },
  {
    key: "priorDependents",
    tag: "Prior Dependants",
    question:
      "Does a child from either of your current or previous relationships live with you, either full-time or part-time?",
  },
];

// ── Layout pieces ───────────────────────────────────────────────────────────

const inputClasses =
  "w-full rounded-[10px] border border-slate-300 bg-white px-3.5 py-2.5 text-[0.925rem] text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-700";
const subLabelClasses = "mb-1.5 block text-[13px] font-semibold text-slate-700";

function Question({
  title,
  question,
  children,
}: {
  title: string;
  question: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <p className="mb-1 text-xs font-bold uppercase tracking-wider text-indigo-600">{title}</p>
      <p className="mb-3 text-[0.95rem] font-bold leading-snug text-slate-900">{question}</p>
      {children}
    </section>
  );
}

function Nested({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-3 rounded-r-lg border border-slate-200 border-l-4 border-l-indigo-600 bg-slate-50/70 p-4">
      {children}
    </div>
  );
}

/** Adds the saved answer when it is an older code the list no longer offers. */
function withSaved(options: Choice[], value: unknown, labels?: Record<string, string>): Choice[] {
  if (typeof value !== "string" || !value || options.some((o) => o.value === value)) {
    return options;
  }
  return [
    ...options,
    {
      value,
      title: labels ? labelFor(labels, value) : value,
      desc: "The couple's earlier answer. Choosing another option replaces it.",
    },
  ];
}

function ChoiceList({
  name,
  value,
  options,
  onSelect,
}: {
  name: string;
  value: unknown;
  options: Choice[];
  onSelect: (value: string) => void;
}) {
  return (
    <div className="space-y-2" role="radiogroup">
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <label
            key={option.value}
            className={`flex items-start gap-3 rounded-lg border p-3 transition ${
              selected
                ? "border-indigo-600 bg-indigo-50/40 ring-1 ring-indigo-500/20"
                : "border-slate-200 bg-white"
            } has-[:disabled]:cursor-not-allowed has-[:enabled]:cursor-pointer`}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={selected}
              onChange={() => onSelect(option.value)}
              className="mt-1 h-4 w-4 shrink-0 accent-indigo-600"
            />
            <span>
              <span className="block text-sm font-bold text-slate-900">{option.title}</span>
              <span className="mt-0.5 block text-[12.5px] leading-relaxed text-slate-500">
                {option.desc}
              </span>
            </span>
          </label>
        );
      })}
    </div>
  );
}

function TextBox({
  label,
  value,
  onChange,
  rows = 3,
  required,
  placeholder,
}: {
  label: string;
  value: unknown;
  onChange: (value: string) => void;
  rows?: number;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <div>
      <label className={subLabelClasses}>
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      <textarea
        rows={rows}
        value={typeof value === "string" ? value : ""}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputClasses} resize-y`}
      />
    </div>
  );
}

const isBlank = (v: unknown) =>
  v === undefined ||
  v === null ||
  v === "" ||
  (typeof v === "object" && !Array.isArray(v) && Object.keys(v as object).length === 0);

const makeId = () => `inh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

const blankInheritance = () => ({
  id: makeId(),
  recipientPartner: "",
  inheritanceStatus: "",
  composition: "",
  originalAmount: "",
  originalCurrency: "GBP",
  gbpEquivalent: "",
  basisOfEstimate: "",
  treatment: "",
  contributionText: "",
  percentageValue: "",
  customText: "",
});

// ── Saving ──────────────────────────────────────────────────────────────────

/** The answers the couple's own form requires on every inheritance row. */
const REQUIRED_ROW_FIELDS: [string, string][] = [
  ["recipientPartner", "who it is for"],
  ["inheritanceStatus", "its status"],
  ["composition", "what it consists of"],
  ["treatment", "how it should be treated"],
];

/**
 * Row answers the database only accepts as one of its codes. Left blank they
 * are sent as null: the database refuses "" there, and a refused save comes
 * back as a bare server error.
 */
const ROW_CODE_FIELDS = ["inheritanceStatus", "originalCurrency", "treatment"];

const listOf = (items: string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}` : items[0];

/**
 * The staff form's answers -> the body for
 * POST /cases/{id}/questionnaire/matrimonial-agreement, held to the same rules
 * as the couple's own page: inheritances are only sent while "provide
 * details" is chosen, and each one needs the answers that page asks for.
 * Throws an Error that says what to fill in when they are missing.
 */
export function matrimonialAgreementPayload(data: Record<string, any> | null | undefined) {
  const d: Record<string, any> = data && typeof data === "object" ? data : {};
  const logging = d.inheritanceSelection === "LogDetails";
  const rows: Record<string, any>[] =
    logging && Array.isArray(d.inheritanceEntries) ? d.inheritanceEntries : [];

  if (logging && rows.length === 0) {
    throw new Error(
      "Matrimonial Agreement: add at least one inheritance, or choose \"No inheritance to record\".",
    );
  }
  rows.forEach((row, index) => {
    const missing = REQUIRED_ROW_FIELDS.filter(([key]) => !String(row?.[key] ?? "").trim()).map(
      ([, label]) => label,
    );
    if (missing.length) {
      throw new Error(
        `Matrimonial Agreement, Inheritance ${index + 1} still needs ${listOf(missing)}. Fill these in, or remove the inheritance, before saving.`,
      );
    }
  });

  return {
    ...d,
    inheritanceEntries: rows.map((row) => {
      const next = { ...row };
      for (const key of ROW_CODE_FIELDS) if (next[key] === "") next[key] = null;
      return next;
    }),
  };
}

// ── The form ────────────────────────────────────────────────────────────────

export default function MatrimonialAgreementFields({
  data,
  caseData,
  readOnly,
  onChange,
}: {
  data: Record<string, any> | null | undefined;
  /** The case, for the partners' names in the inheritance Recipient list. */
  caseData?: any;
  readOnly: boolean;
  onChange: (field: string, value: any) => void;
}) {
  const d: Record<string, any> = data && typeof data === "object" ? data : {};

  if (readOnly && isBlank(data)) {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
        The couple has not completed Matrimonial Agreement &amp; Intentions yet.
      </div>
    );
  }

  /** A choice whose "Other" opens a text box: leaving "Other" clears the box. */
  const choose = (field: string, value: string, customField?: string) => {
    onChange(field, value);
    if (customField && value !== "Custom" && d[customField]) onChange(customField, "");
  };

  const entries: Record<string, any>[] = Array.isArray(d.inheritanceEntries)
    ? d.inheritanceEntries
    : [];
  const setEntries = (next: Record<string, any>[]) => onChange("inheritanceEntries", next);
  const updateEntry = (index: number, patch: Record<string, any>) =>
    setEntries(entries.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const milestones: string[] = Array.isArray(d.standardMilestones) ? d.standardMilestones : [];
  const circumstances: Record<string, string> =
    d.specialCircumstances && typeof d.specialCircumstances === "object"
      ? d.specialCircumstances
      : {};
  const anyFlagged = Object.values(circumstances).some((v) => v === "Yes");

  // Stored as "Partner 1" / "Partner 2"; shown with each partner's name only.
  const recipients = [
    { value: "Partner 1", label: partyName(caseData, "P1") },
    { value: "Partner 2", label: partyName(caseData, "P2") },
  ];

  return (
    <fieldset disabled={readOnly} className="m-0 min-w-0 space-y-5 border-0 p-0">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Matrimonial Agreement &amp; Intentions</h2>
        <p className="mt-1 text-sm text-slate-500">
          The couple&apos;s joint answers.{" "}
          {readOnly ? "Read only." : "Changes are saved with Save Form or Submit Changes."}
        </p>
      </div>

      <Question
        title="1. Future Acquired Assets & Debts"
        question="How would you like assets and debts acquired during your marriage to be treated if you separate?"
      >
        <ChoiceList
          name="futureAssetsTreatment"
          value={d.futureAssetsTreatment}
          options={withSaved(FUTURE_ASSETS_OPTIONS, d.futureAssetsTreatment)}
          onSelect={(v) => choose("futureAssetsTreatment", v, "customFutureAssets")}
        />
        {d.futureAssetsTreatment === "Custom" && (
          <Nested>
            <TextBox
              label="Custom arrangement for future assets"
              required
              value={d.customFutureAssets}
              onChange={(v) => onChange("customFutureAssets", v)}
            />
          </Nested>
        )}
      </Question>

      <Question
        title="2. Future Gifts"
        question="How would you like significant gifts received by either of you during your marriage to be treated if you separate?"
      >
        <ChoiceList
          name="futureGiftsTreatment"
          value={d.futureGiftsTreatment}
          options={withSaved(FUTURE_GIFTS_OPTIONS, d.futureGiftsTreatment)}
          onSelect={(v) => choose("futureGiftsTreatment", v, "customFutureGifts")}
        />
        {d.futureGiftsTreatment === "Custom" && (
          <Nested>
            <TextBox
              label="Custom arrangement for future gifts"
              required
              value={d.customFutureGifts}
              onChange={(v) => onChange("customFutureGifts", v)}
            />
          </Nested>
        )}
      </Question>

      <Question
        title="3. Future Inheritances"
        question="Do either of you expect to receive, or are you currently receiving, an inheritance?"
      >
        <ChoiceList
          name="inheritanceSelection"
          value={d.inheritanceSelection}
          options={withSaved(INHERITANCE_OPTIONS, d.inheritanceSelection)}
          onSelect={(v) => {
            onChange("inheritanceSelection", v);
            // Recording details with nothing listed says nothing: open a row.
            // Any other answer clears the list, as on the couple's own page.
            if (v === "LogDetails") {
              if (entries.length === 0) setEntries([blankInheritance()]);
            } else if (entries.length) {
              setEntries([]);
            }
          }}
        />

        {d.inheritanceSelection === "LogDetails" && (
          <div className="mt-4 space-y-3">
            {entries.map((row, index) => {
              const gbp = (row.originalCurrency || "GBP") === "GBP";
              return (
                <div
                  key={row.id || index}
                  className="relative rounded-lg border border-slate-200 bg-slate-50/50 p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Inheritance {index + 1}
                    </p>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => setEntries(entries.filter((_, i) => i !== index))}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700"
                      >
                        <Trash2 size={14} /> Remove
                      </button>
                    )}
                  </div>

                  <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className={subLabelClasses}>Recipient Partner</label>
                      <select
                        value={row.recipientPartner ?? ""}
                        onChange={(e) => updateEntry(index, { recipientPartner: e.target.value })}
                        className={inputClasses}
                      >
                        <option value="">Select Recipient</option>
                        {recipients.map((r) => (
                          <option key={r.value} value={r.value}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={subLabelClasses}>Inheritance Status</label>
                      <select
                        value={row.inheritanceStatus ?? ""}
                        onChange={(e) => updateEntry(index, { inheritanceStatus: e.target.value })}
                        className={inputClasses}
                      >
                        <option value="">Select Status</option>
                        {INHERITANCE_STATUSES.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className={subLabelClasses}>Inheritance Composition</label>
                    <input
                      type="text"
                      value={row.composition ?? ""}
                      placeholder="e.g., Family estate, cash, property or real estate portfolio"
                      onChange={(e) => updateEntry(index, { composition: e.target.value })}
                      className={inputClasses}
                    />
                  </div>

                  <div className={`mb-3 grid grid-cols-1 gap-3 ${gbp ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
                    <div>
                      <label className={subLabelClasses}>
                        Inheritance Amount <span className="font-normal text-slate-400">(optional)</span>
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={row.originalAmount ?? ""}
                        onChange={(e) =>
                          // In GBP the amount is its own estimated pound value.
                          updateEntry(index, {
                            originalAmount: e.target.value,
                            ...(gbp ? { gbpEquivalent: e.target.value } : {}),
                          })
                        }
                        className={inputClasses}
                      />
                    </div>
                    <div>
                      <label className={subLabelClasses}>Currency</label>
                      <select
                        value={row.originalCurrency || "GBP"}
                        onChange={(e) =>
                          updateEntry(index, {
                            originalCurrency: e.target.value,
                            gbpEquivalent: e.target.value === "GBP" ? row.originalAmount ?? "" : "",
                          })
                        }
                        className={inputClasses}
                      >
                        {CURRENCIES.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    {!gbp && (
                      <div>
                        <label className={subLabelClasses}>Estimated Value (£)</label>
                        <input
                          type="number"
                          min={0}
                          value={row.gbpEquivalent ?? ""}
                          placeholder="Approximate £ equivalent"
                          onChange={(e) => updateEntry(index, { gbpEquivalent: e.target.value })}
                          className={inputClasses}
                        />
                      </div>
                    )}
                  </div>

                  <div className="mb-3">
                    <TextBox
                      label="Basis of Estimate (optional)"
                      rows={2}
                      value={row.basisOfEstimate}
                      onChange={(v) => updateEntry(index, { basisOfEstimate: v })}
                    />
                  </div>

                  <div>
                    <label className={subLabelClasses}>Future Matrimonial Treatment</label>
                    <select
                      value={row.treatment ?? ""}
                      onChange={(e) =>
                        // Only the follow-up for the chosen treatment is kept.
                        updateEntry(index, {
                          treatment: e.target.value,
                          contributionText: e.target.value === "Contribution" ? row.contributionText ?? "" : "",
                          percentageValue: e.target.value === "Percentage" ? row.percentageValue ?? "" : "",
                          customText: e.target.value === "Custom" ? row.customText ?? "" : "",
                        })
                      }
                      className={inputClasses}
                    >
                      <option value="">How should this inheritance be treated?</option>
                      {TREATMENTS.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>

                    {row.treatment === "Contribution" && (
                      <Nested>
                        <label className={subLabelClasses}>Contribution Formula</label>
                        <input
                          type="text"
                          value={row.contributionText ?? ""}
                          onChange={(e) => updateEntry(index, { contributionText: e.target.value })}
                          className={inputClasses}
                        />
                      </Nested>
                    )}
                    {row.treatment === "Percentage" && (
                      <Nested>
                        <label className={subLabelClasses}>Percentage Split</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={row.percentageValue ?? ""}
                          placeholder="Percentage (%)"
                          onChange={(e) => updateEntry(index, { percentageValue: e.target.value })}
                          className={inputClasses}
                        />
                      </Nested>
                    )}
                    {row.treatment === "Custom" && (
                      <Nested>
                        <TextBox
                          label="Custom Arrangement"
                          rows={2}
                          value={row.customText}
                          onChange={(v) => updateEntry(index, { customText: v })}
                        />
                      </Nested>
                    )}
                  </div>
                </div>
              );
            })}

            {entries.length === 0 && readOnly && (
              <p className="text-sm text-slate-500">No inheritance entries recorded.</p>
            )}

            {!readOnly && (
              <button
                type="button"
                onClick={() => setEntries([...entries, blankInheritance()])}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-indigo-500 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-600 hover:bg-indigo-50/50"
              >
                <Plus size={16} /> Add Inheritance Entry
              </button>
            )}
          </div>
        )}
      </Question>

      <Question
        title="4. Spousal Maintenance"
        question="What is your intended approach to spousal maintenance if you separate?"
      >
        <ChoiceList
          name="spousalMaintenanceIntention"
          value={d.spousalMaintenanceIntention}
          options={withSaved(SPOUSAL_MAINTENANCE_OPTIONS, d.spousalMaintenanceIntention)}
          onSelect={(v) => choose("spousalMaintenanceIntention", v, "customSpousalMaintenance")}
        />
        {d.spousalMaintenanceIntention === "Custom" && (
          <Nested>
            <TextBox
              label="Custom maintenance arrangement"
              required
              value={d.customSpousalMaintenance}
              onChange={(v) => onChange("customSpousalMaintenance", v)}
            />
          </Nested>
        )}
      </Question>

      <Question
        title="5. Health & Critical Illness"
        question="Should a serious illness or disability affecting either of you be considered when reviewing your agreement?"
      >
        <ChoiceList
          name="criticalIllnessSafeguard"
          value={d.criticalIllnessSafeguard}
          options={withSaved(CRITICAL_ILLNESS_OPTIONS, d.criticalIllnessSafeguard, CRITICAL_ILLNESS_LABELS)}
          onSelect={(v) => choose("criticalIllnessSafeguard", v, "customHealthSafeguards")}
        />
        {d.criticalIllnessSafeguard === "Custom" && (
          <Nested>
            <TextBox
              label="Custom safeguards"
              required
              value={d.customHealthSafeguards}
              onChange={(v) => onChange("customHealthSafeguards", v)}
            />
          </Nested>
        )}
      </Question>

      <Question
        title="6. Death & Wills"
        question="How would you like your financial arrangements to be considered if either of you dies during the marriage?"
      >
        <ChoiceList
          name="deathWillsAlignment"
          value={d.deathWillsAlignment}
          options={withSaved(DEATH_WILLS_OPTIONS, d.deathWillsAlignment, DEATH_WILLS_LABELS)}
          onSelect={(v) => choose("deathWillsAlignment", v, "customDeathWills")}
        />
        {d.deathWillsAlignment === "Custom" && (
          <Nested>
            <TextBox
              label="Custom arrangement"
              required
              value={d.customDeathWills}
              onChange={(v) => onChange("customDeathWills", v)}
            />
          </Nested>
        )}
      </Question>

      <Question title="7. Review of the Agreement" question="When should this agreement be reviewed?">
        <ChoiceList
          name="reviewTriggerType"
          value={d.reviewTriggerType}
          options={withSaved(REVIEW_TRIGGER_OPTIONS, d.reviewTriggerType)}
          onSelect={(v) => {
            onChange("reviewTriggerType", v);
            // Milestones belong to "Standard" and the text box to "Custom".
            if (v === "Standard" && milestones.length === 0) {
              onChange("standardMilestones", MILESTONE_OPTIONS.map((m) => m.value));
            }
            if (v !== "Standard" && milestones.length) onChange("standardMilestones", []);
            if (v !== "Custom" && d.customReviewTriggers) onChange("customReviewTriggers", "");
          }}
        />
        {d.reviewTriggerType === "Standard" && (
          <Nested>
            <p className="mb-2 text-xs font-semibold text-slate-700">Milestones that apply:</p>
            <div className="space-y-2">
              {MILESTONE_OPTIONS.map((m) => (
                <label key={m.value} className="flex items-center gap-2.5 text-sm text-slate-800">
                  <input
                    type="checkbox"
                    checked={milestones.includes(m.value)}
                    onChange={(e) =>
                      onChange(
                        "standardMilestones",
                        e.target.checked
                          ? [...milestones, m.value]
                          : milestones.filter((x) => x !== m.value),
                      )
                    }
                    className="h-4 w-4 accent-indigo-600"
                  />
                  {m.label}
                </label>
              ))}
            </div>
          </Nested>
        )}
        {d.reviewTriggerType === "Custom" && (
          <Nested>
            <TextBox
              label="Review milestones"
              required
              value={d.customReviewTriggers}
              onChange={(v) => onChange("customReviewTriggers", v)}
            />
          </Nested>
        )}
      </Question>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <p className="mb-3 text-xs font-bold uppercase tracking-wider text-indigo-600">
          8. Special Circumstances &amp; Case Complexity
        </p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {SPECIAL_CIRCUMSTANCES.map((q) => (
            <div key={q.key} className="rounded-lg border border-slate-200 p-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{q.tag}</p>
              <p className="mb-2 mt-0.5 text-sm font-semibold text-slate-900">{q.question}</p>
              <div className="flex gap-4" role="radiogroup">
                {(["Yes", "No"] as const).map((option) => (
                  <label key={option} className="flex items-center gap-2 text-sm text-slate-800">
                    <input
                      type="radio"
                      name={`specialCircumstances.${q.key}`}
                      checked={circumstances[q.key] === option}
                      onChange={() =>
                        onChange("specialCircumstances", { ...circumstances, [q.key]: option })
                      }
                      className="h-4 w-4 accent-indigo-600"
                    />
                    {option}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4">
          <TextBox
            label="Additional Information for the Legal Team"
            rows={4}
            required={anyFlagged}
            value={d.specialCircumstancesOverview}
            onChange={(v) => onChange("specialCircumstancesOverview", v)}
          />
        </div>
      </section>
    </fieldset>
  );
}
