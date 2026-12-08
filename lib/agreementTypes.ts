// The service a couple picks is stored on the case as `agreementType`, using
// the same six ids the backend enum accepts (AGREEMENT_TYPES in case.schema.ts).
// The service selector asks for it as a service + a situation, so both
// directions of that mapping live here, together with the labels used wherever
// the chosen service is displayed.

export type AgreementType =
  | "prenup-marriage"
  | "prenup-civil"
  | "postnup-marriage"
  | "postnup-civil"
  | "cohabitation" // legacy: before the living-arrangement question
  | "cohabitation-living"
  | "cohabitation-planning"
  | "help-choose";

export type ServiceId = "prenup" | "postnup" | "cohabitation";

/** The services the normal flow offers for now (the service selector). */
export const ENABLED_SERVICES: ServiceId[] = ["prenup"];
/** Every service, for the full chooser at /dashboard2. */
export const ALL_SERVICES: ServiceId[] = ["prenup", "postnup", "cohabitation"];

export const AGREEMENT_TYPE_LABELS: Record<AgreementType, string> = {
  "prenup-marriage": "Prenuptial Agreement (Marriage)",
  "prenup-civil": "Prenuptial Agreement (Civil Partnership)",
  "postnup-marriage": "Postnuptial Agreement (Marriage)",
  "postnup-civil": "Postnuptial Agreement (Civil Partnership)",
  cohabitation: "Cohabitation Agreement",
  "cohabitation-living": "Cohabitation Agreement (Already Living Together)",
  "cohabitation-planning": "Cohabitation Agreement (Planning to Live Together)",
  "help-choose": "Help Me Choose",
};

// Short enough for the dashboard status pill
export const AGREEMENT_TYPE_SHORT_LABELS: Record<AgreementType, string> = {
  "prenup-marriage": "Prenup (Marriage)",
  "prenup-civil": "Prenup (Civil Partnership)",
  "postnup-marriage": "Postnup (Marriage)",
  "postnup-civil": "Postnup (Civil Partnership)",
  cohabitation: "Cohabitation",
  "cohabitation-living": "Cohabitation (Living Together)",
  "cohabitation-planning": "Cohabitation (Planning to Live Together)",
  "help-choose": "Help Me Choose",
};

// The dashboard card shows the service on its own line with the situation
// under it, so the long label is also kept split in two here.
export const AGREEMENT_TYPE_SERVICE_LABELS: Record<AgreementType, string> = {
  "prenup-marriage": "Prenup",
  "prenup-civil": "Prenup",
  "postnup-marriage": "Postnup",
  "postnup-civil": "Postnup",
  cohabitation: "Cohabitation",
  "cohabitation-living": "Cohabitation",
  "cohabitation-planning": "Cohabitation",
  "help-choose": "Help Me Choose",
};

export const AGREEMENT_TYPE_SITUATION_LABELS: Record<AgreementType, string> = {
  "prenup-marriage": "Marriage agreement",
  "prenup-civil": "Civil partnership agreement",
  "postnup-marriage": "Marriage agreement",
  "postnup-civil": "Civil partnership agreement",
  cohabitation: "Living together agreement",
  "cohabitation-living": "Already living together",
  "cohabitation-planning": "Planning to live together",
  "help-choose": "We will help you choose",
};

export function isAgreementType(value: unknown): value is AgreementType {
  return (
    typeof value === "string" && value in AGREEMENT_TYPE_LABELS
  );
}

export function agreementTypeLabel(value?: string | null): string | null {
  return isAgreementType(value) ? AGREEMENT_TYPE_LABELS[value] : null;
}

export function agreementTypeShortLabel(value?: string | null): string | null {
  return isAgreementType(value) ? AGREEMENT_TYPE_SHORT_LABELS[value] : null;
}

// service + situation -> what the backend stores
const TO_AGREEMENT_TYPE: Record<string, AgreementType> = {
  "prenup:marriage": "prenup-marriage",
  "prenup:civil-partnership": "prenup-civil",
  "postnup:married": "postnup-marriage",
  "postnup:civil-partnership": "postnup-civil",
  "cohabitation:living-together": "cohabitation-living",
  "cohabitation:planning": "cohabitation-planning",
};

export function toAgreementType(
  service: ServiceId,
  situation: string,
): AgreementType | null {
  return TO_AGREEMENT_TYPE[`${service}:${situation}`] ?? null;
}

// What the backend stores -> the selector's own two choices. Legacy
// "cohabitation" cases never recorded a situation, so they show none.
export function fromAgreementType(
  value?: string | null,
): { service: ServiceId; situation: string } | null {
  switch (value) {
    case "prenup-marriage":
      return { service: "prenup", situation: "marriage" };
    case "prenup-civil":
      return { service: "prenup", situation: "civil-partnership" };
    case "postnup-marriage":
      return { service: "postnup", situation: "married" };
    case "postnup-civil":
      return { service: "postnup", situation: "civil-partnership" };
    case "cohabitation-living":
      return { service: "cohabitation", situation: "living-together" };
    case "cohabitation-planning":
      return { service: "cohabitation", situation: "planning" };
    case "cohabitation":
      return { service: "cohabitation", situation: "" };
    default:
      // "help-choose" has no equivalent here: the selector asks outright.
      return null;
  }
}

export function agreementTypeServiceLabel(value?: string | null): string | null {
  return isAgreementType(value) ? AGREEMENT_TYPE_SERVICE_LABELS[value] : null;
}

export function agreementTypeSituationLabel(
  value?: string | null,
): string | null {
  return isAgreementType(value) ? AGREEMENT_TYPE_SITUATION_LABELS[value] : null;
}
