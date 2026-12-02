"use client";

/**
 * Staff (case manager and lawyer) ways of showing a shared questionnaire form:
 *   UpdateCaseSection  an "Update case" page: load the case's answers, save them back
 *   formsTabView       the case detail Forms tab: read only until CM editing is
 *                      on; edits go to the tab, which saves with its own button
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import Axios from "@/lib/ApiConfig";
import { getErrorMessage } from "@/lib/api/http-error";
import type { SectionFormProps, SectionStatus } from "@/components/questionnaire/forms/sectionForm";

type SectionForm = React.ComponentType<SectionFormProps<any>>;

export function UpdateCaseSection({
  step,
  section,
  field,
  Form,
  description,
}: {
  /** Questionnaire API step, e.g. "partner-individual-assets". */
  step: string;
  /** Section of the case, e.g. "partnerInformation". */
  section: string;
  /** Field inside the section, e.g. "individualAssets". */
  field: string;
  Form: SectionForm;
  description?: React.ReactNode;
}) {
  const params = useParams();
  const caseId = params?.id as string;

  const [initialValues, setInitialValues] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<SectionStatus>(null);

  // The full saved answers. A save replaces the whole field, so anything this
  // form does not show is sent back as it was.
  const savedRef = useRef<Record<string, unknown>>({});

  useEffect(() => {
    if (!caseId) return;
    let cancelled = false;
    Axios.get(`/cases/${caseId}/section/${section}`)
      .then(({ data: res }) => {
        if (cancelled) return;
        const saved = res?.data?.[field] ?? {};
        savedRef.current = saved;
        setInitialValues(saved);
      })
      .catch((error) => {
        if (!cancelled) {
          setStatus({ tone: "error", text: getErrorMessage(error, "Couldn't load the saved answers.") });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [caseId, section, field]);

  const handleSave = async (payload: Record<string, unknown>) => {
    const body = { ...savedRef.current, ...payload };
    try {
      setSaving(true);
      setStatus(null);
      await Axios.post(`/cases/${caseId}/questionnaire/${step}`, body);
      savedRef.current = body;
      setStatus({ tone: "ok", text: "Saved successfully." });
    } catch (error) {
      setStatus({ tone: "error", text: getErrorMessage(error, "Couldn't save this form.") });
    } finally {
      setSaving(false);
    }
  };

  const clearStatus = useCallback(() => setStatus(null), []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-slate-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading…
      </div>
    );
  }

  return (
    <Form
      initialValues={initialValues}
      onSubmit={handleSave}
      isSaving={saving}
      description={description}
      submitLabel="Save"
      status={status}
      onEdit={clearStatus}
    />
  );
}

/** The props the case detail Forms tab passes to each form. */
export type FormsTabProps = {
  data?: any;
  isEditing: boolean;
  onChange: (field: string, value: any) => void;
};

/**
 * A shared form as the Forms tab shows it. Only the answers that changed are
 * passed to the tab, so whatever else the section holds stays as it was.
 */
const NO_ANSWERS: Record<string, unknown> = {};

export function formsTabView(Form: SectionForm, description?: React.ReactNode) {
  function FormsTabView({ data, isEditing, onChange }: FormsTabProps) {
    // A stable empty object, so an unanswered section does not reset the form on every render.
    const saved: Record<string, unknown> = data ?? NO_ANSWERS;
    return (
      <Form
        embedded
        initialValues={saved}
        readOnly={!isEditing}
        description={description}
        onValuesChange={(payload) => {
          Object.entries(payload as Record<string, unknown>).forEach(([key, value]) => {
            if (JSON.stringify(saved[key]) !== JSON.stringify(value)) onChange(key, value);
          });
        }}
      />
    );
  }
  return FormsTabView;
}
