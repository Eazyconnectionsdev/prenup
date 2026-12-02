"use client";

/**
 * app/(root)/(routes)/dashboard/partner-individual_assets/page.tsx
 *
 * The partner's answers, read-only, in the same shared form the couple fills
 * in. The partner who sent the case back for changes gets the editable form.
 */

import { PartnerStepPage } from "@/components/questionnaire/forms/SectionPages";
import IndividualAssetsForm from "@/components/questionnaire/forms/IndividualAssetsForm";
import OwnForm from "../individual_assets/page";

export default function PartnerPage() {
  return (
    <PartnerStepPage
      step="individual_assets"
      field="individualAssets"
      Form={IndividualAssetsForm}
      OwnPage={OwnForm}
      title="Partner's Individual Assets"
      description="A read-only view of the individual assets your partner has declared."
    />
  );
}
