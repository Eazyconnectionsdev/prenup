"use client";

/**
 * app/(root)/(routes)/dashboard/income_revenue/page.tsx
 *
 * Step 5 of 6 - Income & Revenue. The form itself is shared with the partner's view and the
 * staff pages: components/questionnaire/forms/IncomeRevenueForm.tsx
 */

import { CustomerStepPage } from "@/components/questionnaire/forms/SectionPages";
import IncomeRevenueForm from "@/components/questionnaire/forms/IncomeRevenueForm";

// Kept for the pages that import the schema from here.
export { incomeSchema } from "@/components/questionnaire/forms/IncomeRevenueForm";

export default function Page() {
  return <CustomerStepPage step="income_revenue" field="incomeAndRevenue" Form={IncomeRevenueForm} />;
}
