"use client";

/**
 * app/(root)/(routes)/dashboard/liabilities_debts/page.tsx
 *
 * Step 6 of 6 - Liabilities & Debts. The form itself is shared with the partner's view and the
 * staff pages: components/questionnaire/forms/LiabilitiesDebtsForm.tsx
 */

import { CustomerStepPage } from "@/components/questionnaire/forms/SectionPages";
import LiabilitiesDebtsForm from "@/components/questionnaire/forms/LiabilitiesDebtsForm";

// Kept for the pages that import the schema from here.
export { liabilitiesSchema } from "@/components/questionnaire/forms/LiabilitiesDebtsForm";

export default function Page() {
  return <CustomerStepPage step="liabilities_debts" field="liabilitiesAndDebts" Form={LiabilitiesDebtsForm} />;
}
