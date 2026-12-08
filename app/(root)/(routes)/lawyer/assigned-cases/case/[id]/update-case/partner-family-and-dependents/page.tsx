"use client";

import { UpdateCaseSection } from "@/components/caseManager/UpdateCaseSection";
import FamilyForm from "@/components/questionnaire/forms/FamilyForm";

// The same form the couple fills in, loaded from and saved to this case.
export default function UpdateCasePage() {
  return (
    <UpdateCaseSection
      step="partner-family-and-dependents"
      section="partnerInformation"
      field="familyAndDependents"
      Form={FamilyForm}
      description="The invited partner's own family and dependents information."
    />
  );
}
