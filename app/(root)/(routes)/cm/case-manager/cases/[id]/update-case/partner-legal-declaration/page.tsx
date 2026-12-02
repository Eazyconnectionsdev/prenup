"use client";

import { UpdateCaseSection } from "@/components/caseManager/UpdateCaseSection";
import LegalDeclarationForm from "@/components/questionnaire/forms/LegalDeclarationForm";

// The same form the couple fills in, loaded from and saved to this case.
export default function UpdateCasePage() {
  return (
    <UpdateCaseSection
      step="partner-legal-declaration"
      section="partnerInformation"
      field="legalDeclaration"
      Form={LegalDeclarationForm}
      description="The invited partner's background questions and declarations of understanding."
    />
  );
}
