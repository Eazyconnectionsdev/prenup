export interface QuestionnaireData {
  complianceParticipation: string;
  compliancePurpose: string;
  complianceFreeWill: string;
  compliancePressure: string;
  complianceConditions: string;
  complianceLegalOpportunity: string;
  complianceRoleUnderstanding: string;
  complianceTimeToConsider: string;
  complianceSupportNeeded: string;
  complianceUpdateObligation: string;
  weddingTimingAssessment: string;
  weddingCeremonyDate: string;

  complianceRadmacherUnderstanding: string;
  complianceCourtDiscretion: string;
  complianceFinancialImpact: string;
  compliancePodeUtilization: string;

  userAge: string;
  partnerAge: string;
  relationshipDuration: string;
  cohabitationDuration: string;
  medicalExists: string;
  medicalDetails: string;
  childrenNeeds: string;
  childrenDetails: string;
  housingNeeds: string;
  incomeNeeds: string;
  pensionNeeds: string;
  financialDependenceNeeds: string;

  complianceDisclosureScope: string;
  complianceDigitalAssets: string;
  complianceDigitalAssetsDetails: string;
  complianceBusinessOwnership: string;
  complianceCorporateRestrictions: string;
  complianceCorporateRestrictionsDetails: string;
  complianceWorldwideScope: string;
  complianceDataAccuracy: string;
  finalDeclarationSignature: boolean;
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProps {
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  required?: boolean;
}

/* Main component                                                          */
export interface LawyerQuestionnaireFormProps {
  onContinue?: () => void;
}
