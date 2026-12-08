"use client";

import { UpdateCaseSection } from "@/components/caseManager/UpdateCaseSection";
import IncomeRevenueForm from "@/components/questionnaire/forms/IncomeRevenueForm";

// The same form the couple fills in, loaded from and saved to this case.
export default function UpdateCasePage() {
  return (
    <UpdateCaseSection
      step="partner-income-and-revenue"
      section="partnerInformation"
      field="incomeAndRevenue"
      Form={IncomeRevenueForm}
      description="The invited partner's own income and revenue."
    />
  );
}
