"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useQuestionnaire } from "@/components/questionnaire/useQuestionnaire";
import { EditingPartnerProvider } from "@/components/questionnaire/EditingPartnerContext";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import IndividualAssetsForm from "@/components/questionnaire/forms/IndividualAssetsForm";
import OwnForm from "../individual_assets/page";

function PartnerIndividualAssetsView() {
  const [saved, setSaved] = useState<Record<string, unknown> | undefined>();

  const { isLoading } = useQuestionnaire({
    step: "individual_assets",
    source: "partner",
    onLoad: (section) => {
      if (section?.individualAssets) setSaved(section.individualAssets);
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
    <IndividualAssetsForm
      readOnly
      initialValues={saved}
      title="Partner's Individual Assets"
      description="A read-only view of the individual assets your partner has declared."
    />
  );
}

export default function PartnerIndividualAssetsPage() {
  const { iDisapproved } = useJointSectionStatus();

  if (iDisapproved) {
    return (
      <EditingPartnerProvider>
        <OwnForm />
      </EditingPartnerProvider>
    );
  }

  return <PartnerIndividualAssetsView />;
}
