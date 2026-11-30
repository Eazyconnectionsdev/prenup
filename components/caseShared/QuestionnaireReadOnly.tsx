"use client";

import React from "react";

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
  ["originalAmount", "Inheritance amount"],
  ["originalCurrency", "Currency"],
  ["gbpEquivalent", "Estimated value (£)"],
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
  const personName = (u: any) =>
    u && typeof u === "object"
      ? [u.firstName, u.middleName, u.lastName].filter(Boolean).join(" ").trim()
      : "";
  const recipientLabel = (v: string) => {
    const name =
      v === "Partner 1"
        ? personName(caseData?.owner)
        : v === "Partner 2"
          ? personName(caseData?.invitedUser) || caseData?.invitedEmail
          : "";
    return name ? `${name} (${v})` : formatValue(v);
  };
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

const PRE_LAWYER_LABELS: Record<string, string> = {
  complianceParticipation: "Participating voluntarily",
  compliancePurpose: "Understands the purpose of the agreement",
  complianceFreeWill: "Entering the agreement of their own free will",
  complianceLegalOpportunity: "Has had the opportunity to take legal advice",
  weddingTimingAssessment: "Time until the ceremony",
  complianceRadmacherUnderstanding: "Understands Radmacher v Granatino",
  complianceCourtDiscretion: "Understands the court's discretion",
  complianceFinancialImpact: "Understands the financial impact",
  compliancePodeUtilization: "Use of the agreement",
  userAge: "Age",
  partnerAge: "Partner's age",
  relationshipDuration: "Length of the relationship",
  medicalExists: "Medical conditions",
  medicalDetails: "Medical details",
  housingNeeds: "Housing needs",
  incomeNeeds: "Income needs",
  pensionNeeds: "Pension needs",
  complianceDisclosureScope: "Full financial disclosure given",
  complianceDigitalAssets: "Digital assets",
  complianceDigitalAssetsDetails: "Digital assets details",
  complianceCorporateRestrictions: "Corporate restrictions",
  complianceCorporateRestrictionsDetails: "Corporate restrictions details",
  complianceWorldwideScope: "Worldwide assets included",
  complianceDataAccuracy: "Information is accurate",
  finalDeclarationSignature: "Final declaration signed",
};

function PreLawyerSide({
  title,
  q,
}: {
  title: string;
  q: any;
}) {
  const responses: Record<string, any> = q?.responses || {};
  const keys = [
    ...Object.keys(PRE_LAWYER_LABELS).filter((k) => k in responses),
    ...Object.keys(responses).filter((k) => !(k in PRE_LAWYER_LABELS)),
  ];
  const submittedAt = q?.submittedAt ? new Date(q.submittedAt).toLocaleDateString("en-GB") : null;

  return (
    <Section title={title}>
      <Row
        label="Status"
        value={q?.submitted ? `Submitted${submittedAt ? ` on ${submittedAt}` : ""}` : "Not submitted yet"}
      />
      {keys.length === 0 && Array.isArray(q?.answers) && q.answers.length > 0 && (
        <Row label="Answers" value={q.answers.join("\n")} />
      )}
      {keys.map((k) => (
        <Row key={k} label={PRE_LAWYER_LABELS[k] || humanize(k)} value={formatValue(responses[k])} />
      ))}
    </Section>
  );
}

export function PreLawyerQuestionnaireView({ caseData }: { caseData: any }) {
  const personName = (u: any) =>
    u && typeof u === "object"
      ? [u.firstName, u.middleName, u.lastName].filter(Boolean).join(" ").trim()
      : "";
  const p1 = personName(caseData?.owner) || "Partner 1";
  const p2 = personName(caseData?.invitedUser) || caseData?.invitedEmail || "Partner 2";
  return (
    <div className="space-y-4">
      <ReadOnlyNote text="Read only. Each partner completes their own pre-lawyer questionnaire." />
      <PreLawyerSide title={`Partner 1 — ${p1}`} q={caseData?.preQuestionnaireUser1} />
      <PreLawyerSide title={`Partner 2 — ${p2}`} q={caseData?.preQuestionnaireUser2} />
    </div>
  );
}
