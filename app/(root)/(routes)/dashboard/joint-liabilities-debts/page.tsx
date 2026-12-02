"use client";

/**
 * app/(root)/(routes)/dashboard/joint-liabilities-debts/page.tsx
 *
 * Joint step 3 of 4 - Shared Liabilities & Outstanding Debts
 *
 * DATA FLOW
 *   1. LOAD     the joint section is already in the store -> jointLiabilitiesAndDebts
 *   2. EDIT + VALIDATE + EXTRACT  JointLiabilitiesForm (shared with the staff pages)
 *   3. SAVE     POST /cases/{caseId}/questionnaire/joint-liabilities-and-debts
 *   4. NAVIGATE the saved toast's countdown moves on (onContinue, or the next page)
 */

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import Axios from "@/lib/ApiConfig";
import { showSavedToast } from "@/lib/save-toast";
import { AppDispatch, RootState } from "@/store/store";
import { getCasesDetails } from "@/store/asyncThunk/casesThunk";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import { JointStatusBanner } from "@/components/joint/JointStatusBanner";
import JointLiabilitiesForm, {
  type JointLiabilitiesPayload,
} from "@/components/questionnaire/forms/JointLiabilitiesForm";

// Kept for the pages that import the schema from here.
export { jointLiabilitiesSchema } from "@/components/questionnaire/forms/JointLiabilitiesForm";

const DASHBOARD = "/dashboard";
const PREVIOUS_STEP = "/dashboard/joint-income-revenue";
const NEXT_STEP = "/dashboard/matrimonial-agreement";
const STEP_LABEL = "Step 3 of 4";

export default function JointLiabilitiesPage({
  onContinue,
}: { onContinue?: () => void } = {}) {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const caseId = useSelector((state: RootState) => state.auth.caseId);
  const currentCase = useSelector((state: RootState) => state.cases);

  // The joint forms are shared, so only one partner may edit at a time.
  const { canEdit } = useJointSectionStatus();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  /* 1. LOAD -- the joint section is already in the store ------------------- */
  const savedSection = (
    currentCase?.jointInformation as Record<string, unknown> | undefined
  )?.jointLiabilitiesAndDebts as Record<string, unknown> | undefined;

  // A form always opens at its first question, not wherever the last page was.
  useEffect(() => {
    const mainEl = document.querySelector("main");
    if (mainEl) mainEl.scrollTop = 0;
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, []);

  /* 3. SAVE -> 4. NAVIGATE (the form has already validated and extracted) --- */
  const save = async (payload: JointLiabilitiesPayload) => {
    setIsSubmitting(true);
    setActionError(null);
    try {
      await Axios.post(`/cases/${caseId}/questionnaire/joint-liabilities-and-debts`, payload);
      if (caseId) await dispatch(getCasesDetails(caseId));
      // Submitting stays on until the toast closes and the next form opens,
      // so the same answers cannot be posted twice during the countdown.
      showSavedToast({
        title: "Joint liabilities saved.",
        description: "Moving to Matrimonial Agreement & Review...",
        onClose: () => {
          if (onContinue) onContinue();
          else router.push(NEXT_STEP);
        },
      });
    } catch (error) {
      console.error("Error saving shared liabilities:", error);
      setActionError("Something went wrong saving your changes. Please try again.");
      setIsSubmitting(false);
    }
  };

  if (!currentCase || currentCase.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <p className="text-sm font-medium text-slate-500">Loading your information...</p>
      </div>
    );
  }

  return (
    <JointLiabilitiesForm
      initialValues={savedSection}
      onSubmit={save}
      readOnly={!canEdit}
      isSaving={isSubmitting}
      stepLabel={STEP_LABEL}
      banner={<JointStatusBanner isReviewPage />}
      exitHref={DASHBOARD}
      prevHref={PREVIOUS_STEP}
      nextHref={NEXT_STEP}
      status={actionError ? { tone: "error", text: actionError } : null}
    />
  );
}
