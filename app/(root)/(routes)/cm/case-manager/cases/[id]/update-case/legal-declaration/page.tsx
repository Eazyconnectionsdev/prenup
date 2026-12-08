"use client";

import { UpdateCaseSection } from "@/components/caseManager/UpdateCaseSection";
import LegalDeclarationForm from "@/components/questionnaire/forms/LegalDeclarationForm";

// The same form the couple fills in, loaded from and saved to this case.
export default function UpdateCasePage() {
  return (
    <UpdateCaseSection
      step="legal-declaration"
      section="myInformation"
      field="legalDeclaration"
      Form={LegalDeclarationForm}
      description="Background questions and declarations of understanding, completed independently by this partner."
    />
  );
}
