"use client";

import { UpdateCaseSection } from "@/components/caseManager/UpdateCaseSection";
import PersonalInformationForm from "@/components/questionnaire/forms/PersonalInformationForm";

// The same form the couple fills in, loaded from and saved to this case.
export default function UpdateCasePage() {
  return (
    <UpdateCaseSection
      step="personal-information"
      section="myInformation"
      field="personalInformation"
      Form={PersonalInformationForm}
      description="This partner's own personal details, completed independently."
    />
  );
}
