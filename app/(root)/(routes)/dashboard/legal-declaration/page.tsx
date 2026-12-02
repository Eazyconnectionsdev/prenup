"use client";

/**
 * app/(root)/(routes)/dashboard/legal-declaration/page.tsx
 *
 * Step 2 of 6 - Legal Declarations. The form itself is shared with the
 * partner's view and the staff pages: components/questionnaire/forms/LegalDeclarationForm.tsx
 */

import { CustomerStepPage } from "@/components/questionnaire/forms/SectionPages";
import LegalDeclarationForm from "@/components/questionnaire/forms/LegalDeclarationForm";

// Kept for the pages that import the schema from here.
export { legalDeclarationSchema } from "@/components/questionnaire/forms/LegalDeclarationForm";

export default function LegalDeclarationPage() {
  return <CustomerStepPage step="legal-declaration" field="legalDeclaration" Form={LegalDeclarationForm} />;
}
