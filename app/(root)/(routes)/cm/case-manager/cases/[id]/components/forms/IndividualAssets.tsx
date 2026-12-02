"use client";

import { formsTabView } from "@/components/caseManager/UpdateCaseSection";
import IndividualAssetsForm from "@/components/questionnaire/forms/IndividualAssetsForm";

/**
 * Staff view of these answers on the case detail Forms tab: the same form the
 * couple fills in, read only unless CM editing is on.
 */
const IndividualAssets = formsTabView(IndividualAssetsForm, "This partner's own individual assets, completed independently.");

export default IndividualAssets;
