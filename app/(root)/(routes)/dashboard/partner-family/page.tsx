"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useQuestionnaire } from "@/components/questionnaire/useQuestionnaire";
import { EditingPartnerProvider } from "@/components/questionnaire/EditingPartnerContext";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import FamilyForm from "@/components/questionnaire/forms/FamilyForm";
import OwnForm from "../family/page";
import { LoadingState } from "@/components/questionnaire/QuestionnaireUI";


function PartnerFamilyView() {
  const [saved, setSaved] = useState<Record<string, unknown> | undefined>();

  const { isLoading } = useQuestionnaire({
    step: "family",
    source: "partner",
    onLoad: (section) => {
      if (section?.familyAndDependents) setSaved(section.familyAndDependents);
    },
  });

  if (isLoading) return <LoadingState />;

  return (
    <FamilyForm
      readOnly
      initialValues={saved}
      title="Partner's Family & Dependents"
      description="A read-only view of the family and dependents information your partner has provided."
    />
  );
}


export default function PartnerFamilyPage() {
  const { iDisapproved } = useJointSectionStatus();

  if (iDisapproved) {
    return (
      <EditingPartnerProvider>
        <OwnForm />
      </EditingPartnerProvider>
    );
  }

  return <PartnerFamilyView />;
}
