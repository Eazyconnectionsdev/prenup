"use client";

import { formsTabView } from "@/components/caseManager/UpdateCaseSection";
import IncomeRevenueForm from "@/components/questionnaire/forms/IncomeRevenueForm";

/**
 * Staff view of these answers on the case detail Forms tab: the same form the
 * couple fills in, read only unless CM editing is on.
 */
const IncomeRevenue = formsTabView(IncomeRevenueForm, "This partner's own income and revenue, completed independently.");

export default IncomeRevenue;
