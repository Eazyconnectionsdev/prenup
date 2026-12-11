"use client";

// Catches a crash in the root layout itself, which app/error.tsx cannot.
// It replaces the whole document, so it brings its own <html>, <body> and
// styles.

import "@/app/globals.css";
import { useEffect } from "react";
import { ErrorFallback } from "@/components/errors/ErrorFallback";
import { reportClientError } from "@/lib/errorReporting";

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    reportClientError("RENDER", error, { digest: error.digest });
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-full flex flex-col bg-[#f7f4ee] font-sans antialiased">
        <title>Something went wrong | Lets Prenup Portal</title>
        <ErrorFallback digest={error.digest} onRetry={retry} />
      </body>
    </html>
  );
}
