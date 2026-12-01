"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import Axios from "@/lib/ApiConfig";
import { getErrorMessage } from "@/lib/api/http-error";
import PersonalInformationForm, {
  type PersonalInfoPayload,
} from "@/components/questionnaire/forms/PersonalInformationForm";

type Status = { tone: "ok" | "error"; text: string } | null;

/**
 * Personal Information on the staff "Update case" pages (case manager and
 * lawyer). The same form the couple fills in, loaded from and saved to the case
 * in the URL. Staff stay on the page after saving; there is no next step.
 */
export function UpdateCasePersonalInformation() {
  const params = useParams();
  const caseId = params?.id as string;

  const [initialValues, setInitialValues] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  // The full saved section. The save replaces the whole section, so answers
  // this form does not show (phone, email, older fields) are sent back as they were.
  const savedRef = useRef<Record<string, unknown>>({});

  useEffect(() => {
    if (!caseId) return;
    let cancelled = false;
    Axios.get(`/cases/${caseId}/section/myInformation`)
      .then(({ data: res }) => {
        if (cancelled) return;
        const section = res?.data?.personalInformation ?? {};
        savedRef.current = section;
        setInitialValues(section);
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
  }, [caseId]);

  const handleSave = async (payload: PersonalInfoPayload) => {
    const body = { ...savedRef.current, ...payload };
    try {
      setSaving(true);
      setStatus(null);
      await Axios.post(`/cases/${caseId}/questionnaire/personal-information`, body);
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
    <PersonalInformationForm
      initialValues={initialValues}
      onSubmit={handleSave}
      isSaving={saving}
      description="This partner's own personal details, completed independently."
      submitLabel="Save"
      status={status}
      onEdit={clearStatus}
    />
  );
}
