"use client";

/**
 * components/questionnaire/forms/sectionForm.ts
 *
 * What every shared questionnaire form (components/questionnaire/forms/*Form.tsx)
 * has in common. A form owns its fields, rules, design and payload; the place
 * that shows it decides where the answers come from and what a submit does:
 *
 *   couple's questionnaire  initialValues + onSubmit (save, then next step)
 *   partner's view          initialValues + readOnly
 *   staff "Update case"     initialValues + onSubmit (save to the case) + status
 *   case detail Forms tab   initialValues + onValuesChange + readOnly + embedded
 *                           (the tab holds the data and saves it with its own button)
 */

import type React from "react";
import { useEffect, useRef } from "react";
import type { FieldValues, UseFormReturn } from "react-hook-form";

export type SectionStatus = { tone: "ok" | "error"; text: string } | null;

/** The step badge and the Back link of the couple's questionnaire. */
export type SectionStepInfo = {
  number: number;
  total: number;
  prevPath?: string;
  nextPath?: string;
};

export type SectionFormProps<P = Record<string, unknown>> = {
  /** The saved section, exactly as the API returns it. */
  initialValues?: Record<string, unknown>;
  /** Receives the validated payload. Leave it out and the form has no footer. */
  onSubmit?: (payload: P) => unknown;
  /** Every edit, as the whole payload (embedded use, where a parent saves). */
  onValuesChange?: (payload: P) => void;
  /** Every control disabled. */
  readOnly?: boolean;
  /** Without the full-page background and padding, for a tab or a card. */
  embedded?: boolean;
  isSaving?: boolean;
  /** Keeps the submit button disabled, e.g. while the partner reviews. */
  submitDisabled?: boolean;
  /** Shows "Step X of Y" and points Back at the previous step. */
  stepInfo?: SectionStepInfo | null;
  /** Where "Save and exit" goes. Hidden when not set. */
  exitHref?: string;
  /** Replaces the page heading. */
  title?: string;
  /** Replaces the line under the heading. */
  description?: React.ReactNode;
  /** Replaces the submit button label. */
  submitLabel?: string;
  /** A result line beside the submit button, e.g. "Saved successfully." */
  status?: SectionStatus;
  /** Called on every edit, e.g. to clear a "Saved" message. */
  onEdit?: () => void;
};

/** True when every answer in `emitted` is already what `incoming` holds. */
function isEcho(incoming: Record<string, unknown> | undefined, emitted: Record<string, unknown>) {
  return Object.keys(emitted).every(
    (key) => JSON.stringify(incoming?.[key]) === JSON.stringify(emitted[key]),
  );
}

/**
 * Keeps a react-hook-form form in step with the place showing it:
 *  - shows newly handed-in answers (but not its own edits echoed back by a
 *    parent, so typing is never interrupted), and
 *  - reports edits through onEdit / onValuesChange.
 */
export function useSectionFormSync<V extends FieldValues, P extends Record<string, unknown>>(
  form: UseFormReturn<V>,
  {
    initialValues,
    fromApi,
    toPayload,
    onValuesChange,
    onEdit,
  }: {
    initialValues?: Record<string, unknown>;
    fromApi: (saved: Record<string, unknown> | undefined) => V;
    toPayload: (values: V) => P;
    onValuesChange?: (payload: P) => void;
    onEdit?: () => void;
  },
) {
  const { reset, watch, getValues } = form;
  const lastEmitted = useRef<P | null>(null);
  const callbacks = useRef({ fromApi, toPayload, onValuesChange, onEdit });

  useEffect(() => {
    callbacks.current = { fromApi, toPayload, onValuesChange, onEdit };
  });

  useEffect(() => {
    if (lastEmitted.current && isEcho(initialValues, lastEmitted.current)) return;
    reset(callbacks.current.fromApi(initialValues));
  }, [initialValues, reset]);

  useEffect(() => {
    const subscription = watch((_values, { name }) => {
      // A reset has no field name; only real edits are reported.
      if (!name) return;
      const { toPayload: extract, onValuesChange: report, onEdit: edited } = callbacks.current;
      edited?.();
      if (report) {
        const payload = extract(getValues());
        lastEmitted.current = payload;
        report(payload);
      }
    });
    return () => subscription.unsubscribe();
  }, [watch, getValues]);
}

/** The outer page wrapper, dropped when the form sits inside a tab. */
export const pageShellClass = (embedded?: boolean) =>
  embedded ? "" : "min-h-full bg-[#F8FAFC] px-3 py-5 sm:px-8 sm:py-8 lg:px-12";
export const pageInnerClass = (embedded?: boolean) => (embedded ? "" : "mx-auto max-w-5xl");
