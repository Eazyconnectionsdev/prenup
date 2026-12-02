"use client";

/**
 * app/(root)/(routes)/dashboard/family/page.tsx
 *
 * Step 3 of 6 - Family & Dependents. The form itself is shared with the
 * partner's view and the staff pages: components/questionnaire/forms/FamilyForm.tsx
 */

import { CustomerStepPage } from "@/components/questionnaire/forms/SectionPages";
import FamilyForm from "@/components/questionnaire/forms/FamilyForm";

// Kept for the pages that import the schema from here.
export { familySchema } from "@/components/questionnaire/forms/FamilyForm";

export default function FamilyPage() {
  return <CustomerStepPage step="family" field="familyAndDependents" Form={FamilyForm} />;
}
