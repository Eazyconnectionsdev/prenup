"use client";

/**
 * The couple's two ways of showing a shared questionnaire form:
 *   CustomerStepPage   their own answers: load, save, move to the next step
 *   PartnerStepPage    the other partner's answers, read only (or the real
 *                      form for the partner who sent the case back for changes)
 */

import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useQuestionnaire } from "@/components/questionnaire/useQuestionnaire";
import { EditingPartnerProvider } from "@/components/questionnaire/EditingPartnerContext";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import type { QuestionnaireStepSlug } from "@/types/questionnaire/steps";
import type { SectionFormProps } from "./sectionForm";

type SectionForm = React.ComponentType<SectionFormProps<any>>;

/** Back and "Save and exit" both leave the questionnaire. */
const DASHBOARD = "/dashboard";

function Loading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm font-medium text-slate-500">
      <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
      Loading your information...
    </div>
  );
}

export function CustomerStepPage({
  step,
  field,
  Form,
}: {
  /** The questionnaire step, e.g. "legal-declaration". */
  step: QuestionnaireStepSlug;
  /** Where the answers sit in the section, e.g. "legalDeclaration". */
  field: string;
  Form: SectionForm;
}) {
  const [saved, setSaved] = useState<Record<string, unknown> | undefined>();

  // Nothing can be saved while the partner is reviewing or editing.
  const { lockedOut: iAmWaitingForReview } = useJointSectionStatus();

  // LOAD + SAVE + NAVIGATE all live in this one hook.
  const { isLoading, isSaving, save, stepInfo } = useQuestionnaire({
    step,
    onLoad: (section) => setSaved(section?.[field]),
  });

  // A form always opens at its first question, not wherever the last page was.
  useEffect(() => {
    const mainEl = document.querySelector("main");
    if (mainEl) mainEl.scrollTop = 0;
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, []);

  if (isLoading) return <Loading />;

  return (
    <Form
      initialValues={saved}
      onSubmit={save}
      isSaving={isSaving}
      submitDisabled={iAmWaitingForReview}
      stepInfo={stepInfo}
      exitHref={DASHBOARD}
    />
  );
}

function PartnerView({
  step,
  field,
  Form,
  title,
  description,
}: {
  step: QuestionnaireStepSlug;
  field: string;
  Form: SectionForm;
  title: string;
  description: string;
}) {
  const [saved, setSaved] = useState<Record<string, unknown> | undefined>();

  const { isLoading } = useQuestionnaire({
    step,
    source: "partner",
    onLoad: (section) => {
      if (section?.[field]) setSaved(section[field]);
    },
  });

  if (isLoading) return <Loading />;

  return <Form readOnly initialValues={saved} title={title} description={description} />;
}

export function PartnerStepPage({
  OwnPage,
  ...view
}: {
  step: QuestionnaireStepSlug;
  field: string;
  Form: SectionForm;
  title: string;
  description: string;
  /** The couple's own page for this step. */
  OwnPage: React.ComponentType;
}) {
  const { iDisapproved } = useJointSectionStatus();

  // The partner who sent the case back for changes edits their partner's
  // answers in the real form; everyone else sees the read-only view.
  if (iDisapproved) {
    return (
      <EditingPartnerProvider>
        <OwnPage />
      </EditingPartnerProvider>
    );
  }

  return <PartnerView {...view} />;
}
