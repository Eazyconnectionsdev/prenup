"use client";

import { AlertTriangle, RefreshCw, RotateCcw } from "lucide-react";

/**
 * Shown when a page crashes (app/error.tsx, app/global-error.tsx). The error
 * has already been reported to Admin -> Internal Errors; the reference lets
 * support find it there.
 */
export function ErrorFallback({ digest, onRetry }: { digest?: string; onRetry: () => void }) {
  return (
    <div className="min-h-screen flex-1 w-full flex items-center justify-center bg-[#f7f4ee] p-6">
      <div className="w-full max-w-[460px] rounded-2xl border border-slate-200 bg-white p-8 shadow-sm text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50">
          <AlertTriangle className="h-6 w-6 text-rose-600" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Something went wrong</h2>
        <p className="mt-2 text-sm text-slate-600">
          This page ran into an unexpected problem. Our team has been notified automatically. Please try again.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Try again
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Reload page
          </button>
        </div>
        {digest && <p className="mt-6 text-[11px] text-slate-400">Reference: {digest}</p>}
      </div>
    </div>
  );
}
