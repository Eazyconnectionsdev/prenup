"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useQuestionnaire } from "@/components/questionnaire/useQuestionnaire";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import IndividualAssetsForm from "@/components/questionnaire/forms/IndividualAssetsForm";
import FillDummyDataButton from "@/components/dev/FillDummyDataButton";
import { dummyIndividualAssets } from "@/lib/dummyData/individualAssets";

export { individualAssetsSchema } from "@/components/questionnaire/forms/IndividualAssetsForm";

const DASHBOARD = "/dashboard";

export default function IndividualAssetsPage() {
  const [saved, setSaved] = useState<Record<string, unknown> | undefined>();

  // Read-only while the agreement is out for review (either side), until
  // the reviewer presses "Make Changes".
  const { formsReadOnly: iAmWaitingForReview } = useJointSectionStatus();

  const { isLoading, isSaving, save, stepInfo } = useQuestionnaire({
    step: "individual_assets",
    onLoad: (section) => setSaved(section?.individualAssets),
  });

  useEffect(() => {
    const mainEl = document.querySelector("main");
    if (mainEl) mainEl.scrollTop = 0;
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, []);

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm font-medium text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />` Loading
        your information...
      </div>
    );
  }

  return (
    <>
      <FillDummyDataButton
        onFill={() => setSaved(dummyIndividualAssets())}
        disabled={iAmWaitingForReview}
      />
      <IndividualAssetsForm
        initialValues={saved}
        onSubmit={save}
        isSaving={isSaving}
        submitDisabled={iAmWaitingForReview}
        stepInfo={stepInfo}
        exitHref={DASHBOARD}
      />
    </>
  );
}
