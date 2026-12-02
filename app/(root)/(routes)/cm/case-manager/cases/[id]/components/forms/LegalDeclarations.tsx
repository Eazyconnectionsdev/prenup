"use client";

import { formsTabView } from "@/components/caseManager/UpdateCaseSection";
import LegalDeclarationForm from "@/components/questionnaire/forms/LegalDeclarationForm";

/**
 * Staff view of a partner's Legal Declarations on the case detail Forms tab:
 * the same form the couple fills in, read only unless CM editing is on.
 */
const LegalDeclarations = formsTabView(
  LegalDeclarationForm,
  "Background questions and declarations of understanding, completed independently by this partner.",
);

export default LegalDeclarations;
