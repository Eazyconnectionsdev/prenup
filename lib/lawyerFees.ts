// How a solicitor's advice fee reads to clients, VAT included or not.
// Mirrors src/cases/lawyer-fees.ts in the API: keep the two in step.

/** UK standard rate. */
export const VAT_RATE = 0.2;

export type VatApplies = "charged" | "not_charged" | "pending";

export const COMPANY_VAT_STATUSES = [
  { value: "registered", label: "VAT registered" },
  { value: "not_registered", label: "Not VAT registered" },
  { value: "pending", label: "Pending verification" },
] as const;

export interface FeeFields {
  hourlyFee?: number | null;
  feeBasis?: string | null;
  feeIncludesVat?: boolean | null;
  vatTreatment?: string | null;
  vatOverride?: string | null;
  priceText?: string | null;
  company?: { vatStatus?: string | null } | string | null;
}

export const formatGbp = (n: number) =>
  `£${n.toLocaleString("en-GB", {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Whether VAT is added: an authorised override on the lawyer wins, otherwise
 * the firm's registration. A firm that is not VAT registered charges no VAT;
 * that is not the same as being VAT exempt, so it is never called exempt.
 */
export function vatAppliesFor(lawyer: FeeFields, firmVatStatus?: string | null): VatApplies {
  if (lawyer.vatTreatment === "override" && lawyer.vatOverride) {
    return lawyer.vatOverride === "vat_charged" ? "charged" : "not_charged";
  }
  const status =
    firmVatStatus ??
    (lawyer.company && typeof lawyer.company === "object" ? lawyer.company.vatStatus : null);
  if (status === "registered") return "charged";
  if (status === "not_registered") return "not_charged";
  return "pending";
}

export interface FeeDisplay {
  /** e.g. "£350" */
  amount: string;
  /** "/ hour" or "fixed fee" */
  basis: string;
  /** e.g. "+ VAT", "incl. VAT", "No VAT charged" */
  vatLabel: string;
  /** The other side of the sum, e.g. "£420 including VAT", or why VAT is unknown. */
  detail: string;
  /** One line, e.g. "£350 per hour + VAT (£420 including VAT)". */
  sentence: string;
}

/** The fee as clients read it; null when the lawyer has no structured fee. */
export function describeFee(lawyer: FeeFields, firmVatStatus?: string | null): FeeDisplay | null {
  const fee = typeof lawyer.hourlyFee === "number" && Number.isFinite(lawyer.hourlyFee) ? lawyer.hourlyFee : null;
  if (fee === null) return null;

  const fixed = lawyer.feeBasis === "fixed";
  const amount = formatGbp(fee);
  const basis = fixed ? "fixed fee" : "/ hour";
  const basisWords = fixed ? "fixed fee" : "per hour";

  switch (vatAppliesFor(lawyer, firmVatStatus)) {
    case "charged":
      if (lawyer.feeIncludesVat) {
        const net = formatGbp(round2(fee / (1 + VAT_RATE)));
        return {
          amount,
          basis,
          vatLabel: "incl. VAT",
          detail: `${net} + VAT`,
          sentence: `${amount} ${basisWords}, VAT included (${net} + VAT)`,
        };
      } else {
        const gross = formatGbp(round2(fee * (1 + VAT_RATE)));
        return {
          amount,
          basis,
          vatLabel: "+ VAT",
          detail: `${gross} including VAT`,
          sentence: `${amount} ${basisWords} + VAT (${gross} including VAT)`,
        };
      }
    case "not_charged":
      return {
        amount,
        basis,
        vatLabel: "No VAT charged",
        detail: "No VAT is added to this fee",
        sentence: `${amount} ${basisWords}, no VAT charged`,
      };
    default:
      return {
        amount,
        basis,
        vatLabel: "VAT to be confirmed",
        detail: "The firm's VAT registration is being verified",
        sentence: `${amount} ${basisWords} (VAT status pending confirmation)`,
      };
  }
}

/** The initial consultation, e.g. "Free · 30 minutes". */
export function describeConsultation(lawyer: {
  initialConsultation?: string | null;
  initialConsultationFee?: number | null;
  consultationDurationMinutes?: number | null;
}): string | null {
  const minutes = lawyer.consultationDurationMinutes ? `${lawyer.consultationDurationMinutes} minutes` : "";
  switch (lawyer.initialConsultation) {
    case "free":
      return ["Free", minutes].filter(Boolean).join(" · ");
    case "paid":
      return [
        typeof lawyer.initialConsultationFee === "number" ? formatGbp(lawyer.initialConsultationFee) : "Paid",
        minutes,
      ]
        .filter(Boolean)
        .join(" · ");
    case "not_offered":
      return "Not offered";
    default:
      return null;
  }
}
