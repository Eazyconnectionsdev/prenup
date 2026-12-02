"use client";

/**
 * app/(root)/(routes)/dashboard/partner-family/page.tsx
 *
 * The partner's Family & Dependents, read-only, in the same shared form the
 * couple fills in. The partner who sent the case back for changes gets the
 * editable form instead.
 */

import { PartnerStepPage } from "@/components/questionnaire/forms/SectionPages";
import FamilyForm from "@/components/questionnaire/forms/FamilyForm";
import OwnForm from "../family/page";

export default function PartnerFamilyPage() {
  return (
    <PartnerStepPage
      step="family"
      field="familyAndDependents"
      Form={FamilyForm}
      OwnPage={OwnForm}
      title="Partner's Family & Dependents"
      description="A read-only view of the family and dependents information your partner has provided."
    />
  );
}
