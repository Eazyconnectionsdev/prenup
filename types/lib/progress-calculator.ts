export interface CaseData {
  myInformation: Record<string, any>;
  partnerInformation: Record<string, any>;
  jointInformation: Record<string, any>;
  /** Both partners' approval of the final review. */
  approval?: { user1Approved?: boolean; user2Approved?: boolean } | null;
}

export interface ProgressResult {
  completed: number;
  total: number;
  percentage: number;
}

// How far one of the Final Review sections has got
export interface SectionProgress {
  completed: number;
  total: number;
  isComplete: boolean;
}
