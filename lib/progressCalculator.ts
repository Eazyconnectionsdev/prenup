import type {
  CaseData,
  ProgressResult,
  SectionProgress,
} from "@/types/lib/progress-calculator";

const hasData = (obj: unknown): boolean => {
  if (!obj || typeof obj !== 'object') return false;
  return Object.keys(obj).length > 0;
};

// A form counts as done once it has been saved with something in it
export const isFormFilled = hasData;

export const MY_PARTNER_KEYS = [
  'personalInformation',
  'legalDeclaration',
  'familyAndDependents',
  'individualAssets',
  'incomeAndRevenue',
  'liabilitiesAndDebts',
];

// The three joint financial forms, which the Final Review shows as one section
export const JOINT_FINANCIAL_KEYS = [
  'jointAssets',
  'jointIncomeAndRevenue',
  'jointLiabilitiesAndDebts',
];

export const MATRIMONIAL_KEYS = ['matrimonialAgreement'];

export const JOINT_KEYS = [...JOINT_FINANCIAL_KEYS, ...MATRIMONIAL_KEYS];

// Primary applicant completes 6 individual + 4 joint forms (10 forms total)
export const PRIMARY_APPLICANT_KEYS = [
  ...MY_PARTNER_KEYS,
  ...JOINT_KEYS,
];

// Secondary applicant completes their 6 individual forms
export const SECONDARY_APPLICANT_KEYS = [
  ...MY_PARTNER_KEYS,
];

// How many of a section's forms have actually been filled in. Nothing is
// treated as complete until its data is really there.
export const getSectionProgress = (
  section: Record<string, any> | undefined,
  keys: string[],
): SectionProgress => {
  const completed = keys.filter((key) => hasData(section?.[key])).length;
  return { completed, total: keys.length, isComplete: completed === keys.length };
};

// How much each stage of the journey is worth towards 100%. Within a
// questionnaire stage, each form counts for an equal share of that stage.
export const PROGRESS_WEIGHTS = {
  personalQuestionnaire: 30,
  partnerQuestionnaire: 30,
  jointQuestionnaire: 30,
  finalReview: 10,
} as const;

export const calculateOverallProgress = (caseData: CaseData): ProgressResult => {
  const personal = getSectionProgress(caseData?.myInformation, MY_PARTNER_KEYS);
  const partner = getSectionProgress(caseData?.partnerInformation, MY_PARTNER_KEYS);
  const joint = getSectionProgress(caseData?.jointInformation, JOINT_KEYS);

  // The final review is done once both partners have approved the agreement.
  const finalReviewDone = Boolean(
    caseData?.approval?.user1Approved && caseData?.approval?.user2Approved,
  );

  const share = (section: SectionProgress, weight: number) =>
    (section.completed / section.total) * weight;

  const percentage = Math.round(
    share(personal, PROGRESS_WEIGHTS.personalQuestionnaire) +
      share(partner, PROGRESS_WEIGHTS.partnerQuestionnaire) +
      share(joint, PROGRESS_WEIGHTS.jointQuestionnaire) +
      (finalReviewDone ? PROGRESS_WEIGHTS.finalReview : 0),
  );

  // Steps for the "x / y" counter: every form, plus the final review.
  const completed =
    personal.completed + partner.completed + joint.completed + (finalReviewDone ? 1 : 0);
  const total = personal.total + partner.total + joint.total + 1;

  return { completed, total, percentage };
};
