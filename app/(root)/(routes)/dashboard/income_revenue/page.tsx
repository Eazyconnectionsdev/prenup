"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useQuestionnaire } from "@/components/questionnaire/useQuestionnaire";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import IncomeRevenueForm from "@/components/questionnaire/forms/IncomeRevenueForm";
import FillDummyDataButton from "@/components/dev/FillDummyDataButton";
import { dummyIncomeRevenue } from "@/lib/dummyData/incomeRevenue";

export { incomeSchema } from "@/components/questionnaire/forms/IncomeRevenueForm";

const DASHBOARD = "/dashboard";

export default function IncomeRevenuePage() {
  const [saved, setSaved] = useState<Record<string, unknown> | undefined>();

  // Read-only while the agreement is out for review (either side), until
  // the reviewer presses "Make Changes".
  const { formsReadOnly: iAmWaitingForReview } = useJointSectionStatus();

  const { isLoading, isSaving, save, stepInfo } = useQuestionnaire({
    step: "income_revenue",
    onLoad: (section) => setSaved(section?.incomeAndRevenue),
  });

  useEffect(() => {
    const mainEl = document.querySelector("main");
    if (mainEl) mainEl.scrollTop = 0;
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, []);

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm font-medium text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
        Loading your information...
      </div>
    );
  }

  return (
    <>
    <FillDummyDataButton
      onFill={() => setSaved(dummyIncomeRevenue())}
      disabled={iAmWaitingForReview}
    />
    <IncomeRevenueForm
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
