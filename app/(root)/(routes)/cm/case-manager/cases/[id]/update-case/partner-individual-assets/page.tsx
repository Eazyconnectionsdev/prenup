"use client";

import { UpdateCaseSection } from "@/components/caseManager/UpdateCaseSection";
import IndividualAssetsForm from "@/components/questionnaire/forms/IndividualAssetsForm";

// The same form the couple fills in, loaded from and saved to this case.
export default function UpdateCasePage() {
  return (
    <UpdateCaseSection
      step="partner-individual-assets"
      section="partnerInformation"
      field="individualAssets"
      Form={IndividualAssetsForm}
      description="The invited partner's own individual assets."
    />
  );
}
