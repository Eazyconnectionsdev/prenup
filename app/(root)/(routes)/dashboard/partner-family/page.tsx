"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useQuestionnaire } from "@/components/questionnaire/useQuestionnaire";
import { EditingPartnerProvider } from "@/components/questionnaire/EditingPartnerContext";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import FamilyForm from "@/components/questionnaire/forms/FamilyForm";
import OwnForm from "../family/page";


function PartnerFamilyView() {
  const [saved, setSaved] = useState<Record<string, unknown> | undefined>();

  const { isLoading } = useQuestionnaire({
    step: "family",
    source: "partner",
    onLoad: (section) => {
      if (section?.familyAndDependents) setSaved(section.familyAndDependents);
    },
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm font-medium text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
        Loading your information...
      </div>
    );
  }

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
