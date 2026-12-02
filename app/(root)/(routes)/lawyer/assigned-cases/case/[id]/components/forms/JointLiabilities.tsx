"use client";

import { formsTabView } from "@/components/caseManager/UpdateCaseSection";
import JointLiabilitiesForm from "@/components/questionnaire/forms/JointLiabilitiesForm";

/**
 * Staff view of these answers on the case detail Forms tab: the same form the
 * couple fills in, read only unless CM editing is on.
 */
const JointLiabilities = formsTabView(JointLiabilitiesForm, "The couple's shared liabilities and debts, completed together.");

export default JointLiabilities;
