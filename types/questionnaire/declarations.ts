// Legal declaration fields, shared by the editable form and the partner's read-only view
export interface DeclarationsFormData {
  /* Background questions */
  agreementObjectives: string;
  livingSituationFuture: string;

  /*
   * Asked by the staff views only, through
   * `components/questionnaire/sections/LegalDeclarationFields`. The couple's
   * own Legal Declaration page does not collect these yet, so on existing
   * cases they read back blank.
   */
  // "Yes" | "No" — a previous prenup/postnup/separation agreement or financial order
  hasPreviousAgreement: string;
  previousAgreementType: string;
  previousAgreementStatus: string;
  previousAgreementSummary: string;
  // "Yes" | "No" — overseas property, accounts, non-UK citizenship/residency, relocation plans
  hasInternationalConnections: string;
  internationalSummary: string;

  /* Declarations of understanding */
  confirmPersonalEffects: boolean;
  confirmHouseholdDivision: boolean;
  acknowledgeCourtChildren: boolean;
  confirmCostSharing: boolean;
  confirmUndueInfluence: boolean;
  confirmIla: boolean;
  confirmPlatformDisclaimer: boolean;
  confirmAccuracy: boolean;
}

/**
 * The declaration tick boxes that are actually rendered. Deliberately narrower
 * than `keyof DeclarationsFormData`: the couple's Legal Declaration page types
 * its form from its own zod schema and calls `register(declaration.name)`, so
 * widening this to every key (including the background questions above) would
 * stop that page compiling.
 */
export type RenderedDeclarationKey =
  | "confirmPersonalEffects"
  | "confirmHouseholdDivision"
  | "acknowledgeCourtChildren"
  | "confirmCostSharing"
  | "confirmUndueInfluence"
  | "confirmIla"
  | "confirmPlatformDisclaimer"
  | "confirmAccuracy";
