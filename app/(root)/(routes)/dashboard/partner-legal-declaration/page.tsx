"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useQuestionnaire } from "@/components/questionnaire/useQuestionnaire";
import { EditingPartnerProvider } from "@/components/questionnaire/EditingPartnerContext";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import LegalDeclarationForm from "@/components/questionnaire/forms/LegalDeclarationForm";
import OwnForm from "../legal-declaration/page";


function PartnerLegalDeclarationView() {
  const [saved, setSaved] = useState<Record<string, unknown> | undefined>();

  const { isLoading } = useQuestionnaire({
    step: "legal-declaration",
    source: "partner",
    onLoad: (section) => {
      if (section?.legalDeclaration) setSaved(section.legalDeclaration);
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
    <LegalDeclarationForm
      readOnly
      initialValues={saved}
      title="Partner's Legal Declarations"
      description="A read-only view of the legal declarations your partner has provided."
    />
  );
}


export default function PartnerLegalDeclarationPage() {
  const { iDisapproved } = useJointSectionStatus();

  if (iDisapproved) {
    return (
      <EditingPartnerProvider>
        <OwnForm />
      </EditingPartnerProvider>
    );
  }

  return <PartnerLegalDeclarationView />;
}
