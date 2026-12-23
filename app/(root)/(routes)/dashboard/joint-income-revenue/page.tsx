"use client";

import { useEffect, useState } from "react";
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

import FillDummyDataButton from "@/components/dev/FillDummyDataButton";
import { dummyJointIncome } from "@/lib/dummyData/joint";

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

  const { canEditJoint: canEdit } = useJointSectionStatus();

  const [isLoading, setIsLoading] = useState(Boolean(caseId));
  const [saved, setSaved] = useState<Record<string, unknown> | undefined>();
  const [isSaving, setIsSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);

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

  useEffect(() => {
    const mainEl = document.querySelector("main");
    if (mainEl) mainEl.scrollTop = 0;
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, []);

  const save = async (payload: JointIncomePayload) => {
    try {
      setIsSaving(true);
      await Axios.post(`/cases/${caseId}/questionnaire/joint-income-and-revenue`, payload);
      setSubmitted(true);
      if (caseId) dispatch(getCasesDetails(caseId));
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
    <>
    <FillDummyDataButton onFill={() => setSaved(dummyJointIncome())} disabled={!canEdit} />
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
    </>
  );
}
