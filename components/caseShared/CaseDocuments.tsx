"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { AlertTriangle, Download, Loader2, Paperclip, Upload } from "lucide-react";
import Axios from "@/lib/ApiConfig";
import {
  ALLOWED_FILE_EXTENSIONS,
  UPLOAD_TIMEOUT_MS,
  apiError,
  downloadStoredDocument,
  fileProblem,
  formatBytes,
} from "@/components/admin/views/AdminFormKit";

interface CaseDocument {
  _id: string;
  originalName: string;
  fileSize?: number;
  category?: string;
  side?: "P1" | "P2" | null;
  createdAt?: string;
  uploadedBy?: { firstName?: string; lastName?: string } | null;
  /** False for uploads made before files were kept: only the name was recorded. */
  stored: boolean;
}

const CATEGORY_LABELS: Record<string, string> = {
  COUPLE_CONFIRMATION: "Couple confirmation",
  ILA_EVIDENCE: "ILA evidence",
  FINAL_CONFIRMATION: "Final confirmation",
  CM_ATTACHMENT: "Case manager file",
  LEGAL_DOCUMENT: "Lawyer file",
};

const describe = (doc: CaseDocument) =>
  [
    doc.side && `Partner ${doc.side === "P1" ? 1 : 2}`,
    formatBytes(doc.fileSize),
    doc.createdAt &&
      new Date(doc.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }),
    [doc.uploadedBy?.firstName, doc.uploadedBy?.lastName].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join(" · ");

/**
 * The files uploaded on a case, to open or add to. Staff see all of them; the
 * API gives a lawyer only those of the partner they act for.
 */
export default function CaseDocuments({
  basePath,
  canUpload,
  refreshKey,
}: {
  /** `/case-manager/<caseId>` for staff, `/lawyer/<caseId>` for a lawyer. */
  basePath: string;
  canUpload: boolean;
  /** Change it to load the list again, after an upload elsewhere on the page. */
  refreshKey?: unknown;
}) {
  const [documents, setDocuments] = useState<CaseDocument[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { data } = await Axios.get<CaseDocument[]>(`${basePath}/documents`);
      setDocuments(data);
      setError(null);
    } catch (e) {
      setError(apiError(e, "Could not load the documents."));
    }
  }, [basePath]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads from the API
    void load();
  }, [load, refreshKey]);

  const upload = async (file: File) => {
    const problem = fileProblem(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    try {
      setUploading(true);
      const form = new FormData();
      form.append("file", file);
      await Axios.post(`${basePath}/documents`, form, { timeout: UPLOAD_TIMEOUT_MS });
      toast.success("Document uploaded.");
      await load();
    } catch (e) {
      toast.error(apiError(e, "Could not upload the document."));
    } finally {
      setUploading(false);
    }
  };

  const open = async (doc: CaseDocument) => {
    try {
      setOpeningId(doc._id);
      await downloadStoredDocument(basePath, { _id: doc._id, fileName: doc.originalName });
    } catch (e) {
      toast.error(apiError(e, "Could not download the document."));
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <div className="space-y-3">
      {canUpload && (
        <label
          className={`inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors focus-within:ring-2 focus-within:ring-slate-400 ${
            uploading ? "opacity-60" : "cursor-pointer hover:bg-slate-50"
          }`}
        >
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          {uploading ? "Uploading..." : "Add a document"}
          <input
            type="file"
            className="sr-only"
            accept={ALLOWED_FILE_EXTENSIONS.join(",")}
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void upload(file);
            }}
          />
        </label>
      )}

      {error && (
        <p role="alert" className="text-xs text-rose-700">
          {error}
        </p>
      )}
      {!error && documents === null && <p className="text-xs text-slate-400">Loading...</p>}
      {documents?.length === 0 && <p className="text-xs text-slate-400">No documents uploaded yet.</p>}

      {documents && documents.length > 0 && (
        <ul className="space-y-2">
          {documents.map((doc) => (
            <li
              key={doc._id}
              className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs"
            >
              <Paperclip className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
              <div className="min-w-0 flex-1">
                <p className="break-words font-semibold text-slate-800">
                  {doc.originalName}
                  {doc.category && CATEGORY_LABELS[doc.category] && (
                    <span className="ml-2 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600">
                      {CATEGORY_LABELS[doc.category]}
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">{describe(doc)}</p>
                {!doc.stored && (
                  <p className="mt-1 flex items-start gap-1.5 text-[11px] font-medium text-amber-700">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    This file was not kept when it was uploaded. Please upload it again.
                  </p>
                )}
              </div>
              {doc.stored && (
                <button
                  type="button"
                  onClick={() => open(doc)}
                  disabled={openingId === doc._id}
                  aria-label={`Download ${doc.originalName}`}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                >
                  {openingId === doc._id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  Download
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
