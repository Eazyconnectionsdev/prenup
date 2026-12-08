"use client";

import { formsTabView } from "@/components/caseManager/UpdateCaseSection";
import JointIncomeForm from "@/components/questionnaire/forms/JointIncomeForm";

/**
 * Staff view of these answers on the case detail Forms tab: the same form the
 * couple fills in, read only unless CM editing is on.
 */
const JointIncome = formsTabView(JointIncomeForm, "The couple's shared income and revenue, completed together.");

export default JointIncome;
