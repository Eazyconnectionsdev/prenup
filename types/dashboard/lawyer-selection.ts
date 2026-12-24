/** A solicitor as returned by GET /cases/:id/lawyers. */
export interface LawyerOption {
  _id: string;
  externalId?: string;
  name: string;
  jobTitle?: string | null;
  priceText?: string | null;
  avatarUrl?: string | null;
  /** Set when there is a photo; load it from /cases/:id/lawyers/:lawyerId/photo. */
  photoKey?: string | null;
  status?: "available" | "unavailable" | "archived" | null;
  company?: { _id?: string; name?: string; vatStatus?: string | null } | string | null;
  // Public profile
  biography?: string | null;
  totalExperienceYears?: number | null;
  familyLawExperienceYears?: number | null;
  prenupExperienceYears?: number | null;
  specialisations?: string[] | null;
  languages?: string | null;
  consultationMethods?: string[] | null;
  // Fees
  hourlyFee?: number | null;
  feeBasis?: string | null;
  feeIncludesVat?: boolean | null;
  vatTreatment?: string | null;
  vatOverride?: string | null;
  initialConsultation?: string | null;
  initialConsultationFee?: number | null;
  consultationDurationMinutes?: number | null;
  additionalFeeInfo?: string | null;
  // Who the client contacts once they have chosen this lawyer
  clientContactFirstName?: string | null;
  clientContactLastName?: string | null;
  clientContactJobTitle?: string | null;
  clientContactEmail?: string | null;
  clientContactPhone?: string | null;
  clientContactPreferredMethod?: string | null;
  clientContactAvailability?: string | null;
  clientContactInstructions?: string | null;
  publicEmail?: string | null;
  publicPhone?: string | null;
  website?: string | null;
  profileLink?: string | null;
  address?: string | null;
  barNumber?: string | null;
  verified?: boolean;
}

/** One party's slot on the case: preQuestionnaireUser1 or ...User2. */
export interface PreQuestionnaireSlot {
  answers?: unknown[];
  responses?: Record<string, unknown>;
  // Populated by GET /cases/:id, so this is the lawyer object, not an id
  selectedLawyer?: LawyerOption | string | null;
  selectedAt?: string | null;
  submitted?: boolean;
  submittedAt?: string | null;
  /** When the partner's answers were last saved automatically. */
  draftSavedAt?: string | null;
  locked?: boolean;
  /** Set by the server on the other partner's slot: their answers are private. */
  hidden?: boolean;
  /** With `hidden`: whether they have started their questionnaire. */
  started?: boolean;
  /** Resets by a case manager or admin, oldest first. Not sent to lawyers or the other partner. */
  resetHistory?: PreQuestionnaireReset[];
}

export interface PreQuestionnaireReset {
  kind: "lawyer-reset" | "questionnaire-reopened" | "lawyer-change";
  at: string;
  reason: string;
  previousLawyerName?: string | null;
  newLawyerName?: string | null;
  previousSubmittedAt?: string | null;
}
