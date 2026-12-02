"use client";

/**
 * app/(root)/(routes)/dashboard/joint-income-revenue/page.tsx
 *
 * Joint step 2 of 4 - Shared Income & Revenue
 *
 * DATA FLOW
 *   1. LOAD     GET /cases/{caseId}/section/jointInformation -> jointIncomeAndRevenue
 *   2. EDIT + VALIDATE + EXTRACT  JointIncomeForm (shared with the staff pages)
 *   3. SAVE     POST /cases/{caseId}/questionnaire/joint-income-and-revenue
 *   4. NAVIGATE the saved toast's countdown moves on (onContinue, or the next page)
 */

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import Axios from "@/lib/ApiConfig";
import { getErrorMessage } from "@/lib/api/http-error";
import { showSavedToast } from "@/lib/save-toast";
import { AppDispatch, RootState } from "@/store/store";
import { getCasesDetails } from "@/store/asyncThunk/casesThunk";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import { JointStatusBanner } from "@/components/joint/JointStatusBanner";
import JointIncomeForm, {
  type JointIncomePayload,
} from "@/components/questionnaire/forms/JointIncomeForm";

// Kept for the pages that import the schema from here.
export { jointIncomeSchema } from "@/components/questionnaire/forms/JointIncomeForm";

const DASHBOARD = "/dashboard";
const PREVIOUS_STEP = "/dashboard/joint-assets";
const NEXT_STEP = "/dashboard/joint-liabilities-debts";
const STEP_LABEL = "Step 2 of 4";

export default function JointIncomeRevenuePage({
  onContinue,
}: { onContinue?: () => void } = {}) {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const caseId = useSelector((state: RootState) => state.auth.caseId);

  // The joint forms are shared, so only one partner may edit at a time.
  const { canEdit } = useJointSectionStatus();

  // There is nothing to load until a case exists, so the wait only applies
  // once there is one.
  const [isLoading, setIsLoading] = useState(Boolean(caseId));
  const [saved, setSaved] = useState<Record<string, unknown> | undefined>();
  const [isSaving, setIsSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  /* 1. LOAD ---------------------------------------------------------------- */
  useEffect(() => {
    if (!caseId) return;

    let cancelled = false;

    Axios.get(`/cases/${caseId}/section/jointInformation`)
      .then(({ data }) => {
        const answers = data?.data?.jointIncomeAndRevenue;
        if (!cancelled && answers) setSaved(answers);
      })
      .catch((error) => {
        console.error("Error fetching shared income:", error);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [caseId]);

  // A form always opens at its first question, not wherever the last page was.
  useEffect(() => {
    const mainEl = document.querySelector("main");
    if (mainEl) mainEl.scrollTop = 0;
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, []);

  /* 3. SAVE -> 4. NAVIGATE (the form has already validated and extracted) --- */
  const save = async (payload: JointIncomePayload) => {
    try {
      setIsSaving(true);
      await Axios.post(`/cases/${caseId}/questionnaire/joint-income-and-revenue`, payload);
      setSubmitted(true);
      // Refresh so the sidebar tick turns green.
      if (caseId) dispatch(getCasesDetails(caseId));
      // Saving stays on until the toast closes and the next form opens, so
      // the same answers cannot be posted twice during the countdown.
      showSavedToast({
        title: "Joint income saved.",
        description: "Moving to Joint Liabilities & Debts...",
        onClose: () => {
          if (onContinue) onContinue();
          else router.push(NEXT_STEP);
        },
      });
    } catch (error) {
      toast.error(getErrorMessage(error, "Couldn't save joint income."));
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <p className="text-sm font-medium text-slate-500">Loading your information...</p>
      </div>
    );
  }

  return (
    <JointIncomeForm
      initialValues={saved}
      onSubmit={save}
      readOnly={!canEdit}
      isSaving={isSaving}
      stepLabel={STEP_LABEL}
      banner={<JointStatusBanner />}
      exitHref={DASHBOARD}
      prevHref={PREVIOUS_STEP}
      nextHref={NEXT_STEP}
      status={submitted ? { tone: "ok", text: "Saved. Ready for Section 4c." } : null}
    />
  );
}
