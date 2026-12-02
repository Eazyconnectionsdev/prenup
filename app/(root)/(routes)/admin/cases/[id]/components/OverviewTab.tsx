"use client";

import type { Props } from "@/types/case-detail/tabs/overview-tab";
import WorkflowProgress from "@/components/caseShared/WorkflowProgress";

function formatAgreementType(type?: string | null): string {
  if (!type) return "Prenuptial Agreement";
  const map: Record<string, string> = {
    "prenup-marriage": "Prenup — Marriage",
    "prenup-civil": "Prenup — Civil Partnership",
    "postnup-marriage": "Postnup — Marriage",
    "postnup-civil": "Postnup — Civil Partnership",
    cohabitation: "Cohabitation Agreement",
    "cohabitation-living": "Cohabitation — Already Living Together",
    "cohabitation-planning": "Cohabitation — Not Living Together",
    "help-choose": "Custom Prenuptial Agreement",
  };
  return map[type] || type.replace(/-/g, " ");
}

export default function OverviewTab({ caseData }: Props) {
  const p1First = caseData?.owner?.firstName || "";
  const p1Middle = caseData?.owner?.middleName ? ` ${caseData.owner.middleName} ` : " ";
  const p1Last = caseData?.owner?.lastName || "";
  const p1 = `${p1First}${p1Middle}${p1Last}`.replace(/\s+/g, " ").trim() || "Unknown";

  const p2First = caseData?.invitedUser?.firstName || "";
  const p2Middle = caseData?.invitedUser?.middleName ? ` ${caseData.invitedUser.middleName} ` : " ";
  const p2Last = caseData?.invitedUser?.lastName || "";
  const p2FullName = `${p2First}${p2Middle}${p2Last}`.replace(/\s+/g, " ").trim();
  const p2 = p2FullName || (caseData?.invitedEmail ? caseData.invitedEmail : "Not Invited");

  const cmName = caseData?.assignedCaseManager
    ? `${caseData.assignedCaseManager.firstName || ""} ${caseData.assignedCaseManager.lastName || ""}`.trim()
    : "";
  const cmId = caseData?.assignedCaseManager?._id
    ? ` (${caseData.assignedCaseManager._id.toString().slice(-6)})`
    : "";
  const assignedCmDisplay = cmName ? `${cmName}${cmId}` : "Unassigned";

  const isPaid =
    Boolean(caseData?.paymentCompleted) ||
    String(caseData?.paymentStatus).toUpperCase() === "COMPLETED";
  const paymentStatusText = isPaid ? "PAID" : "NOT PAID";

  const priorityRaw = String(caseData?.priority || "LOW").toUpperCase();
  const priorityColor =
    priorityRaw === "HIGH" || priorityRaw === "CRITICAL"
      ? "text-red-600 bg-red-50 border-red-200"
      : priorityRaw === "MEDIUM"
      ? "text-amber-600 bg-amber-50 border-amber-200"
      : "text-emerald-600 bg-emerald-50 border-emerald-200";

  const planSelected = formatAgreementType(caseData?.agreementType);

  return (
    <div className="flex flex-col gap-6">

      {/* Top Bar — Primary & Secondary Applicant */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 rounded-xl bg-white border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-6">
          {/* Primary Applicant */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-sky-100 flex items-center justify-center shrink-0">
              <span className="text-sky-700 text-[11px] font-bold">P1</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider leading-none">
                Primary Applicant
              </span>
              <span className="text-sm font-bold text-slate-900 leading-snug mt-0.5">
                {p1}
              </span>
            </div>
          </div>

          {/* Divider */}
          <div className="hidden sm:block w-px h-8 bg-slate-200" />

          {/* Secondary Applicant */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center shrink-0">
              <span className="text-purple-700 text-[11px] font-bold">P2</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider leading-none">
                Secondary Applicant
              </span>
              <span className="text-sm font-bold text-slate-900 leading-snug mt-0.5">
                {p2}
              </span>
            </div>
          </div>
        </div>

        {/* Payment badge */}
        <span
          className={`px-3 py-1 rounded-full text-xs font-bold border ${
            isPaid
              ? "bg-emerald-100 text-emerald-800 border-emerald-200"
              : "bg-amber-100 text-amber-800 border-amber-200"
          }`}
        >
          {paymentStatusText}
        </span>
      </div>

      

      {/* Party Information */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Primary Applicant */}
        <div className="p-5 rounded-xl bg-white border border-slate-300 flex flex-col gap-2.5 text-xs shadow-xs">
          <div className="font-bold uppercase text-[11px] text-slate-700 border-b pb-2 flex items-center justify-between">
            <span>Primary Applicant</span>
            <span className="text-[10px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded">
              PARTY 1
            </span>
          </div>

          <div>
            <strong className="text-slate-500">Name:</strong>{" "}
            <span className="font-semibold text-slate-900">{p1}</span>
          </div>

          <div>
            <strong className="text-slate-500">Email:</strong>{" "}
            <span className="text-slate-800">{caseData.owner?.email || "-"}</span>
          </div>

          <div>
            <strong className="text-slate-500">Phone:</strong>{" "}
            <span className="text-slate-800">{caseData.owner?.phone || "-"}</span>
          </div>

          <div>
            <strong className="text-slate-500">Email Verified:</strong>{" "}
            <span className="font-semibold text-slate-800">
              {caseData.owner?.emailVerified ? "Yes" : "No"}
            </span>
          </div>
        </div>

        {/* Secondary Applicant */}
        <div className="p-5 rounded-xl bg-white border border-slate-300 flex flex-col gap-2.5 text-xs shadow-xs">
          <div className="font-bold uppercase text-[11px] text-slate-700 border-b pb-2 flex items-center justify-between">
            <span>Secondary Applicant</span>
            <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
              PARTY 2
            </span>
          </div>

          <div>
            <strong className="text-slate-500">Name:</strong>{" "}
            <span className="font-semibold text-slate-900">{p2}</span>
          </div>

          <div>
            <strong className="text-slate-500">Email:</strong>{" "}
            <span className="text-slate-800">
              {caseData.invitedUser?.email || caseData.invitedEmail || "-"}
            </span>
          </div>

          <div>
            <strong className="text-slate-500">Phone:</strong>{" "}
            <span className="text-slate-800">{caseData.invitedUser?.phone || "-"}</span>
          </div>

          <div>
            <strong className="text-slate-500">Partner Invited:</strong>{" "}
            <span className="font-semibold text-slate-800">
              {caseData.partnerInvited ? "Yes" : "No"}
            </span>
          </div>
        </div>
      </div>

      {/* ── Workflow Progress: the same table and rules as the case manager's ── */}
      <WorkflowProgress caseData={caseData} />
    </div>
  );
}
