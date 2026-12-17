"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "react-toastify";
import { AlertTriangle, CheckCircle2, DatabaseBackup, Download, Loader2 } from "lucide-react";
import Axios from "@/lib/ApiConfig";
import { apiError, formatBytes } from "@/components/admin/views/AdminFormKit";

/**
 * Admin -> Backups. Starts a backup of the whole database and lists the ones
 * on the server. Backups run on the server, so leaving the page does not stop
 * one. API: /admin/backups (BackupModule in the backend).
 */

interface Backup {
  name: string;
  startedAt: string;
  trigger: "manual" | "scheduled";
  startedBy: string | null;
  documents: number;
  bytes: number;
  shrunk: boolean;
}

type Schedule = "weekly" | "daily" | "off";

interface Overview {
  backups: Backup[];
  running: { startedAt: string; trigger: "manual" | "scheduled" } | null;
  lastError: { at: string; message: string } | null;
  keep: number;
  schedule: Schedule;
  nextAt: string | null;
}

const POLL_MS = 2000;

const SCHEDULES: { value: Schedule; label: string }[] = [
  { value: "weekly", label: "Every Sunday" },
  { value: "daily", label: "Every day" },
  { value: "off", label: "Off (only by hand)" },
];
const KEEP_OPTIONS = [1, 2, 3, 4, 6, 8, 12, 30];

const selectCls =
  "mt-1 block w-full rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-900 disabled:opacity-60";

const fmt = (d: string) =>
  new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

/** A file request's error also arrives as a file; this reads the message in it. */
async function blobApiError(err: unknown, fallback: string): Promise<string> {
  const body = (err as { response?: { data?: unknown } })?.response?.data;
  if (!(body instanceof Blob)) return apiError(err, fallback);
  try {
    return apiError({ response: { data: JSON.parse(await body.text()) } }, fallback);
  } catch {
    return fallback;
  }
}

function BackupSettings({
  schedule: savedSchedule,
  keep: savedKeep,
  onSaved,
}: {
  schedule: Schedule;
  keep: number;
  onSaved: () => Promise<void>;
}) {
  const [schedule, setSchedule] = useState(savedSchedule);
  const [keep, setKeep] = useState(savedKeep);
  const [saving, setSaving] = useState(false);
  const changed = schedule !== savedSchedule || keep !== savedKeep;

  const save = async () => {
    try {
      setSaving(true);
      await Axios.put("/admin/backups/settings", { schedule, keep });
      await onSaved();
      toast.success("Backup settings saved.");
    } catch (e) {
      toast.error(apiError(e, "Could not save the backup settings."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <h2 className="text-sm font-bold text-slate-900">Settings</h2>
      <div className="mt-3 flex flex-wrap items-end gap-4">
        <label className="w-52 text-xs font-semibold text-slate-600">
          Automatic backup
          <select
            value={schedule}
            onChange={(e) => setSchedule(e.target.value as Schedule)}
            disabled={saving}
            className={selectCls}
          >
            {SCHEDULES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="w-52 text-xs font-semibold text-slate-600">
          Backups to keep
          <select
            value={keep}
            onChange={(e) => setKeep(Number(e.target.value))}
            disabled={saving}
            className={selectCls}
          >
            {[...new Set([...KEEP_OPTIONS, savedKeep])]
              .sort((a, b) => a - b)
              .map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? "Only the newest" : `Newest ${n}`}
                </option>
              ))}
          </select>
        </label>
        <button
          type="button"
          onClick={save}
          disabled={!changed || saving}
          className="rounded-lg border border-violet-600 px-4 py-2 text-xs font-bold text-violet-700 transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          {saving ? "Saving..." : "Save settings"}
        </button>
      </div>
      {keep === 1 && (
        <p className="mt-3 flex items-start gap-2 text-xs text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          With only one backup, a mistake made before the next backup is copied into it and can&apos;t be undone.
        </p>
      )}
    </div>
  );
}

/** Asks for the admin's password again, then saves the backup as one ZIP. */
function DownloadDialog({ backup, onClose }: { backup: Backup; onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !downloading) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [downloading, onClose]);

  const download = async (e: FormEvent) => {
    e.preventDefault();
    try {
      setDownloading(true);
      setError(null);
      const { data } = await Axios.post<Blob>(
        `/admin/backups/${backup.name}/download`,
        { password },
        { responseType: "blob", timeout: 0 },
      );
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${backup.name}.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      toast.success("Backup downloaded.");
      onClose();
    } catch (err) {
      setError(await blobApiError(err, "Could not download the backup."));
      setPassword("");
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-6"
      onClick={() => !downloading && onClose()}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="download-backup-title"
        onSubmit={download}
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-[440px] flex-col gap-4 rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h3 id="download-backup-title" className="text-base font-bold text-slate-900">
          Download the backup of {fmt(backup.startedAt)}
        </h3>
        <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          This file holds every client&apos;s data and is not encrypted. Keep it somewhere safe and delete it when you
          no longer need it. The download is recorded in the security log.
        </p>
        <label className="text-xs font-semibold text-slate-600">
          Your password
          <input
            type="password"
            autoComplete="current-password"
            autoFocus
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            readOnly={downloading}
            className="mt-1 block w-full rounded-lg border border-slate-200 p-2.5 text-sm text-slate-900"
          />
        </label>
        {error && (
          <p role="alert" className="text-xs font-semibold text-rose-700">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={downloading}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!password || downloading}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {downloading ? "Downloading..." : "Download"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function AdminBackupsView() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [downloading, setDownloading] = useState<Backup | null>(null);
  const closeDownload = useCallback(() => setDownloading(null), []);
  // Set when this admin starts a backup, to say how that one ended.
  const awaiting = useRef(false);

  const load = useCallback(async () => {
    try {
      const { data: next } = await Axios.get<Overview>("/admin/backups");
      setData(next);
      setError(null);
      if (awaiting.current && !next.running) {
        awaiting.current = false;
        if (next.lastError) toast.error("The backup failed. Your older backups are safe.");
        else toast.success("Backup complete.");
      }
    } catch (e) {
      setError(apiError(e, "Could not load the backups."));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads from the API
    void load();
  }, [load]);

  const running = Boolean(data?.running);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => void load(), POLL_MS);
    return () => clearInterval(t);
  }, [running, load]);

  const start = async () => {
    try {
      setStarting(true);
      await Axios.post("/admin/backups");
      awaiting.current = true;
    } catch (e) {
      toast.error(apiError(e, "Could not start the backup."));
    } finally {
      await load();
      setStarting(false);
    }
  };

  const busy = starting || running;
  const latest = data?.backups[0];

  return (
    <div className="p-8 space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Database backups</h2>
          <p className="mt-1 text-xs text-slate-500">
            {latest ? `Last backup: ${fmt(latest.startedAt)}.` : data ? "No backups yet." : "Loading..."}{" "}
            {data &&
              (data.schedule === "off"
                ? "Automatic backups are off."
                : `Runs automatically every ${data.schedule === "weekly" ? "Sunday" : "day"}${
                    data.nextAt ? `; next: ${fmt(data.nextAt)}` : ""
                  }.`)}
          </p>
          {data && (
            <p className="mt-1 text-xs text-slate-500">
              {data.keep === 1
                ? "Only the newest backup is kept."
                : `The newest ${data.keep} are kept; older ones are removed once a new one is checked.`}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={start}
          disabled={busy || !data}
          className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <DatabaseBackup className="h-4 w-4" />}
          {busy ? "Backing up..." : "Back up now"}
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          {error}
        </p>
      )}
      {data?.lastError && !running && (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            The last backup failed ({fmt(data.lastError.at)}): {data.lastError.message}. No older backup was removed.
          </span>
        </p>
      )}

      {data && (
        <BackupSettings
          key={`${data.schedule}-${data.keep}`}
          schedule={data.schedule}
          keep={data.keep}
          onSaved={load}
        />
      )}

      {data && data.backups.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Made</th>
                <th className="px-4 py-3">Started by</th>
                <th className="px-4 py-3 text-right">Records</th>
                <th className="px-4 py-3 text-right">Size</th>
                <th className="px-4 py-3">Check</th>
                <th className="px-4 py-3">
                  <span className="sr-only">Download</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {data.backups.map((b) => (
                <tr key={b.name}>
                  <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">{fmt(b.startedAt)}</td>
                  <td className="px-4 py-3">{b.trigger === "scheduled" ? "Automatic" : b.startedBy || "Admin"}</td>
                  <td className="px-4 py-3 text-right">{b.documents.toLocaleString("en-GB")}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">{formatBytes(b.bytes)}</td>
                  <td className="px-4 py-3">
                    {b.shrunk ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        Far fewer records than the one before
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        Read back
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setDownloading(b)}
                      aria-label={`Download the backup of ${fmt(b.startedAt)}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-violet-700 transition hover:bg-violet-50 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {downloading && <DownloadDialog backup={downloading} onClose={closeDownload} />}

      <p className="text-xs text-slate-500">
        Backups are stored on the server and cover the database only. Uploaded files and agreements are not included.
        Restoring is done on the server by a developer.
      </p>
    </div>
  );
}
