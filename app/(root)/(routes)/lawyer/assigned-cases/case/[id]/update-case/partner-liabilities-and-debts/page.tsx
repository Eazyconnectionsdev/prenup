"use client";

import { UpdateCaseSection } from "@/components/caseManager/UpdateCaseSection";
import LiabilitiesDebtsForm from "@/components/questionnaire/forms/LiabilitiesDebtsForm";

// The same form the couple fills in, loaded from and saved to this case.
export default function UpdateCasePage() {
  return (
    <UpdateCaseSection
      step="partner-liabilities-and-debts"
      section="partnerInformation"
      field="liabilitiesAndDebts"
      Form={LiabilitiesDebtsForm}
      description="The invited partner's own liabilities and debts."
    />
  );
}
