"use client";

/**
 * app/(root)/(routes)/dashboard/partner-income_revenue/page.tsx
 *
 * The partner's answers, read-only, in the same shared form the couple fills
 * in. The partner who sent the case back for changes gets the editable form.
 */

import { PartnerStepPage } from "@/components/questionnaire/forms/SectionPages";
import IncomeRevenueForm from "@/components/questionnaire/forms/IncomeRevenueForm";
import OwnForm from "../income_revenue/page";

export default function PartnerPage() {
  return (
    <PartnerStepPage
      step="income_revenue"
      field="incomeAndRevenue"
      Form={IncomeRevenueForm}
      OwnPage={OwnForm}
      title="Partner's Income & Revenue"
      description="A read-only view of the income and revenue your partner has declared."
    />
  );
}
