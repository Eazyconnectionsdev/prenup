"use client";

/**
 * app/(root)/(routes)/dashboard/individual_assets/page.tsx
 *
 * Step 4 of 6 - Individual Assets. The form itself is shared with the partner's view and the
 * staff pages: components/questionnaire/forms/IndividualAssetsForm.tsx
 */

import { CustomerStepPage } from "@/components/questionnaire/forms/SectionPages";
import IndividualAssetsForm from "@/components/questionnaire/forms/IndividualAssetsForm";

// Kept for the pages that import the schema from here.
export { individualAssetsSchema } from "@/components/questionnaire/forms/IndividualAssetsForm";

export default function Page() {
  return <CustomerStepPage step="individual_assets" field="individualAssets" Form={IndividualAssetsForm} />;
}
