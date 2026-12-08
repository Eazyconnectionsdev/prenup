"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useQuestionnaire } from "@/components/questionnaire/useQuestionnaire";
import { EditingPartnerProvider } from "@/components/questionnaire/EditingPartnerContext";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import PersonalInformationForm from "@/components/questionnaire/forms/PersonalInformationForm";
import OwnForm from "../personal-info/page";


function PartnerPersonalInfoView() {
  const [saved, setSaved] = useState<Record<string, unknown> | undefined>();

  const { isLoading } = useQuestionnaire({
    step: "personal-info",
    source: "partner",
    onLoad: (section) => {
      if (section?.personalInformation) setSaved(section.personalInformation);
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
    <PersonalInformationForm
      readOnly
      initialValues={saved}
      title="Partner's Personal Information"
      description="A read-only view of the personal information your partner has provided."
    />
  );
}

export default function PartnerPersonalInfoPage() {
  const { iDisapproved } = useJointSectionStatus();
  if (iDisapproved) {
    return (
      <EditingPartnerProvider>
        <OwnForm />
      </EditingPartnerProvider>
    );
  }

  return <PartnerPersonalInfoView />;
}
