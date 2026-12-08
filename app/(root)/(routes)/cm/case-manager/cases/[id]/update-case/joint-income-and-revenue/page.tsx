"use client";

import { UpdateCaseSection } from "@/components/caseManager/UpdateCaseSection";
import JointIncomeForm from "@/components/questionnaire/forms/JointIncomeForm";

// The same form the couple fills in, loaded from and saved to this case.
export default function UpdateCasePage() {
  return (
    <UpdateCaseSection
      step="joint-income-and-revenue"
      section="jointInformation"
      field="jointIncomeAndRevenue"
      Form={JointIncomeForm}
      description="The couple's shared income and revenue, completed together."
    />
  );
}
