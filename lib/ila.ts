import type { CaseApproval } from "@/types/store/cases-slice";
import type { LawyerOption, PreQuestionnaireSlot } from "@/types/dashboard/lawyer-selection";
import { resolvePartyInformation } from "@/lib/caseSections";

/**
 * The independent-legal-advice stage opens once both partners have confirmed
 * the agreement (the handshake) and the case manager has approved the case --
 * the same point at which the backend moves the case to LAWYERS_ASSIGNED.
 * Mirrors `assertPreLawyerStageOpen` in cases.service.ts.
 */
export function getIlaGate(approval?: CaseApproval | null) {
  const handshakeDone = Boolean(
    approval?.user1Approved && approval?.user2Approved,
  );
  const caseManagerApproved = Boolean(approval?.caseManagerApproved);

  return {
    handshakeDone,
    caseManagerApproved,
    unlocked: handshakeDone && caseManagerApproved,
    reason: !handshakeDone
      ? "Both you and your partner need to confirm the agreement in Final Review before this step opens."
      : !caseManagerApproved
        ? "Your case manager is reviewing the agreement. This step opens as soon as they approve it."
        : null,
  };
}

/** Pick the viewer's own slot, or their partner's, from the case. */
export function pickPreQuestionnaire(
  endUserType: string | null | undefined,
  user1?: unknown,
  user2?: unknown,
  which: "mine" | "partner" = "mine",
): PreQuestionnaireSlot {
  const { mine, theirs } = resolvePartyInformation<PreQuestionnaireSlot>(
    endUserType,
    user1 as PreQuestionnaireSlot | undefined,
    user2 as PreQuestionnaireSlot | undefined,
  );
  return which === "mine" ? mine : theirs;
}

/** The populated lawyer object, or null when nothing has been chosen. */
export function asLawyer(
  selected: PreQuestionnaireSlot["selectedLawyer"],
): LawyerOption | null {
  if (!selected || typeof selected === "string") return null;
  return selected;
}

/** The id of the lawyer's firm, or "" when it is not known. */
export function lawyerFirmId(lawyer?: LawyerOption | null): string {
  const company = lawyer?.company;
  if (!company) return "";
  return typeof company === "string" ? company : String(company._id ?? "");
}

export function lawyerFirmName(lawyer?: LawyerOption | null): string {
  const company = lawyer?.company;
  if (!company || typeof company === "string") return "";
  return company.name ?? "";
}

export function lawyerInitials(name?: string | null): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = [parts[0]?.[0], parts[parts.length - 1]?.[0]]
    .filter(Boolean)
    .join("");
  return (letters || name[0]).toUpperCase();
}

/**
 * Human-readable labels for the pre-lawyer questionnaire, in the order the
 * form asks them. Drives the read-only partner view.
 */
export const PRE_LAWYER_SECTIONS: {
  title: string;
  fields: { key: string; label: string }[];
}[] = [
  {
    title: "Part 1 — Participation & Free Will",
    fields: [
      { key: "complianceParticipation", label: "Personal participation" },
      { key: "compliancePurpose", label: "Purpose of this questionnaire" },
      { key: "complianceFreeWill", label: "Voluntary participation" },
      { key: "compliancePressure", label: "Pressure to enter the agreement" },
      {
        key: "complianceConditions",
        label: "Marriage or civil partnership conditions",
      },
      {
        key: "complianceLegalOpportunity",
        label: "Understanding independent legal advice",
      },
      {
        key: "complianceRoleUnderstanding",
        label: "Understanding the role of Let's Prenup",
      },
      {
        key: "complianceTimeToConsider",
        label: "Opportunity to consider the agreement",
      },
      {
        key: "complianceSupportNeeded",
        label: "Understanding and communication support",
      },
      {
        key: "complianceUpdateObligation",
        label: "Opportunity to update information",
      },
      {
        key: "weddingTimingAssessment",
        label: "Wedding or civil partnership timing",
      },
      {
        key: "weddingCeremonyDate",
        label: "Planned wedding or civil partnership date",
      },
    ],
  },
  {
    title: "Part 2 — Legal Understanding",
    fields: [
      {
        key: "complianceRadmacherUnderstanding",
        label: "How courts consider nuptial agreements",
      },
      {
        key: "complianceCourtDiscretion",
        label: "Future changes in personal and financial circumstances",
      },
      {
        key: "complianceFinancialImpact",
        label: "Understanding the financial effect",
      },
      { key: "compliancePodeUtilization", label: "Pension consideration" },
    ],
  },
  {
    title: "Part 3 — Circumstances & Needs",
    fields: [
      { key: "userAge", label: "Your age" },
      { key: "partnerAge", label: "Partner's age" },
      { key: "relationshipDuration", label: "Length of the relationship" },
      { key: "cohabitationDuration", label: "Length of cohabitation" },
      { key: "medicalExists", label: "Health and future needs" },
      { key: "medicalDetails", label: "Medical details" },
      { key: "childrenNeeds", label: "Children and family responsibilities" },
      { key: "childrenDetails", label: "Family responsibility details" },
      { key: "housingNeeds", label: "Housing needs" },
      { key: "incomeNeeds", label: "Income needs" },
      { key: "pensionNeeds", label: "Pension and retirement needs" },
      {
        key: "financialDependenceNeeds",
        label: "Financial dependence and career considerations",
      },
    ],
  },
  {
    title: "Part 4 — Disclosure & Accuracy",
    fields: [
      { key: "complianceDisclosureScope", label: "Financial disclosure confirmation" },
      { key: "complianceDigitalAssets", label: "Digital assets" },
      {
        key: "complianceDigitalAssetsDetails",
        label: "Digital asset details",
      },
      { key: "complianceBusinessOwnership", label: "Business ownership" },
      {
        key: "complianceCorporateRestrictions",
        label: "Business transfer restrictions",
      },
      {
        key: "complianceCorporateRestrictionsDetails",
        label: "Restriction details",
      },
      { key: "complianceWorldwideScope", label: "Global assets & future interests" },
      { key: "complianceDataAccuracy", label: "Confirms the data is accurate" },
      {
        key: "finalDeclarationSignature",
        label: "Accuracy declaration confirmed",
      },
    ],
  },
];

/** Render one stored answer for the read-only view. */
export function formatAnswer(value: unknown): string {
  if (value === true) return "Yes";
  if (value === false) return "No";
  if (value === null || value === undefined) return "";
  const text = String(value).trim();
  if (!text) return "";
  // Stored values look like "Confirmed", "Flagged_Time", "LessThan14", "60-90"
  return text
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Za-z])(\d)/g, "$1 $2")
    .trim();
}
