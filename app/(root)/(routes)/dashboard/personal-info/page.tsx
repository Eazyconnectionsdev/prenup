"use client";

/**
 * app/(root)/(routes)/dashboard/personal-info/page.tsx
 *
 * Step 1 of 6 - Personal Information
 *
 * DATA FLOW
 *   1. LOAD     useQuestionnaire -> GET /cases/{caseId}/section/{section}
 *                               -> initialValues of the form
 *   2. EDIT + VALIDATE + EXTRACT  PersonalInformationForm (shared with the
 *               case manager and lawyer "Update case" pages)
 *   3. SAVE     useQuestionnaire.save() -> POST /cases/{caseId}/questionnaire/personal-information
 *   4. NAVIGATE save() raises the saved toast, whose countdown moves to the next step
 */

import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useQuestionnaire } from "@/components/questionnaire/useQuestionnaire";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import PersonalInformationForm from "@/components/questionnaire/forms/PersonalInformationForm";

// Kept for the pages that import the schema from here.
export { personalInfoSchema } from "@/components/questionnaire/forms/PersonalInformationForm";

/** Back and "Save and exit" both leave the questionnaire. */
const DASHBOARD = "/dashboard";

export default function PersonalInfoPage() {
  const [saved, setSaved] = useState<Record<string, unknown> | undefined>();

  // Nothing can be saved while the partner is reviewing or editing.
  const { lockedOut: iAmWaitingForReview } = useJointSectionStatus();

  /* LOAD + SAVE + NAVIGATE all live in this one hook ----------------------- */
  const { isLoading, isSaving, save, stepInfo } = useQuestionnaire({
    step: "personal-info",
    onLoad: (section) => setSaved(section?.personalInformation),
  });

  // A form always opens at its first question, not wherever the last page was.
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
  );
}
