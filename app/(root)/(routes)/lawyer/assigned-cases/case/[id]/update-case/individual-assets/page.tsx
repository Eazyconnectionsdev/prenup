"use client";

import { UpdateCaseSection } from "@/components/caseManager/UpdateCaseSection";
import IndividualAssetsForm from "@/components/questionnaire/forms/IndividualAssetsForm";

// The same form the couple fills in, loaded from and saved to this case.
export default function UpdateCasePage() {
  return (
    <UpdateCaseSection
      step="individual-assets"
      section="myInformation"
      field="individualAssets"
      Form={IndividualAssetsForm}
      description="This partner's own individual assets, completed independently."
    />
  );
}
