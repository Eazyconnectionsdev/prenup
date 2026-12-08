export interface Props {
  caseData: any;
  isCmEditing: boolean;
  setIsCmEditing: (value: boolean) => void;
  /** Called after the changes are saved, so the page reloads the case. */
  onSaved?: () => void;
  /** View only: hides the edit / submit / revert bar (the lawyer portal). */
  readOnly?: boolean;
}

export type ActiveParty = "user1" | "user2" | "joint" | "prelawyer";

export type ActiveSection =
  | "personal"
  | "legal"
  | "family"
  | "assets"
  | "income"
  | "liabilities";

export type ActiveJointSection =
  | "assets"
  | "income"
  | "liabilities"
  | "matrimonial";
