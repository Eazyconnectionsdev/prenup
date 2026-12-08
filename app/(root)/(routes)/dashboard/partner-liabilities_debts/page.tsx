"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useQuestionnaire } from "@/components/questionnaire/useQuestionnaire";
import { EditingPartnerProvider } from "@/components/questionnaire/EditingPartnerContext";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import LiabilitiesDebtsForm from "@/components/questionnaire/forms/LiabilitiesDebtsForm";
import OwnForm from "../liabilities_debts/page";


function PartnerLiabilitiesDebtsView() {
  const [saved, setSaved] = useState<Record<string, unknown> | undefined>();

  const { isLoading } = useQuestionnaire({
    step: "liabilities_debts",
    source: "partner",
    onLoad: (section) => {
      if (section?.liabilitiesAndDebts) setSaved(section.liabilitiesAndDebts);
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
    <LiabilitiesDebtsForm
      readOnly
      initialValues={saved}
      title="Partner's Personal Liabilities"
      description="A read-only view of the debts and financial obligations your partner has declared."
    />
  );
}

export default function PartnerLiabilitiesDebtsPage() {
  const { iDisapproved } = useJointSectionStatus();
  if (iDisapproved) {
    return (
      <EditingPartnerProvider>
        <OwnForm />
      </EditingPartnerProvider>
    );
  }

  return <PartnerLiabilitiesDebtsView />;
}
