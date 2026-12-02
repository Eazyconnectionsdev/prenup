"use client";

import { UpdateCaseSection } from "@/components/caseManager/UpdateCaseSection";
import JointAssetsForm from "@/components/questionnaire/forms/JointAssetsForm";

// The same form the couple fills in, loaded from and saved to this case.
export default function UpdateCasePage() {
  return (
    <UpdateCaseSection
      step="joint-assets"
      section="jointInformation"
      field="jointAssets"
      Form={JointAssetsForm}
      description="The couple's shared assets, completed together."
    />
  );
}
