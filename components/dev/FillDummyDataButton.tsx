"use client";

/**
 * components/dev/FillDummyDataButton.tsx
 *
 * A testing aid: a button that sits on a questionnaire page (outside its form)
 * and fills the form with dummy answers. The page passes the dummy data to the
 * form as its `initialValues`, so the form itself needs no changes.
 *
 * Shown in development, or in any build where ENABLE_DUMMY_FILL=true. Set it
 * to "false" to hide it everywhere. The variable reaches the browser through
 * the `env` block in next.config.ts, and is read when the app is built, so
 * changing it on Vercel needs a redeploy.
 */

import React from "react";
import { Wand2 } from "lucide-react";

const FLAG = process.env.ENABLE_DUMMY_FILL;

export const DUMMY_FILL_ENABLED =
  FLAG === "true" || (FLAG !== "false" && process.env.NODE_ENV !== "production");

export default function FillDummyDataButton({
  onFill,
  label = "Fill with dummy data",
  disabled = false,
}: {
  onFill: () => void;
  label?: string;
  disabled?: boolean;
}) {
  if (!DUMMY_FILL_ENABLED) return null;

  return (
    <div className="bg-[#F8FAFC] px-4 pt-6 sm:px-8 lg:px-12">
      <div className="mx-auto flex max-w-5xl justify-end">
        <button
          type="button"
          onClick={onFill}
          disabled={disabled}
          title="Testing only: fills every field with sample answers"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-dashed border-amber-300 bg-amber-50 px-4 text-[12.5px] font-semibold text-amber-800 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
        >
          <Wand2 className="h-4 w-4" />
          {label}
        </button>
      </div>
    </div>
  );
}
