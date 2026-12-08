"use client";

import { UpdateCaseSection } from "@/components/caseManager/UpdateCaseSection";
import IncomeRevenueForm from "@/components/questionnaire/forms/IncomeRevenueForm";

// The same form the couple fills in, loaded from and saved to this case.
export default function UpdateCasePage() {
  return (
    <UpdateCaseSection
      step="income-and-revenue"
      section="myInformation"
      field="incomeAndRevenue"
      Form={IncomeRevenueForm}
      description="This partner's own income and revenue, completed independently."
    />
  );
}
