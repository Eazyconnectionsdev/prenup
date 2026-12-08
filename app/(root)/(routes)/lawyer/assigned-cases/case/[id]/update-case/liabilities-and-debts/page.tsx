"use client";

import { UpdateCaseSection } from "@/components/caseManager/UpdateCaseSection";
import LiabilitiesDebtsForm from "@/components/questionnaire/forms/LiabilitiesDebtsForm";

// The same form the couple fills in, loaded from and saved to this case.
export default function UpdateCasePage() {
  return (
    <UpdateCaseSection
      step="liabilities-and-debts"
      section="myInformation"
      field="liabilitiesAndDebts"
      Form={LiabilitiesDebtsForm}
      description="This partner's own liabilities and debts, completed independently."
    />
  );
}
