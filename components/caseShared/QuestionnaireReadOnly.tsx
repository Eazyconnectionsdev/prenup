"use client";

import React from "react";
import { partyNameForValue } from "@/lib/partyNames";
import PreLawyerQuestionnaireForm from "@/components/questionnaire/forms/PreLawyerQuestionnaireForm";

/**
 * Read-only views of the questionnaires that have no form component on the
 * staff side: the joint Matrimonial Agreement & Intentions answers and each
 * partner's pre-lawyer questionnaire. Used by the case manager, admin and
 * lawyer case pages; nothing here can change the answers.
 */

// ── Formatting ──────────────────────────────────────────────────────────────

/** "SeparateToAcquirer" / "highValueAssets" -> "Separate To Acquirer" / "High Value Assets" */
function humanize(value: string): string {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());
}

const isEmpty = (v: unknown) =>
  v === undefined ||
  v === null ||
  v === "" ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === "object" && !Array.isArray(v) && Object.keys(v as object).length === 0);

function formatValue(v: unknown, valueLabels?: Record<string, string>): string {
  if (isEmpty(v)) return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (Array.isArray(v)) return v.map((x) => formatValue(x, valueLabels)).join(", ");
  const s = String(v);
  if (valueLabels?.[s]) return valueLabels[s];
  // Enum-like single words (no spaces) read better split up; free text is kept as typed.
  return /^[A-Za-z][A-Za-z0-9]*$/.test(s) && /[a-z][A-Z]/.test(s) ? humanize(s) : s;
}

// ── Layout pieces ───────────────────────────────────────────────────────────

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-[minmax(0,280px)_1fr] sm:gap-4">
      <dt className="text-xs font-semibold text-slate-500">{label}</dt>
      <dd className="whitespace-pre-wrap break-words text-sm text-slate-900">{value}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <h3 className="border-b border-slate-100 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-900">
        {title}
      </h3>
      <dl className="divide-y divide-slate-100 px-5">{children}</dl>
    </section>
  );
}

function ReadOnlyNote({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
      {text}
    </div>
  );
}

// ── Matrimonial Agreement & Intentions ──────────────────────────────────────

const MATRIMONIAL_GROUPS: { title: string; fields: [string, string][] }[] = [
  {
    title: "1. Future Assets",
    fields: [
      ["futureAssetsTreatment", "How future assets should be treated"],
      ["customFutureAssets", "Custom arrangement"],
    ],
  },
  {
    title: "2. Future Gifts",
    fields: [
      ["futureGiftsTreatment", "How future gifts should be treated"],
      ["customFutureGifts", "Custom arrangement"],
    ],
  },
  {
    title: "3. Future Inheritances",
    fields: [["inheritanceSelection", "Inheritance position"]],
  },
  {
    title: "4. Spousal Maintenance",
    fields: [
      ["spousalMaintenanceIntention", "Maintenance intention"],
      ["customSpousalMaintenance", "Custom arrangement"],
    ],
  },
  {
    title: "5. Health & Critical Illness",
    fields: [
      ["criticalIllnessSafeguard", "Critical illness safeguard"],
      ["customHealthSafeguards", "Custom safeguards"],
    ],
  },
  {
    title: "6. Death & Wills",
    fields: [["deathWillsAlignment", "How wills should align"]],
  },
  {
    title: "7. Review of the Agreement",
    fields: [
      ["reviewTriggerType", "When the agreement should be reviewed"],
      ["standardMilestones", "Review milestones"],
      ["customReviewTriggers", "Custom review triggers"],
    ],
  },
];

const SPECIAL_CIRCUMSTANCES: [string, string][] = [
  ["pregnancyOrAdoption", "Pregnancy — Is either of you currently pregnant, or actively pursuing adoption?"],
  ["sharedBusiness", "Shared Commerce — Do you jointly own, operate or manage a business?"],
  ["financialReliance", "Financial Reliance — Is either of you financially dependent on the other, unable to work, or on extended sick leave?"],
  ["coOwnedRealEstate", "Co-Owned Real Estate — Is your family home or another property jointly owned with someone outside your relationship?"],
  ["highValueAssets", "High-Value Threshold — Do your combined worldwide net assets have an estimated value of £3 million or more?"],
  ["priorDependents", "Prior Dependants — Does a child from either of your current or previous relationships live with you?"],
];

const INHERITANCE_FIELDS: [string, string][] = [
  ["recipientPartner", "Recipient"],
  ["inheritanceStatus", "Status"],
  ["composition", "Composition"],
  // Always the GBP value: set from the amount for GBP rows, and the £ estimate for older foreign-currency rows.
  ["gbpEquivalent", "Estimated inheritance value (GBP)"],
  ["basisOfEstimate", "Basis of estimate"],
  ["treatment", "Future matrimonial treatment"],
  ["contributionText", "Contribution"],
  ["percentageValue", "Percentage"],
  ["customText", "Custom arrangement"],
];

const INHERITANCE_VALUE_LABELS: Record<string, string> = {
  FutureExpectation: "Future expectation (anticipated in the future)",
  PendingProbate: "Pending / in progress (in probate or settlement)",
  NoneExpected: "No inheritance to record",
  LogDetails: "Inheritance details recorded",
};

export function MatrimonialAgreementView({
  data,
  caseData,
}: {
  data: Record<string, any> | null | undefined;
  caseData?: any;
}) {
  if (isEmpty(data)) {
    return <ReadOnlyNote text="The couple has not completed Matrimonial Agreement & Intentions yet." />;
  }
  const d = data as Record<string, any>;
  // Stored as "Partner 1" / "Partner 2"; shown as just the partner's name.
  const recipientLabel = (v: string) =>
    v === "Partner 1" || v === "Partner 2" ? partyNameForValue(caseData, v) : formatValue(v);
  const entries: any[] = Array.isArray(d.inheritanceEntries) ? d.inheritanceEntries : [];
  const circumstances = d.specialCircumstances || {};

  return (
    <div className="space-y-4">
      <ReadOnlyNote text="Read only. These are the answers the couple submitted." />

      {MATRIMONIAL_GROUPS.map((g) => (
        <Section key={g.title} title={g.title}>
          {g.fields
            .filter(([key], i) => i === 0 || !isEmpty(d[key]))
            .map(([key, label]) => (
              <Row key={key} label={label} value={formatValue(d[key], INHERITANCE_VALUE_LABELS)} />
            ))}
          {g.title.startsWith("3.") &&
            entries.map((row, i) => (
              <div key={row.id || i} className="py-3">
                <p className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Inheritance {i + 1}
                </p>
                <dl className="divide-y divide-slate-100 rounded-lg border border-slate-100 px-4">
                  {INHERITANCE_FIELDS.filter(([key]) => !isEmpty(row[key])).map(([key, label]) => (
                    <Row
                      key={key}
                      label={label}
                      value={
                        key === "recipientPartner"
                          ? recipientLabel(row[key])
                          : formatValue(row[key], INHERITANCE_VALUE_LABELS)
                      }
                    />
                  ))}
                </dl>
              </div>
            ))}
        </Section>
      ))}

      <Section title="8. Special Circumstances">
        {SPECIAL_CIRCUMSTANCES.map(([key, label]) => (
          <Row key={key} label={label} value={formatValue(circumstances[key])} />
        ))}
        <Row
          label="Additional information for the legal team"
          value={formatValue(d.specialCircumstancesOverview)}
        />
      </Section>
    </div>
  );
}

// ── Pre-lawyer questionnaire ────────────────────────────────────────────────

type PreLawyerSlot = {
  responses?: Record<string, any>;
  submitted?: boolean;
  submittedAt?: string | null;
  draftSavedAt?: string | null;
  started?: boolean;
  hidden?: boolean;
} | null | undefined;

function slotStatus(q: PreLawyerSlot): { label: string; tone: string } {
  const when = (d?: string | null) =>
    d ? new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "";
  if (q?.submitted) {
    return { label: `Submitted${q.submittedAt ? ` on ${when(q.submittedAt)}` : ""}`, tone: "bg-[#E6F6EC] text-[#17643E]" };
  }
  const started = q?.started || q?.draftSavedAt || Object.keys(q?.responses ?? {}).length > 0;
  if (started) {
    return {
      label: `In progress${q?.draftSavedAt ? `, last saved ${when(q.draftSavedAt)}` : ""}`,
      tone: "bg-[#FFF0E3] text-[#A65320]",
    };
  }
  return { label: "Not started", tone: "bg-slate-100 text-slate-600" };
}

/**
 * Each partner's pre-lawyer questionnaire for the case manager, admin and
 * lawyer case pages: the partner's own form (PreLawyerQuestionnaireForm) in
 * review mode, so it always matches what the partner filled in. Nobody here
 * can change it. Staff see both partners; a lawyer is sent only the partner
 * they act for (the server withholds the other, marked `hidden`).
 */
export function PreLawyerQuestionnaireView({ caseData }: { caseData: any }) {
  const personName = (u: any) =>
    u && typeof u === "object"
      ? [u.firstName, u.middleName, u.lastName].filter(Boolean).join(" ").trim()
      : "";
  const sides = [
    { key: "P1", title: `Partner 1 — ${personName(caseData?.owner) || "Partner 1"}`, q: caseData?.preQuestionnaireUser1 as PreLawyerSlot },
    {
      key: "P2",
      title: `Partner 2 — ${personName(caseData?.invitedUser) || caseData?.invitedEmail || "Partner 2"}`,
      q: caseData?.preQuestionnaireUser2 as PreLawyerSlot,
    },
  ].filter((s) => !s.q?.hidden);
  const [active, setActive] = React.useState(sides[0]?.key ?? "P1");
  const current = sides.find((s) => s.key === active) ?? sides[0];
  const isPostnup = String(caseData?.agreementType ?? "").startsWith("postnup");

  if (!current) {
    return <ReadOnlyNote text="There is no pre-lawyer questionnaire to show." />;
  }
  const status = slotStatus(current.q);
  const answered = Object.keys(current.q?.responses ?? {}).length > 0;

  return (
    <div className="space-y-4">
      <ReadOnlyNote text="Read only. Each partner completes their own pre-lawyer questionnaire. Green answers are confirmations; anything else is highlighted with its colour and tag." />

      {sides.length > 1 && (
        <div role="tablist" className="flex flex-wrap gap-2">
          {sides.map((s) => (
            <button
              key={s.key}
              type="button"
              role="tab"
              aria-selected={s.key === current.key}
              onClick={() => setActive(s.key)}
              className={`rounded-lg px-4 py-2 text-xs font-bold transition cursor-pointer ${
                s.key === current.key
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {s.title}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3">
        <span className="text-sm font-bold text-slate-900">{current.title}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${status.tone}`}>{status.label}</span>
      </div>

      {answered ? (
        <PreLawyerQuestionnaireForm
          key={current.key}
          embedded
          review
          isPostnup={isPostnup}
          initialValues={current.q?.responses}
        />
      ) : (
        <ReadOnlyNote text="No answers yet." />
      )}
    </div>
  );
}
