"use client";

/**
 * Admin -> Internal Errors. Frontend and backend errors captured
 * automatically, grouped so the same error is one row with a count. API:
 * /admin/internal-errors (ErrorLogModule in the backend).
 *
 * Captured from the frontend: page crashes, uncaught script errors, unhandled
 * promises, the API being unreachable, and Next.js server errors. From the
 * backend: requests that failed with a 5xx, errors services logged (emails
 * that did not send, payment events that failed, scheduled jobs), and
 * process-level crashes.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import { Bug, CheckCircle2, Copy, EyeOff, Loader2, RotateCcw, X } from "lucide-react";
import Axios from "@/lib/ApiConfig";
import {
  Badge,
  Column,
  DataTable,
  ErrorBox,
  FilterBar,
  FilterField,
  Filters,
  StatTile,
  apiError,
  fmtDate,
  fmtDateTime,
} from "@/components/admin/reports/ReportKit";

// ── Types ──

type Source = "FRONTEND" | "BACKEND";
type Status = "OPEN" | "RESOLVED" | "IGNORED";

type Occurrence = {
  at: string;
  message?: string | null;
  userId?: string | null;
  userName?: string | null;
  email?: string | null;
  role?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  path?: string | null;
  statusCode?: number | null;
  digest?: string | null;
};

type ErrorRow = {
  _id: string;
  id: string;
  source: Source;
  kind: string;
  name?: string | null;
  message: string;
  module?: string | null;
  method?: string | null;
  route?: string | null;
  statusCode?: number | null;
  count: number;
  firstSeenAt: string;
  lastSeenAt: string;
  status: Status;
  statusChangedAt?: string | null;
  statusChangedBy?: string | null;
  reopenedAt?: string | null;
  lastOccurrence?: Occurrence | null;
};

type ErrorDetail = ErrorRow & {
  stack?: string | null;
  componentStack?: string | null;
  occurrences: Occurrence[];
};

type Summary = {
  open: number;
  resolved: number;
  ignored: number;
  all: number;
  openFrontend: number;
  openBackend: number;
  newLast24h: number;
  seenLast24h: number;
};

// ── Vocabulary ──

const KINDS: { value: string; label: string; source: Source; help: string }[] = [
  { value: "RENDER", label: "Page crash", source: "FRONTEND", help: "A page failed to render and the user was shown the error screen." },
  { value: "RUNTIME", label: "Script error", source: "FRONTEND", help: "An uncaught JavaScript error in the browser." },
  { value: "PROMISE", label: "Unhandled promise", source: "FRONTEND", help: "Browser code failed in the background with nothing to handle the failure." },
  { value: "NETWORK", label: "API unreachable", source: "FRONTEND", help: "The browser could not reach the API, or the request timed out." },
  { value: "SERVER_RENDER", label: "Web server", source: "FRONTEND", help: "The Next.js web server failed while preparing a page." },
  { value: "REQUEST", label: "API 5xx", source: "BACKEND", help: "An API request failed with a server error (HTTP 5xx)." },
  { value: "LOGGED", label: "Service error", source: "BACKEND", help: "A backend service logged a failure and carried on, e.g. an email that did not send or a scheduled job that failed." },
  { value: "PROCESS", label: "Process crash", source: "BACKEND", help: "An uncaught exception or unhandled promise in the API process." },
];
const KIND = Object.fromEntries(KINDS.map((k) => [k.value, k]));

const STATUS_TABS: { value: Status | "ALL"; label: string; countKey: keyof Summary }[] = [
  { value: "OPEN", label: "Open", countKey: "open" },
  { value: "RESOLVED", label: "Resolved", countKey: "resolved" },
  { value: "IGNORED", label: "Ignored", countKey: "ignored" },
  { value: "ALL", label: "All", countKey: "all" },
];

const ROLE_LABEL: Record<string, string> = {
  superadmin: "Admin",
  admin: "Admin",
  case_manager: "Case Manager",
  lawyer: "Lawyer",
  end_user: "Client",
};

const DEFAULT_FILTERS: Filters = { source: "all", kind: "all", range: "all", search: "", page: "1" };

// ── Formatting ──

function ago(v?: string | null): string {
  if (!v) return "—";
  const s = Math.round((Date.now() - new Date(v).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} d ago`;
  return fmtDate(v);
}

function browserOf(ua?: string | null): string {
  if (!ua) return "—";
  const v = (r: RegExp) => r.exec(ua)?.[1];
  const browser = v(/Edg\/(\d+)/)
    ? `Edge ${v(/Edg\/(\d+)/)}`
    : v(/OPR\/(\d+)/)
      ? `Opera ${v(/OPR\/(\d+)/)}`
      : v(/Firefox\/(\d+)/)
        ? `Firefox ${v(/Firefox\/(\d+)/)}`
        : v(/Chrome\/(\d+)/)
          ? `Chrome ${v(/Chrome\/(\d+)/)}`
          : v(/Version\/(\d+)[\d.]* .*Safari/)
            ? `Safari ${v(/Version\/(\d+)[\d.]* .*Safari/)}`
            : /node|undici|axios/i.test(ua)
              ? "Server"
              : "Other";
  const os = /Windows/.test(ua)
    ? "Windows"
    : /Android/.test(ua)
      ? "Android"
      : /iPhone|iPad|iPod/.test(ua)
        ? "iOS"
        : /Mac OS X/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  return os ? `${browser} · ${os}` : browser;
}

function portalOf(path?: string | null): string | null {
  if (!path || path.startsWith("/api/")) return null;
  if (/^\/admin(\/|$)/.test(path)) return "Admin portal";
  if (/^\/cm(\/|$)/.test(path)) return "Case Manager portal";
  if (/^\/lawyer(\/|$)/.test(path)) return "Lawyer portal";
  return "Client portal";
}

function whoLabel(o?: Occurrence | null): { primary: string; secondary?: string } {
  if (!o) return { primary: "—" };
  if (o.userName || o.email) {
    return {
      primary: o.userName || o.email || "—",
      secondary: [o.userName ? o.email : null, o.role ? ROLE_LABEL[o.role] ?? o.role : null].filter(Boolean).join(" · ") || undefined,
    };
  }
  // No request behind it (a scheduled job, the process) vs a signed-out visitor.
  return o.path ? { primary: "Not signed in" } : { primary: "System" };
}

const StatusBadge: React.FC<{ status: Status; reopened?: boolean }> = ({ status, reopened }) => (
  <span className="inline-flex flex-wrap gap-1">
    {status === "OPEN" ? (
      <Badge tone="red">Open</Badge>
    ) : status === "RESOLVED" ? (
      <Badge tone="green">Resolved</Badge>
    ) : (
      <Badge tone="slate">Ignored</Badge>
    )}
    {status === "OPEN" && reopened && <Badge tone="amber">Reopened</Badge>}
  </span>
);

const SourceBadge: React.FC<{ source: Source }> = ({ source }) =>
  source === "FRONTEND" ? <Badge tone="blue">Frontend</Badge> : <Badge tone="violet">Backend</Badge>;

// ── Data ──

function toParams(status: Status | "ALL", f: Filters) {
  const p: Record<string, string> = { page: f.page || "1", pageSize: "25" };
  if (status !== "ALL") p.status = status;
  if (f.source && f.source !== "all") p.source = f.source;
  if (f.kind && f.kind !== "all") p.kind = f.kind;
  if (f.range && f.range !== "all") {
    p.range = f.range;
    if (f.range === "custom") {
      if (f.from) p.from = f.from;
      if (f.to) p.to = f.to;
    }
  }
  if (f.search?.trim()) p.search = f.search.trim();
  return p;
}

// ── View ──

export function AdminInternalErrorsView() {
  const [status, setStatus] = useState<Status | "ALL">("OPEN");
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [data, setData] = useState<{ rows: ErrorRow[]; total: number; page: number; pageSize: number } | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [updating, setUpdating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const seq = useRef(0);

  const load = useCallback(async () => {
    if (filters.range === "custom" && (!filters.from || !filters.to)) return;
    const id = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const [list, sum] = await Promise.all([
        Axios.get("/admin/internal-errors", { params: toParams(status, filters) }),
        Axios.get<Summary>("/admin/internal-errors/summary"),
      ]);
      if (id !== seq.current) return;
      const rows: ErrorRow[] = (list.data?.rows ?? []).map((r: ErrorRow) => ({ ...r, id: r._id }));
      setData({ ...list.data, rows });
      setSummary(sum.data);
    } catch (e) {
      if (id === seq.current) setError(apiError(e, "Could not load internal errors"));
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [status, filters]);

  useEffect(() => {
    void load();
  }, [load]);

  // A selection belongs to the rows on screen, so anything that changes
  // them clears it.
  const applyFilters = (f: Filters | ((prev: Filters) => Filters)) => {
    setSelected(new Set());
    setFilters(f);
  };

  const rows = data?.rows ?? [];

  const changeStatus = useCallback(
    async (ids: string[], next: Status) => {
      if (!ids.length) return;
      setUpdating(true);
      try {
        const res = await Axios.patch<{ updated: number }>("/admin/internal-errors", { ids, status: next });
        const n = res.data?.updated ?? ids.length;
        const verb = next === "RESOLVED" ? "resolved" : next === "IGNORED" ? "ignored" : "reopened";
        toast.success(`${n} error${n === 1 ? "" : "s"} ${verb}.`);
        setSelected(new Set());
        await load();
        return true;
      } catch (e) {
        toast.error(apiError(e, "Could not update the selected errors."));
        return false;
      } finally {
        setUpdating(false);
      }
    },
    [load],
  );

  const kindOptions = useMemo(
    () => [
      { value: "all", label: "All types" },
      ...KINDS.filter((k) => filters.source === "all" || !filters.source || k.source === filters.source).map((k) => ({
        value: k.value,
        label: `${k.label} (${k.source === "FRONTEND" ? "frontend" : "backend"})`,
      })),
    ],
    [filters.source],
  );

  const fields: FilterField[] = [
    {
      key: "source",
      label: "Source",
      type: "select",
      options: [
        { value: "all", label: "Frontend and backend" },
        { value: "FRONTEND", label: "Frontend" },
        { value: "BACKEND", label: "Backend" },
      ],
    },
    { key: "kind", label: "Type", type: "select", options: kindOptions },
    { key: "range", label: "Last seen", type: "range" },
    { key: "search", label: "Search", type: "text", placeholder: "Message, page, user…" },
  ];

  const onFilters = (f: Filters) => {
    // A type that does not belong to the chosen source is cleared.
    if (f.source !== filters.source && f.kind !== "all" && KIND[f.kind]?.source !== f.source && f.source !== "all") {
      f = { ...f, kind: "all" };
    }
    applyFilters(f);
  };

  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r._id));
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const columns: Column<ErrorRow>[] = [
    {
      key: "select",
      label: "",
      header: (
        <input
          type="checkbox"
          aria-label="Select all on this page"
          checked={allOnPage}
          onChange={() => setSelected(allOnPage ? new Set() : new Set(rows.map((r) => r._id)))}
        />
      ),
      className: "w-8",
      render: (r) => <input type="checkbox" aria-label="Select error" checked={selected.has(r._id)} onChange={() => toggle(r._id)} />,
    },
    {
      key: "error",
      label: "Error",
      className: "min-w-[340px] max-w-[560px]",
      render: (r) => (
        <button type="button" onClick={() => setOpenId(r._id)} className="text-left w-full group cursor-pointer">
          <div className="font-semibold text-slate-900 group-hover:text-violet-700 line-clamp-2 break-words">
            {r.name && <span className="font-mono text-[11px] text-rose-700 mr-1.5">{r.name}</span>}
            {r.message}
          </div>
          {r.module && <div className="mt-0.5 font-mono text-[10px] text-slate-400 truncate">{r.module}</div>}
        </button>
      ),
    },
    {
      key: "type",
      label: "Source / Type",
      render: (r) => (
        <div className="flex flex-col items-start gap-1">
          <SourceBadge source={r.source} />
          <span className="text-[11px] text-slate-600 whitespace-nowrap">
            {KIND[r.kind]?.label ?? r.kind}
            {r.statusCode ? ` · ${r.statusCode}` : ""}
          </span>
        </div>
      ),
    },
    {
      key: "count",
      label: "Occurrences",
      align: "right",
      render: (r) => <span className="font-bold text-slate-900">{r.count.toLocaleString("en-GB")}</span>,
    },
    {
      key: "lastSeenAt",
      label: "Last seen",
      render: (r) => (
        <div className="whitespace-nowrap" title={fmtDateTime(r.lastSeenAt)}>
          <div className="font-semibold text-slate-800">{ago(r.lastSeenAt)}</div>
          <div className="text-[10px] text-slate-400">First {fmtDate(r.firstSeenAt)}</div>
        </div>
      ),
    },
    {
      key: "user",
      label: "Last affected",
      render: (r) => {
        const w = whoLabel(r.lastOccurrence);
        return (
          <div className="max-w-[200px]">
            <div className="truncate text-slate-800">{w.primary}</div>
            {w.secondary && <div className="truncate text-[10px] text-slate-400">{w.secondary}</div>}
          </div>
        );
      },
    },
    {
      key: "status",
      label: "Status",
      render: (r) => <StatusBadge status={r.status} reopened={!!r.reopenedAt} />,
    },
  ];

  const ids = [...selected];
  const bulkActions = ids.length ? (
    <div className="flex items-center gap-2">
      <span className="text-[11px] text-slate-500">{ids.length} selected</span>
      <button
        type="button"
        disabled={updating}
        onClick={() => changeStatus(ids, "RESOLVED")}
        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
      >
        <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
      </button>
      <button
        type="button"
        disabled={updating}
        onClick={() => changeStatus(ids, "IGNORED")}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
      >
        <EyeOff className="w-3.5 h-3.5" /> Ignore
      </button>
      {status !== "OPEN" && (
        <button
          type="button"
          disabled={updating}
          onClick={() => changeStatus(ids, "OPEN")}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reopen
        </button>
      )}
    </div>
  ) : null;

  return (
    <div className="p-8 flex flex-col gap-5 max-w-[1340px]">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-rose-50 flex items-center justify-center shrink-0">
          <Bug className="w-5 h-5 text-rose-600" />
        </div>
        <div>
          <p className="text-sm font-bold text-slate-800">Errors captured automatically across the portals and the API</p>
          <p className="text-xs text-slate-500 mt-0.5">
            The same error is grouped into one row with a count. Resolve an error once it is fixed: if it happens again it
            reopens by itself. Ignore errors that need no action. Errors not seen for 90 days are removed.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label="Open errors" value={summary?.open ?? "…"} tone={summary && summary.open > 0 ? "bad" : "default"} />
        <StatTile label="Open · frontend" value={summary?.openFrontend ?? "…"} hint="Portals and web server" />
        <StatTile label="Open · backend" value={summary?.openBackend ?? "…"} hint="API, services and jobs" />
        <StatTile
          label="Last 24 hours"
          value={summary?.seenLast24h ?? "…"}
          hint={summary ? `${summary.newLast24h} new` : undefined}
        />
      </div>

      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {STATUS_TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={status === t.value}
            onClick={() => {
              setStatus(t.value);
              applyFilters((f) => ({ ...f, page: "1" }));
            }}
            className={`px-4 py-2.5 text-xs font-bold border-b-2 -mb-px cursor-pointer ${
              status === t.value ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {t.label}
            <span className="ml-1.5 rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600">
              {summary ? summary[t.countKey] : "…"}
            </span>
          </button>
        ))}
      </div>

      <FilterBar
        fields={fields}
        filters={filters}
        onChange={onFilters}
        onReset={() => applyFilters(DEFAULT_FILTERS)}
        onRefresh={load}
        loading={loading}
      />

      {error && <ErrorBox message={error} onRetry={load} />}

      <DataTable
        title={`${STATUS_TABS.find((t) => t.value === status)?.label} errors`}
        columns={columns}
        rows={rows}
        loading={loading}
        empty={status === "OPEN" ? "No open errors. Nothing needs attention." : "No errors for these filters."}
        total={data?.total}
        page={data?.page}
        pageSize={data?.pageSize}
        onPage={(p) => applyFilters((f) => ({ ...f, page: String(p) }))}
        actions={bulkActions}
      />

      {openId && (
        <ErrorDrawer
          key={openId}
          id={openId}
          busy={updating}
          onClose={() => setOpenId(null)}
          onStatus={(next) => changeStatus([openId], next)}
        />
      )}
    </div>
  );
}

// ── Detail drawer ──

function ErrorDrawer({
  id,
  busy,
  onClose,
  onStatus,
}: {
  id: string;
  busy: boolean;
  onClose: () => void;
  onStatus: (s: Status) => Promise<boolean | undefined>;
}) {
  const [detail, setDetail] = useState<ErrorDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await Axios.get<ErrorDetail>(`/admin/internal-errors/${id}`);
      setDetail(res.data);
    } catch (e) {
      setError(apiError(e, "Could not load this error"));
    }
  }, [id]);

  // Keyed by id in the parent, so a different error starts from a fresh drawer.
  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const setStatus = async (s: Status) => {
    if (await onStatus(s)) await load();
  };

  const copy = (text: string) =>
    navigator.clipboard
      .writeText(text)
      .then(() => toast.success("Copied to clipboard"))
      .catch(() => toast.error("Could not copy"));

  const kind = detail ? KIND[detail.kind] : null;

  return (
    <div className="fixed inset-0 z-[60] flex justify-end bg-slate-900/40" onClick={onClose}>
      <aside
        role="dialog"
        aria-label="Error details"
        className="h-full w-full max-w-[760px] bg-white shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            {detail && (
              <div className="flex flex-wrap items-center gap-1.5 mb-2">
                <SourceBadge source={detail.source} />
                <Badge tone="slate">{kind?.label ?? detail.kind}</Badge>
                <StatusBadge status={detail.status} reopened={!!detail.reopenedAt} />
              </div>
            )}
            <h2 className="text-sm font-bold text-slate-900 break-words">
              {detail ? (
                <>
                  {detail.name && <span className="font-mono text-rose-700 mr-1.5">{detail.name}</span>}
                  {detail.message}
                </>
              ) : (
                "Error details"
              )}
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-700 cursor-pointer shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5">
          {error && <ErrorBox message={error} onRetry={load} />}
          {!detail && !error && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading…
            </div>
          )}

          {detail && (
            <>
              <div className="flex flex-wrap gap-2">
                {detail.status !== "RESOLVED" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setStatus("RESOLVED")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Mark resolved
                  </button>
                )}
                {detail.status !== "IGNORED" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setStatus("IGNORED")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5" /> Ignore
                  </button>
                )}
                {detail.status !== "OPEN" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setStatus("OPEN")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reopen
                  </button>
                )}
              </div>

              {kind && <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">{kind.help}</p>}

              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-xs">
                <Fact label="Where" value={<span className="font-mono break-all">{detail.module || "—"}</span>} wide />
                <Fact label="Occurrences" value={detail.count.toLocaleString("en-GB")} />
                {detail.statusCode ? <Fact label="HTTP status" value={detail.statusCode} /> : <Fact label="Source" value={detail.source === "FRONTEND" ? "Frontend" : "Backend"} />}
                <Fact label="First seen" value={fmtDateTime(detail.firstSeenAt)} />
                <Fact label="Last seen" value={`${fmtDateTime(detail.lastSeenAt)} (${ago(detail.lastSeenAt)})`} />
                {detail.statusChangedAt && (
                  <Fact
                    label={detail.status === "OPEN" ? "Reopened by" : detail.status === "RESOLVED" ? "Resolved by" : "Ignored by"}
                    value={`${detail.statusChangedBy || "Admin"}, ${fmtDateTime(detail.statusChangedAt)}`}
                  />
                )}
                {detail.reopenedAt && <Fact label="Happened again after resolving" value={fmtDateTime(detail.reopenedAt)} />}
              </dl>

              <CodeBlock title="Stack trace" text={detail.stack} empty="No stack trace was captured for this error." onCopy={copy} />
              {detail.componentStack && <CodeBlock title="Component stack" text={detail.componentStack} onCopy={copy} />}

              <section>
                <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Recent occurrences{" "}
                  <span className="normal-case tracking-normal font-normal text-slate-400">
                    (latest {detail.occurrences.length} of {detail.count.toLocaleString("en-GB")})
                  </span>
                </h3>
                <div className="border border-slate-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 uppercase text-[9px] tracking-wider text-slate-500 font-semibold">
                        <th className="py-2 px-3">When</th>
                        <th className="py-2 px-3">User</th>
                        <th className="py-2 px-3">{detail.source === "FRONTEND" ? "Page" : "Request"}</th>
                        <th className="py-2 px-3">Browser / IP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {detail.occurrences.map((o, i) => {
                        const w = whoLabel(o);
                        const portal = portalOf(o.path);
                        return (
                          <tr key={i} className="align-top">
                            <td className="py-2 px-3 whitespace-nowrap text-slate-700">{fmtDateTime(o.at)}</td>
                            <td className="py-2 px-3">
                              <div className="text-slate-800">{w.primary}</div>
                              {w.secondary && <div className="text-[10px] text-slate-400">{w.secondary}</div>}
                            </td>
                            <td className="py-2 px-3">
                              <div className="font-mono break-all text-slate-700">{o.path || "—"}</div>
                              {portal && <div className="text-[10px] text-slate-400">{portal}</div>}
                              {o.message && o.message !== detail.message && (
                                <div className="text-[10px] text-slate-500 mt-0.5 break-words">{o.message}</div>
                              )}
                              {o.digest && <div className="text-[10px] text-slate-400 font-mono">ref {o.digest}</div>}
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              <div className="text-slate-700" title={o.userAgent || undefined}>
                                {browserOf(o.userAgent)}
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono">{o.ipAddress || "—"}</div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

function Fact({ label, value, wide }: { label: string; value: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-2" : ""}>
      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-slate-800">{value}</dd>
    </div>
  );
}

function CodeBlock({
  title,
  text,
  empty,
  onCopy,
}: {
  title: string;
  text?: string | null;
  empty?: string;
  onCopy: (t: string) => void;
}) {
  return (
    <section>
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{title}</h3>
        {text && (
          <button
            type="button"
            onClick={() => onCopy(text)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <Copy className="w-3 h-3" /> Copy
          </button>
        )}
      </div>
      {text ? (
        <pre className="max-h-[320px] overflow-auto rounded-lg bg-slate-900 text-slate-100 text-[11px] leading-relaxed p-3 whitespace-pre-wrap break-words">
          {text}
        </pre>
      ) : (
        <p className="text-xs text-slate-400 italic">{empty}</p>
      )}
    </section>
  );
}
