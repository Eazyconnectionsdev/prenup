"use client";

import { formsTabView } from "@/components/caseManager/UpdateCaseSection";
import LiabilitiesDebtsForm from "@/components/questionnaire/forms/LiabilitiesDebtsForm";

/**
 * Staff view of these answers on the case detail Forms tab: the same form the
 * couple fills in, read only unless CM editing is on.
 */
const LiabilitiesDebts = formsTabView(LiabilitiesDebtsForm, "This partner's own liabilities and debts, completed independently.");

export default LiabilitiesDebts;
