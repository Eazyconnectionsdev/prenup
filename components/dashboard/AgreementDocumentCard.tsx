"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, Loader2, RefreshCw } from "lucide-react";
import {
  downloadVersionFile,
  fetchAllVersions,
  fetchVersionDetail,
  generateUserAgreement,
  saveBlob,
} from "@/lib/api/agreement";
import { agreementTypeLabel } from "@/lib/agreementTypes";
import type { VersionDetail, VersionEntry } from "@/types/agreement";

function DownloadIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      className="h-3.5 w-3.5"
    >
      <path d="M12 4v11" />
      <path d="M7 11l5 5 5-5" />
      <path d="M5 20h14" />
    </svg>
  );
}

function versionLabel(version?: string | null): string {
  if (!version) return "";
  // The full number, so a case manager's revision (v2.0 -> v2.1) shows as new.
  const number = /^v?(\d+(?:\.\d+)?)/i.exec(version.trim())?.[1];
  return number ? `Version ${number}` : version;
}

type FileKind = "pdf" | "docx";

type Row = {
  kind: FileKind;
  format: string;
  cta: string;
};

/** How often the card looks for a new version while the dashboard is open. */
const REFRESH_MS = 60_000;


export default function AgreementDocumentCard({
  caseId,
  agreementType,
}: {
  caseId: string | null;
  agreementType?: string | null;
}) {
  const [versions, setVersions] = useState<VersionEntry[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(caseId));
  const [reloadKey, setReloadKey] = useState(0);
  const [detail, setDetail] = useState<VersionDetail | null>(null);
  const [downloading, setDownloading] = useState<FileKind | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  // A ref, not state: it blocks a second click within the same render, before
  // isGenerating has had a chance to disable the button. Two generations at
  // once race for the same version number and one of them fails.
  const generateInFlight = useRef(false);

  useEffect(() => {
    if (!caseId) return;

    let cancelled = false;
    void (async () => {
      const result = await fetchAllVersions(caseId);
      if (cancelled) return;
      if (result.success) {
        setVersions(result.data ?? []);
        setLoadError(null);
      } else {
        setLoadError(result.error);
      }
      setIsLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [caseId, reloadKey]);

  // A case manager or lawyer can publish a new version at any time. Look again
  // when the user comes back to the tab and once a minute while it is open,
  // quietly: the current files stay on screen until the new list arrives.
  useEffect(() => {
    if (!caseId) return;

    let inFlight = false;
    const refresh = async () => {
      if (inFlight || document.visibilityState !== "visible") return;
      inFlight = true;
      try {
        const result = await fetchAllVersions(caseId);
        if (result.success) {
          setVersions(result.data ?? []);
          setLoadError(null);
        }
      } finally {
        inFlight = false;
      }
    };

    const timer = window.setInterval(refresh, REFRESH_MS);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [caseId]);

  const reload = () => {
    setIsLoading(true);
    setLoadError(null);
    setDetail(null);
    setReloadKey((key) => key + 1);
  };

  const current = versions?.find((v) => v.isLatest) ?? versions?.[0] ?? null;

  const handleGenerate = async () => {
    if (!caseId || generateInFlight.current) return;
    generateInFlight.current = true;
    setIsGenerating(true);
    setGenerateError(null);
    try {
      const result = await generateUserAgreement(caseId);
      if (result.success) reload();
      else setGenerateError(result.error);
    } finally {
      generateInFlight.current = false;
      setIsGenerating(false);
    }
  };

  const handleDownload = async (kind: FileKind) => {
    if (!caseId || !current) return;
    setDownloadError(null);
    setDownloading(kind);

    try {
      // The detail call is still made first so a version with no PDF says so
      // without a round trip that can only fail.
      let version = detail;
      if (!version || version.id !== current.id) {
        const result = await fetchVersionDetail(caseId, current.id);
        if (!result.success) {
          setDownloadError(result.error);
          return;
        }
        version = result.data;
        setDetail(version);
      }

      const available = kind === "pdf" ? version.hasPdf : version.hasDocx;
      if (available === false) {
        setDownloadError(
          kind === "pdf"
            ? "This version has no PDF yet. Generating the agreement again will add one."
            : "This version has no Word file.",
        );
        return;
      }

      // Fetched from the API and saved here, rather than opening the bucket
      // URL in a tab. The old call did that after awaiting the detail above,
      // by which point the click's user activation was gone and the browser
      // blocked the popup -- which is why the buttons appeared to do nothing.
      const file = await downloadVersionFile(caseId, current.id, kind);
      if (!file.success) {
        setDownloadError(file.error);
        return;
      }
      saveBlob(file.data.blob, file.data.fileName);
    } finally {
      setDownloading(null);
    }
  };

  // Both rows are the same, latest version of the agreement: one as a PDF to
  // read, one as a Word file to edit. (The Word row used to be titled
  // "Financial Disclosure Schedule", so it did not look like the agreement.)
  const agreementTitle =
    agreementTypeLabel(agreementType) ?? current?.title ?? "Prenuptial Agreement";
  const rows: Row[] = [
    { kind: "pdf", format: "PDF", cta: "Download PDF" },
    { kind: "docx", format: "Word document", cta: "Download Word" },
  ];

  return (
    <section
      aria-label="Your draft agreement"
      className="w-full rounded-2xl border border-[#EDEDF5] bg-white p-5 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EDE9FE] text-[#5B3FD9]"
          >
            <FileText className="h-4 w-4" strokeWidth={1.8} />
          </span>
          <h3 className="text-base font-bold tracking-tight text-[#1E1B3C]">
            Your Draft Agreement
          </h3>
        </div>
        {!current && !isLoading && !loadError && (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
            Generating
          </span>
        )}
      </div>

      {isLoading && !versions ? (
        <div className="mt-4 animate-pulse space-y-2 rounded-xl border border-[#EDEDF5] p-3">
          <div className="h-4 w-40 rounded bg-[#EDEDF5]" />
          <div className="h-3 w-56 rounded bg-[#F4F4F9]" />
        </div>
      ) : loadError ? (
        <div className="mt-4 rounded-xl border border-[#FDE2E2] bg-[#FEF6F6] p-3">
          <p className="text-xs text-[#B42318]">{loadError}</p>
          <button
            type="button"
            onClick={reload}
            className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9] hover:underline"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Try again
          </button>
        </div>
      ) : current ? (
        <>
          <div className="mt-4 flex flex-col gap-3">
            {rows.map((row) => (
              <div
                key={row.kind}
                className="flex items-center justify-between gap-3 rounded-xl bg-[#F8F7FF] p-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#5B3FD9]"
                  >
                    <FileText className="h-5 w-5" strokeWidth={1.8} />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#1E1B3C]">
                      {agreementTitle}
                    </div>
                    <div className="truncate text-xs text-[#8A8AA0]">
                      {versionLabel(current.version)} · {row.format}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleDownload(row.kind)}
                  disabled={downloading !== null}
                  className="flex flex-shrink-0 items-center gap-1.5 rounded-lg bg-[#5B3FD9] px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#4C33B8] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {downloading === row.kind ? (
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <DownloadIcon />
                  )}
                  {row.cta}
                </button>
              </div>
            ))}
          </div>

          {downloadError && (
            <p className="mt-2 text-xs text-[#B42318]">{downloadError}</p>
          )}

          {versions && versions.length > 1 && (
            <p className="mt-3 text-xs text-[#8A8AA0]">
              {versions.length} versions on file · Latest version shown
            </p>
          )}
        </>
      ) : (
        <div className="mt-4 rounded-xl border border-[#EDEDF5] p-3">
          <p className="text-sm text-gray-500">
            Your agreement is being prepared. It will appear here shortly.
          </p>
          <div className="mt-3 flex items-center gap-4">
            <button
              type="button"
              onClick={reload}
              className="flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9] hover:underline"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={isGenerating}
              className="flex items-center gap-1.5 rounded-lg border border-[#DDD6FE] px-3 py-1.5 text-xs font-semibold text-[#6D28D9] hover:bg-[#FAF9FF] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isGenerating && (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              )}
              Generate now
            </button>
          </div>
          {generateError && (
            <p className="mt-2 text-xs text-[#B42318]">{generateError}</p>
          )}
        </div>
      )}
    </section>
  );
}
