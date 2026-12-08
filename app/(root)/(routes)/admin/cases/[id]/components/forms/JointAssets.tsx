"use client";

import { formsTabView } from "@/components/caseManager/UpdateCaseSection";
import JointAssetsForm from "@/components/questionnaire/forms/JointAssetsForm";

/**
 * Staff view of these answers on the case detail Forms tab: the same form the
 * couple fills in, read only unless CM editing is on.
 */
const JointAssets = formsTabView(JointAssetsForm, "The couple's shared assets, completed together.");

export default JointAssets;
