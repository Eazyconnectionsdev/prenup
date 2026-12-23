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
import JointAssetsForm, {
  type JointAssetsPayload,
} from "@/components/questionnaire/forms/JointAssetsForm";

import FillDummyDataButton from "@/components/dev/FillDummyDataButton";
import { dummyJointAssets } from "@/lib/dummyData/joint";

export { jointAssetsSchema } from "@/components/questionnaire/forms/JointAssetsForm";

const DASHBOARD = "/dashboard";
const PREVIOUS_STEP = "/dashboard/liabilities_debts";
const NEXT_STEP = "/dashboard/joint-income-revenue";
const STEP_LABEL = "Step 1 of 4";

export default function JointAssetsPage() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const caseId = useSelector((state: RootState) => state.auth.caseId);

  const { canEditJoint: canEdit } = useJointSectionStatus();

  const [saved, setSaved] = useState<Record<string, unknown> | undefined>();
  const [isSaving, setIsSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!caseId) return;

    let cancelled = false;

    Axios.get(`/cases/${caseId}/section/jointInformation`)
      .then(({ data }) => {
        const answers = data?.data?.jointAssets;
        if (!cancelled && answers) setSaved(answers);
      })
      .catch((error) => {
        console.error("Error fetching joint assets:", error);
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

  const save = async (payload: JointAssetsPayload) => {
    try {
      setIsSaving(true);
      await Axios.post(`/cases/${caseId}/questionnaire/joint-assets`, payload);
      setSubmitted(true);
      if (caseId) dispatch(getCasesDetails(caseId));
      showSavedToast({
        title: "Joint assets saved.",
        description: "Moving to Joint Income & Revenue...",
        onClose: () => router.push(NEXT_STEP),
      });
    } catch (error) {
      toast.error(getErrorMessage(error, "Couldn't save joint assets."));
      setIsSaving(false);
    }
  };

  return (
    <>
    <FillDummyDataButton onFill={() => setSaved(dummyJointAssets())} disabled={!canEdit} />
    <JointAssetsForm
      initialValues={saved}
      onSubmit={save}
      readOnly={!canEdit}
      isSaving={isSaving}
      stepLabel={STEP_LABEL}
      banner={<JointStatusBanner />}
      exitHref={DASHBOARD}
      prevHref={PREVIOUS_STEP}
      nextHref={NEXT_STEP}
      status={submitted ? { tone: "ok", text: "Shared assets saved successfully." } : null}
    />
    </>
  );
}
