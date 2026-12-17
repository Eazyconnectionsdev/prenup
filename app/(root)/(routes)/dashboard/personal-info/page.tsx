"use client";


import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useQuestionnaire } from "@/components/questionnaire/useQuestionnaire";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import PersonalInformationForm from "@/components/questionnaire/forms/PersonalInformationForm";
import FillDummyDataButton from "@/components/dev/FillDummyDataButton";
import { dummyPersonalInfo } from "@/lib/dummyData/personalInfo";

export { personalInfoSchema } from "@/components/questionnaire/forms/PersonalInformationForm";

const DASHBOARD = "/dashboard";

export default function PersonalInfoPage() {
  const [saved, setSaved] = useState<Record<string, unknown> | undefined>();
  // Read-only while the agreement is out for review (either side), until
  // the reviewer presses "Make Changes".
  const { formsReadOnly: iAmWaitingForReview } = useJointSectionStatus();
  const { isLoading, isSaving, save, stepInfo } = useQuestionnaire({
    step: "personal-info",
    onLoad: (section) => setSaved(section?.personalInformation),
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
      onFill={() => setSaved(dummyPersonalInfo())}
      disabled={iAmWaitingForReview}
    />
    <PersonalInformationForm
      initialValues={saved}
      onSubmit={save}
      isSaving={isSaving}
      submitDisabled={iAmWaitingForReview}
      stepLabel={`Step ${stepInfo?.number || 1} of ${stepInfo?.total || 6}`}
      description={
        <>
          Complete this section using your own personal and financial information only.
          Your partner will complete a separate questionnaire using their own information.
        </>
      }
      exitHref={DASHBOARD}
    />
    </>
  );
}
