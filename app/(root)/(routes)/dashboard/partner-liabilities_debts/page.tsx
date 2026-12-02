"use client";

/**
 * app/(root)/(routes)/dashboard/partner-liabilities_debts/page.tsx
 *
 * The partner's answers, read-only, in the same shared form the couple fills
 * in. The partner who sent the case back for changes gets the editable form.
 */

import { PartnerStepPage } from "@/components/questionnaire/forms/SectionPages";
import LiabilitiesDebtsForm from "@/components/questionnaire/forms/LiabilitiesDebtsForm";
import OwnForm from "../liabilities_debts/page";

export default function PartnerPage() {
  return (
    <PartnerStepPage
      step="liabilities_debts"
      field="liabilitiesAndDebts"
      Form={LiabilitiesDebtsForm}
      OwnPage={OwnForm}
      title="Partner's Personal Liabilities"
      description="A read-only view of the debts and financial obligations your partner has declared."
    />
  );
}
