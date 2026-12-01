"use client";

/**
 * app/(root)/(routes)/dashboard/partner-personal-info/page.tsx
 *
 * The partner's Personal Information, read-only.
 *
 * DATA FLOW
 *   1. LOAD   useQuestionnaire({ source: "partner" })
 *             -> GET /cases/{caseId}/section/{the other partner's section}
 *   2. SHOW   the shared PersonalInformationForm, every control disabled
 *
 * There is nothing to validate or save here, so the form gets no onSubmit and
 * shows no footer.
 *
 * The one exception is the partner who sent the case back for changes -- they
 * edit their partner's answers in the real form, so they get that instead.
 */

import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { useQuestionnaire } from "@/components/questionnaire/useQuestionnaire";
import { EditingPartnerProvider } from "@/components/questionnaire/EditingPartnerContext";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import PersonalInformationForm from "@/components/questionnaire/forms/PersonalInformationForm";
import OwnForm from "../personal-info/page";

/* -------------------------------------------------------------------------- */
/*  The read-only view                                                         */
/* -------------------------------------------------------------------------- */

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

/* -------------------------------------------------------------------------- */
/*  Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function PartnerPersonalInfoPage() {
  const { iDisapproved } = useJointSectionStatus();

  // The partner who sent the case back for changes edits their partner's
  // answers in the real form; everyone else sees the read-only view.
  if (iDisapproved) {
    return (
      <EditingPartnerProvider>
        <OwnForm />
      </EditingPartnerProvider>
    );
  }

  return <PartnerPersonalInfoView />;
}
