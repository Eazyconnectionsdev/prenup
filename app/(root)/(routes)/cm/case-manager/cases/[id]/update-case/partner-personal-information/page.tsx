"use client";

import { UpdateCaseSection } from "@/components/caseManager/UpdateCaseSection";
import PersonalInformationForm from "@/components/questionnaire/forms/PersonalInformationForm";

// The same form the couple fills in, loaded from and saved to this case.
export default function UpdateCasePage() {
  return (
    <UpdateCaseSection
      step="partner-personal-information"
      section="partnerInformation"
      field="personalInformation"
      Form={PersonalInformationForm}
      description="The invited partner's own personal details, completed independently."
    />
  );
}
