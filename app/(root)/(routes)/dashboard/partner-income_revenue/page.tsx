"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useQuestionnaire } from "@/components/questionnaire/useQuestionnaire";
import { EditingPartnerProvider } from "@/components/questionnaire/EditingPartnerContext";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import IncomeRevenueForm from "@/components/questionnaire/forms/IncomeRevenueForm";
import OwnForm from "../income_revenue/page";


function PartnerIncomeRevenueView() {
  const [saved, setSaved] = useState<Record<string, unknown> | undefined>();

  const { isLoading } = useQuestionnaire({
    step: "income_revenue",
    source: "partner",
    onLoad: (section) => {
      if (section?.incomeAndRevenue) setSaved(section.incomeAndRevenue);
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
    <IncomeRevenueForm
      readOnly
      initialValues={saved}
      title="Partner's Income & Revenue"
      description="A read-only view of the income and revenue your partner has declared."
    />
  );
}

export default function PartnerIncomeRevenuePage() {
  const { iDisapproved } = useJointSectionStatus();

  if (iDisapproved) {
    return (
      <EditingPartnerProvider>
        <OwnForm />
      </EditingPartnerProvider>
    );
  }

  return <PartnerIncomeRevenueView />;
}
