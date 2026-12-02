"use client";

/**
 * app/(root)/(routes)/dashboard/partner-legal-declaration/page.tsx
 *
 * The partner's Legal Declarations, read-only, in the same shared form the
 * couple fills in. The partner who sent the case back for changes gets the
 * editable form instead.
 */

import { PartnerStepPage } from "@/components/questionnaire/forms/SectionPages";
import LegalDeclarationForm from "@/components/questionnaire/forms/LegalDeclarationForm";
import OwnForm from "../legal-declaration/page";

export default function PartnerLegalDeclarationPage() {
  return (
    <PartnerStepPage
      step="legal-declaration"
      field="legalDeclaration"
      Form={LegalDeclarationForm}
      OwnPage={OwnForm}
      title="Partner's Legal Declarations"
      description="A read-only view of the legal declarations your partner has provided."
    />
  );
}
