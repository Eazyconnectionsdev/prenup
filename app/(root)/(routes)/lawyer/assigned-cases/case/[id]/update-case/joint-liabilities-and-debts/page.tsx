"use client";

import { UpdateCaseSection } from "@/components/caseManager/UpdateCaseSection";
import JointLiabilitiesForm from "@/components/questionnaire/forms/JointLiabilitiesForm";

// The same form the couple fills in, loaded from and saved to this case.
export default function UpdateCasePage() {
  return (
    <UpdateCaseSection
      step="joint-liabilities-and-debts"
      section="jointInformation"
      field="jointLiabilitiesAndDebts"
      Form={JointLiabilitiesForm}
      description="The couple's shared liabilities and debts, completed together."
    />
  );
}
