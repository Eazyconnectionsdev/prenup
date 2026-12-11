"use client";

// Catches a crash in any page (or nested layout) and reports it to
// Admin -> Internal Errors. The root layout, with its providers, stays.

import { useEffect } from "react";
import { ErrorFallback } from "@/components/errors/ErrorFallback";
import { reportClientError } from "@/lib/errorReporting";

export default function PageError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    reportClientError("RENDER", error, { digest: error.digest });
  }, [error]);

  return <ErrorFallback digest={error.digest} onRetry={retry} />;
}
