"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { AlertTriangle, Loader2, RefreshCw, Search, Trash2, X } from "lucide-react";
import Axios from "@/lib/ApiConfig";
import { getErrorMessage } from "@/lib/getErrorMessage";

/**
 * Admin -> Data Management. Permanently deletes cases, clients, case managers
 * and lawyers, for clearing test data before going live. Every deletion is
 * previewed first and confirmed by typing DELETE. Admin accounts cannot be
 * deleted here. API: /admin/data/* (AdminDataController).
 */

type Kind = "cases" | "clients" | "case-managers" | "lawyers";
const TABS: { kind: Kind; label: string; countKey: string }[] = [
  { kind: "cases", label: "Cases", countKey: "cases" },
  { kind: "clients", label: "Clients", countKey: "clients" },
  { kind: "case-managers", label: "Case Managers", countKey: "caseManagers" },
  { kind: "lawyers", label: "Lawyers", countKey: "lawyers" },
];

const fmt = (d?: string | null) => (d ? new Date(d).toLocaleDateString("en-GB") : "—");
const LINKED_LABEL: Record<string, string> = {
  agreement_versions: "agreement versions",
  agreement_locks: "agreement locks",
  audit_logs: "audit log entries",
  case_assignment_history: "assignment history entries",
  case_audit_logs: "case audit entries",
  case_changesets: "change sets",
  case_documents: "case documents",
  case_manager_notes: "case manager notes",
  case_status_history: "status history entries",
  case_timeline: "timeline entries",
  case_versions: "case versions",
  casebackups: "form backups",
  partnerinvites: "partner invitations",
  payment_transactions: "payment records",
  security_events: "security events",
};

function columnsFor(kind: Kind): { key: string; label: string; render?: (r: any) => React.ReactNode }[] {
  if (kind === "cases")
    return [
      { key: "caseNumber", label: "Case ID", render: (r) => <span className="font-mono font-bold">{r.caseNumber || "—"}</span> },
      { key: "owner", label: "Partner 1", render: (r) => <div><div className="font-semibold">{r.owner || "—"}</div><div className="text-[10px] text-slate-400">{r.ownerEmail}</div></div> },
      { key: "partner", label: "Partner 2", render: (r) => r.partner || "—" },
      { key: "workflowStatus", label: "Status", render: (r) => String(r.workflowStatus || "").replace(/_/g, " ") },
      { key: "paid", label: "Paid", render: (r) => (r.paid ? "Yes" : "No") },
      { key: "createdAt", label: "Created", render: (r) => fmt(r.createdAt) },
    ];
  if (kind === "lawyers")
    return [
      { key: "name", label: "Name", render: (r) => <span className="font-semibold">{r.name || "—"}</span> },
      { key: "email", label: "Email" },
      { key: "firm", label: "Firm", render: (r) => r.firm || "—" },
      { key: "status", label: "Availability" },
      { key: "cases", label: "Cases" },
      { key: "createdAt", label: "Created", render: (r) => fmt(r.createdAt) },
    ];
  return [
    { key: "name", label: "Name", render: (r) => <span className="font-semibold">{r.name || "—"}</span> },
    { key: "email", label: "Email" },
    { key: "cases", label: kind === "clients" ? "Cases" : "Assigned cases" },
    { key: "active", label: "Active", render: (r) => (r.active ? "Yes" : "No") },
    { key: "lastLoginAt", label: "Last sign-in", render: (r) => fmt(r.lastLoginAt) },
    { key: "createdAt", label: "Created", render: (r) => fmt(r.createdAt) },
  ];
}

export function AdminDataManagementView() {
  const [kind, setKind] = useState<Kind>("cases");
  const [summary, setSummary] = useState<Record<string, number> | null>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const [preview, setPreview] = useState<any | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [resetNumbers, setResetNumbers] = useState(false);
  // Cases tab: also delete the client accounts on the selected cases.
  const [deleteAccounts, setDeleteAccounts] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, list] = await Promise.all([
        Axios.get("/admin/data/summary"),
        Axios.get(`/admin/data/${kind}`, { params: search.trim() ? { search: search.trim() } : {} }),
      ]);
      setSummary(s.data);
      setRows(Array.isArray(list.data) ? list.data : []);
    } catch (err) {
      toast.error(getErrorMessage(err, "Couldn't load the records."));
    } finally {
      setLoading(false);
    }
  }, [kind, search]);

  useEffect(() => {
    const t = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, search]);

  useEffect(() => {
    setSelected(new Set());
  }, [kind]);

  const columns = useMemo(() => columnsFor(kind), [kind]);
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r._id));
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r._id)));

  const fetchPreview = async (withAccounts: boolean) => {
    const { data } = await Axios.post(`/admin/data/${kind}/preview`, {
      ids: [...selected],
      ...(kind === "cases" && withAccounts ? { deleteAccounts: true } : {}),
    });
    return data;
  };

  const openPreview = async () => {
    setPreviewing(true);
    try {
      setPreview(await fetchPreview(false));
      setDeleteAccounts(false);
      setConfirmText("");
      setResetNumbers(false);
    } catch (err) {
      toast.error(getErrorMessage(err, "Couldn't prepare the deletion."));
    } finally {
      setPreviewing(false);
    }
  };

  // Ticking the box re-runs the preview, so the counts show the accounts too.
  const toggleDeleteAccounts = async (checked: boolean) => {
    setDeleteAccounts(checked);
    setPreviewing(true);
    try {
      setPreview(await fetchPreview(checked));
    } catch (err) {
      setDeleteAccounts(!checked);
      toast.error(getErrorMessage(err, "Couldn't update the preview."));
    } finally {
      setPreviewing(false);
    }
  };

  const runDelete = async () => {
    setDeleting(true);
    try {
      const { data } = await Axios.post(`/admin/data/${kind}/delete`, {
        ids: [...selected],
        confirm: confirmText,
        ...(resetNumbers ? { resetCaseNumbers: true } : {}),
        ...(kind === "cases" && deleteAccounts ? { deleteAccounts: true } : {}),
      });
      const accounts = kind === "cases" ? Number(data.removed?.accounts ?? 0) : 0;
      toast.success(
        `Deleted ${data.selected} ${TABS.find((t) => t.kind === kind)?.label.toLowerCase()}` +
          `${accounts ? ` and ${accounts} client account${accounts === 1 ? "" : "s"}` : ""}.` +
          `${data.caseNumbersReset ? " Case numbering reset." : ""}`,
      );
      setPreview(null);
      setSelected(new Set());
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err, "The deletion did not go through."));
    } finally {
      setDeleting(false);
    }
  };

  const label = TABS.find((t) => t.kind === kind)!.label;
  const wd = preview?.willDelete;
  const wc = preview?.willChange;
  const casesLeftAfter = summary ? summary.cases - (wd?.cases ?? 0) : null;

  return (
    <div className="p-8 flex flex-col gap-6 max-w-[1280px]">
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 flex gap-3 text-sm text-rose-900">
        <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold">Permanent deletion, for clearing test data</p>
          <p className="text-xs mt-1 text-rose-800">
            Records deleted here cannot be recovered. Deleting a case also removes its agreement versions, documents,
            notes, timeline, invitations, payment records and history; tick the option when confirming to delete the
            clients&apos; accounts as well. Deleting a client also deletes the cases they started. Admin accounts cannot
            be deleted here.
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-300 rounded-xl shadow-xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 pt-3">
          <div className="flex gap-1">
            {TABS.map((t) => (
              <button
                key={t.kind}
                type="button"
                onClick={() => setKind(t.kind)}
                className={`px-4 py-2.5 text-xs font-bold border-b-2 -mb-px cursor-pointer ${
                  kind === t.kind ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {t.label}
                <span className="ml-1.5 rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600">
                  {summary ? summary[t.countKey] ?? 0 : "…"}
                </span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 pb-2">
            <div className="relative">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${label.toLowerCase()}`}
                className="w-56 border border-slate-200 rounded-lg pl-8 pr-2 py-2 text-xs"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            </div>
            <button
              type="button"
              onClick={load}
              title="Refresh"
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!selected.size || previewing}
              onClick={openPreview}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-40 cursor-pointer"
            >
              {previewing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
              Delete selected ({selected.size})
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-600 uppercase tracking-wider text-[10px] font-bold border-b border-slate-300">
                  <th className="p-3 pl-4 w-10">
                    <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all" />
                  </th>
                  {columns.map((c) => (
                    <th key={c.key} className="p-3">{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.length ? (
                  rows.map((r) => (
                    <tr key={r._id} className={`hover:bg-slate-50 ${selected.has(r._id) ? "bg-rose-50/40" : ""}`}>
                      <td className="p-3 pl-4">
                        <input type="checkbox" checked={selected.has(r._id)} onChange={() => toggle(r._id)} aria-label="Select" />
                      </td>
                      {columns.map((c) => (
                        <td key={c.key} className="p-3 text-slate-700">{c.render ? c.render(r) : String(r[c.key] ?? "—")}</td>
                      ))}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={columns.length + 1} className="p-8 text-center text-slate-400 italic">
                      No {label.toLowerCase()} found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {preview && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-6" onClick={() => !deleting && setPreview(null)}>
          <div className="w-full max-w-[560px] rounded-2xl bg-white p-6 shadow-2xl flex flex-col gap-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-rose-600" /> Delete {preview.selected} {label.toLowerCase()} permanently?
              </h3>
              <button type="button" onClick={() => setPreview(null)} disabled={deleting} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 space-y-1">
              <p className="font-bold text-slate-900">This will delete:</p>
              {wd.cases > 0 && <p>• {wd.cases} case{wd.cases === 1 ? "" : "s"}</p>}
              {wd.clients > 0 && <p>• {wd.clients} client account{wd.clients === 1 ? "" : "s"}</p>}
              {wd.caseManagers > 0 && <p>• {wd.caseManagers} case manager account{wd.caseManagers === 1 ? "" : "s"}</p>}
              {wd.lawyers > 0 && <p>• {wd.lawyers} lawyer profile{wd.lawyers === 1 ? "" : "s"}{wd.lawyerLogins ? ` and ${wd.lawyerLogins} lawyer login${wd.lawyerLogins === 1 ? "" : "s"}` : ""}</p>}
              {Object.entries(wd.linkedRecords || {}).map(([k, n]) => (
                <p key={k} className="text-slate-500">• {String(n)} {LINKED_LABEL[k] ?? k}</p>
              ))}
              {(wc.casesUnlinkedFromPartner > 0 || wc.casesUnassignedFromCaseManager > 0 || wc.casesLosingLawyer > 0) && (
                <p className="font-bold text-slate-900 pt-2">And change:</p>
              )}
              {wc.casesUnlinkedFromPartner > 0 && <p>• {wc.casesUnlinkedFromPartner} case(s) lose their invited partner (Partner 2)</p>}
              {wc.casesUnassignedFromCaseManager > 0 && <p>• {wc.casesUnassignedFromCaseManager} case(s) become unassigned</p>}
              {wc.casesLosingLawyer > 0 && <p>• {wc.casesLosingLawyer} case(s) lose their chosen lawyer</p>}
              {preview.skipped > 0 && <p className="text-amber-700 pt-1">{preview.skipped} selected record(s) no longer exist and will be skipped.</p>}
              {preview.keptAccounts?.length > 0 && (
                <div className="pt-2 text-amber-800">
                  <p className="font-bold">Kept, because they are also on another case:</p>
                  {preview.keptAccounts.map((a: any) => (
                    <p key={a.email || a.name}>
                      • {a.name || a.email}
                      {a.name && a.email ? ` (${a.email})` : ""}: case {a.otherCases.join(", ")}
                    </p>
                  ))}
                </div>
              )}
            </div>

            {kind === "cases" && (
              <label className="flex items-start gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={deleteAccounts}
                  disabled={previewing || deleting}
                  onChange={(e) => toggleDeleteAccounts(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Also delete the client accounts on {preview.selected === 1 ? "this case" : "these cases"} (Partner 1 and Partner 2)
                  <span className="block text-[10px] text-slate-400">
                    Their logins are removed too, so the same email addresses can register again. A client who is also
                    on another case is kept.
                  </span>
                </span>
              </label>
            )}

            {(kind === "cases" || kind === "clients") && (
              <label className={`flex items-start gap-2 text-xs ${casesLeftAfter === 0 ? "text-slate-700" : "text-slate-400"}`}>
                <input
                  type="checkbox"
                  checked={resetNumbers}
                  disabled={casesLeftAfter !== 0}
                  onChange={(e) => setResetNumbers(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Start Case IDs again from 00001
                  <span className="block text-[10px] text-slate-400">Only possible when no cases will be left.</span>
                </span>
              </label>
            )}

            <label className="flex flex-col gap-1 text-xs">
              <span className="font-bold text-slate-700">Type DELETE to confirm</span>
              <input
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 font-mono"
                autoFocus
              />
            </label>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPreview(null)} disabled={deleting} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                onClick={runDelete}
                disabled={confirmText !== "DELETE" || deleting || previewing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-40 cursor-pointer"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Delete permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
