"use client";

import { useEffect, useState } from "react";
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

import FillDummyDataButton from "@/components/dev/FillDummyDataButton";
import { dummyJointLiabilities } from "@/lib/dummyData/joint";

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

  const { canEditJoint: canEdit } = useJointSectionStatus();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [dummy, setDummy] = useState<Record<string, unknown> | undefined>();

  const savedSection = (
    currentCase?.jointInformation as Record<string, unknown> | undefined
  )?.jointLiabilitiesAndDebts as Record<string, unknown> | undefined;

  useEffect(() => {
    const mainEl = document.querySelector("main");
    if (mainEl) mainEl.scrollTop = 0;
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, []);

  const save = async (payload: JointLiabilitiesPayload) => {
    setIsSubmitting(true);
    setActionError(null);
    try {
      await Axios.post(`/cases/${caseId}/questionnaire/joint-liabilities-and-debts`, payload);
      if (caseId) await dispatch(getCasesDetails(caseId));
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
    <>
    <FillDummyDataButton onFill={() => setDummy(dummyJointLiabilities())} disabled={!canEdit} />
    <JointLiabilitiesForm
      initialValues={dummy ?? savedSection}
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
    </>
  );
}
