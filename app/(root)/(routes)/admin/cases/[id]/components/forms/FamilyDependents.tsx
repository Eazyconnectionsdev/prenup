"use client";

import { formsTabView } from "@/components/caseManager/UpdateCaseSection";
import FamilyForm from "@/components/questionnaire/forms/FamilyForm";

/**
 * Staff view of a partner's Family & Dependents on the case detail Forms tab:
 * the same form the couple fills in, read only unless CM editing is on.
 */
const FamilyDependents = formsTabView(
  FamilyForm,
  "This partner's own family and dependents information, completed independently.",
);

export default FamilyDependents;
