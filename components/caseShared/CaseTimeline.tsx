"use client";

import React, { useEffect, useMemo, useState } from "react";
import Axios from "@/lib/ApiConfig";
import { caseLawyers, isCasePaid } from "@/lib/caseStages";
import { CheckCircle2, Clock, Circle } from "lucide-react";

/**
 * The case timeline shown to case managers and admins: the 12 workflow stages
 * with their status, then every recorded activity, newest first.
 *
 * Stages run in order. From the couple's mutual approval (stage 4) on, a stage
 * only shows Completed when the stage before it is complete, so a later status
 * on its own can never show, say, Legal Review done while Lawyer Assignment
 * is still pending.
 */

type StageStatus = "done" | "progress" | "pending";

interface Milestone {
  no: number;
  name: string;
  criteria: string;
  isComplete: (c: any) => boolean;
  isInProgress: (c: any) => boolean;
}

const AFTER_CM = [
  "CM_APPROVED",
  "PRE_LAWYER_PENDING",
  "PRE_LAWYER_COMPLETED",
  "LAWYERS_ASSIGNED",
  "LAWYER_REVIEW",
  "LAWYER_REVIEW_COMPLETED",
  "LAWYER_ILA_PENDING",
  "LAWYER_SIGNOFF_COMPLETE",
  "LAWYER_CLIENT_CONFIRMATION",
  "COMPLETED",
  "ARCHIVED",
];
const from = (status: string) => AFTER_CM.slice(AFTER_CM.indexOf(status));
const FINISHED = ["COMPLETED", "ARCHIVED"];

const bothLawyers = (c: any) => Boolean(caseLawyers(c).p1) && Boolean(caseLawyers(c).p2);

const MILESTONES: Milestone[] = [
  {
    no: 1,
    name: "Payment",
    criteria: "Required payment completed.",
    isComplete: (c) => isCasePaid(c),
    isInProgress: (c) => String(c?.paymentStatus).toUpperCase() === "INITIATED",
  },
  {
    no: 2,
    name: "Partner Invitation",
    criteria: "Partner accepts the invitation and registers.",
    isComplete: (c) => Boolean(c?.invitedUser?._id || c?.invitedUser),
    isInProgress: (c) => Boolean(c?.partnerInvited || c?.invitedEmail),
  },
  {
    no: 3,
    name: "Questionnaires & Disclosures",
    criteria: "Required individual and joint information completed.",
    isComplete: (c) =>
      Boolean(c?.status?.myInformation?.submitted) &&
      Boolean(c?.status?.partnerInformation?.submitted),
    isInProgress: (c) =>
      Boolean(c?.myInformation && Object.keys(c.myInformation).length > 0) ||
      Boolean(c?.status?.partnerInformation?.submitted),
  },
  {
    no: 4,
    name: "Partner Review & Mutual Approval",
    criteria: "Both applicants approve the same final version; snapshot locked.",
    isComplete: (c) =>
      (Boolean(c?.approval?.user1Approved) && Boolean(c?.approval?.user2Approved)) ||
      c?.approval?.mutualApprovalAndSnapshot === "COMPLETED",
    isInProgress: (c) =>
      Boolean(c?.approval?.user1Approved) || Boolean(c?.approval?.user2Approved),
  },
  {
    no: 5,
    name: "Case Manager Assignment",
    criteria: "Case assigned to a Case Manager.",
    isComplete: (c) => Boolean(c?.assignedCaseManager?._id || c?.assignedCaseManager),
    isInProgress: (c) => c?.workflowStatus === "COUPLE_SUBMITTED",
  },
  {
    no: 6,
    name: "Case Manager Review & Approval",
    criteria: "Case Manager approves the case.",
    isComplete: (c) => Boolean(c?.cmApproved) || AFTER_CM.includes(c?.workflowStatus),
    isInProgress: (c) => c?.workflowStatus === "COUPLE_SUBMITTED",
  },
  {
    no: 7,
    name: "Pre-Lawyer Questionnaire",
    criteria: "Both applicants complete the pre-lawyer questionnaire.",
    isComplete: (c) =>
      Boolean(c?.preQuestionnaireUser1?.submitted) && Boolean(c?.preQuestionnaireUser2?.submitted),
    isInProgress: (c) =>
      Boolean(c?.preQuestionnaireUser1?.submitted) || Boolean(c?.preQuestionnaireUser2?.submitted),
  },
  {
    no: 8,
    name: "Lawyer Assignment",
    criteria: "Each applicant has a lawyer.",
    // Each partner chooses their own solicitor (older cases: a CM assigned them).
    isComplete: bothLawyers,
    isInProgress: (c) => Boolean(caseLawyers(c).p1) || Boolean(caseLawyers(c).p2),
  },
  {
    no: 9,
    name: "Legal Review",
    criteria: "Both lawyers complete their review.",
    isComplete: (c) =>
      (Boolean(c?.p1LawyerApproved) && Boolean(c?.p2LawyerApproved)) ||
      Boolean(c?.lawyerReviewCompleted) ||
      from("LAWYER_REVIEW_COMPLETED").includes(c?.workflowStatus),
    isInProgress: (c) => Boolean(c?.p1LawyerApproved) || Boolean(c?.p2LawyerApproved) || bothLawyers(c),
  },
  {
    no: 10,
    name: "Independent Legal Advice (ILA)",
    criteria: "Both applicants complete independent legal advice and sign-off.",
    isComplete: (c) =>
      (Boolean(c?.p1ILACompleted) && Boolean(c?.p2ILACompleted)) ||
      from("LAWYER_SIGNOFF_COMPLETE").includes(c?.workflowStatus),
    isInProgress: (c) =>
      c?.workflowStatus === "LAWYER_ILA_PENDING" ||
      Boolean(c?.p1ILACompleted) ||
      Boolean(c?.p2ILACompleted),
  },
  {
    no: 11,
    name: "Completion & Execution",
    criteria: "Final confirmations and execution completed.",
    isComplete: (c) => FINISHED.includes(c?.workflowStatus),
    isInProgress: (c) =>
      ["LAWYER_SIGNOFF_COMPLETE", "LAWYER_CLIENT_CONFIRMATION"].includes(c?.workflowStatus) ||
      Boolean(c?.finalP1Confirmed) ||
      Boolean(c?.finalP2Confirmed),
  },
  {
    no: 12,
    name: "Archived",
    criteria: "Archived automatically 30 days after completion.",
    isComplete: (c) => c?.workflowStatus === "ARCHIVED",
    isInProgress: (c) => c?.workflowStatus === "COMPLETED",
  },
];

/**
 * The stages each stage waits for. Stages 1-5 can happen in any order (a
 * partner may join before payment; a case manager may be assigned early).
 */
const NEEDS: Record<number, number[]> = {
  6: [4, 5],
  7: [6],
  8: [6],
  9: [8],
  10: [9],
  11: [10],
  12: [11],
};

/** Each stage's status, never ahead of the stages it waits for. */
export function milestoneStatuses(c: any): StageStatus[] {
  const byNo: Record<number, StageStatus> = {};
  for (const m of MILESTONES) {
    let s: StageStatus = m.isComplete(c) ? "done" : m.isInProgress(c) ? "progress" : "pending";
    const before = (NEEDS[m.no] ?? []).map((n) => byNo[n]);
    if (before.includes("pending")) s = "pending";
    else if (before.includes("progress") && s === "done") s = "progress";
    byNo[m.no] = s;
  }
  return MILESTONES.map((m) => byNo[m.no]);
}

interface Activity {
  key: string;
  title: string;
  notes?: string;
  at: string;
}

const nameOf = (u: any) =>
  u && typeof u === "object"
    ? [u.firstName, u.lastName].filter(Boolean).join(" ").trim() || u.email || ""
    : "";

// Names for the recorded timeline events.
const RECORDED_LABELS: Record<string, string> = {
  CM_APPROVED: "Case Manager Approved",
  RETURN_TO_DRAFT: "Returned to Draft by Case Manager",
  LAWYERS_ASSIGNED: "Lawyers Assigned",
  LAWYER_REASSIGNED: "Lawyer Changed",
  LAWYER_SELECTION_RESET: "Solicitor Selection Reset",
  PRE_LAWYER_QUESTIONNAIRE_REOPENED: "Pre-Lawyer Questionnaire Reopened",
  LAWYER_REVIEW_COMPLETED: "Lawyer Review Completed",
  COUPLE_APPROVAL_REQUESTED: "Couple Asked to Confirm",
  CASE_ARCHIVED: "Case Archived",
};

/** Workflow activity recorded on the case itself (the couple's steps). */
function activityFromCase(c: any, recordedActions: Set<string>): Activity[] {
  const out: Activity[] = [];
  const add = (key: string, title: string, at: any, notes?: string) => {
    if (at && !Number.isNaN(new Date(at).getTime())) out.push({ key, title, at: String(at), notes });
  };
  const p1 = nameOf(c?.owner) || "Partner 1";
  const p2 = nameOf(c?.invitedUser) || "Partner 2";
  add("created", "Case Created", c?.createdAt);
  add("paid", "Payment Completed", c?.paidAt || c?.payment?.paidAt);
  add("p1-forms", `Questionnaire Submitted — ${p1} (Partner 1)`, c?.status?.myInformation?.submittedAt);
  add("p2-forms", `Questionnaire Submitted — ${p2} (Partner 2)`, c?.status?.partnerInformation?.submittedAt);
  (c?.approval?.reviewTimeline ?? []).forEach((e: any, i: number) => {
    // The case manager's own steps are recorded on the timeline already.
    if (String(e?.action ?? "").startsWith("Case Manager")) return;
    add(`review-${i}`, e?.action || "Partner Review", e?.timestamp, e?.notes || undefined);
  });
  if (!recordedActions.has("CM_APPROVED")) add("cm-approved", "Case Manager Approved", c?.cmApprovedAt);
  add("p1-pre", `Pre-Lawyer Questionnaire — ${p1} (Partner 1)`, c?.preQuestionnaireUser1?.submittedAt);
  add("p2-pre", `Pre-Lawyer Questionnaire — ${p2} (Partner 2)`, c?.preQuestionnaireUser2?.submittedAt);
  add("p1-review", `Lawyer Review Completed — Partner 1's lawyer`, c?.p1LawyerApprovedAt);
  add("p2-review", `Lawyer Review Completed — Partner 2's lawyer`, c?.p2LawyerApprovedAt);
  add("p1-ila", `ILA Completed — ${p1} (Partner 1)`, c?.p1ILACompletedAt);
  add("p2-ila", `ILA Completed — ${p2} (Partner 2)`, c?.p2ILACompletedAt);
  add("completed", "Case Completed", c?.completedAt);
  add("archived", "Case Archived", c?.archivedAt);
  return out;
}

export default function CaseTimeline({
  caseData,
  timelineUrl,
}: {
  caseData: any;
  /** Where the recorded timeline entries come from. */
  timelineUrl: string;
}) {
  const [recorded, setRecorded] = useState<any[]>([]);

  useEffect(() => {
    if (!caseData?._id) return;
    let cancelled = false;
    Axios.get(timelineUrl)
      .then(({ data }) => {
        const records = Array.isArray(data)
          ? data
          : Array.isArray(data?.items)
          ? data.items
          : Array.isArray(data?.data)
          ? data.data
          : [];
        if (!cancelled) setRecorded(records);
      })
      .catch((err) => console.error("Failed to load timeline records", err));
    return () => {
      cancelled = true;
    };
  }, [caseData?._id, timelineUrl]);

  const statuses = milestoneStatuses(caseData);

  const activity = useMemo(() => {
    const fromRecords: Activity[] = recorded.map((item, i) => ({
      key: item._id || `rec-${i}`,
      title: RECORDED_LABELS[String(item.action)] ?? String(item.action || "Timeline Event")
        .replace(/_/g, " ")
        .toLowerCase()
        .replace(/\b\w/g, (ch) => ch.toUpperCase()),
      notes: item.notes || undefined,
      at: item.createdAt || item.timestamp,
    }));
    const recordedActions = new Set(recorded.map((item) => String(item.action)));
    return [...activityFromCase(caseData, recordedActions), ...fromRecords]
      .filter((a) => a.at)
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [caseData, recorded]);

  return (
    <div className="space-y-8">
      <div className="bg-white border border-slate-300 rounded-xl overflow-hidden shadow-xs">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200">
          <h3 className="font-bold text-sm text-slate-900 tracking-tight">12-Stage Workflow Progress</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Step-by-step progression and completion criteria for the case.
          </p>
        </div>

        <div className="divide-y divide-slate-100">
          {MILESTONES.map((m, i) => {
            const s = statuses[i];
            return (
              <div
                key={m.no}
                className={`p-4 flex items-center justify-between gap-4 transition-colors ${
                  s === "done" ? "bg-white" : s === "progress" ? "bg-amber-50/50" : "bg-slate-50/40"
                }`}
              >
                <div className="flex items-center gap-4">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold text-slate-600 bg-slate-100 border border-slate-300">
                    {m.no}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">{m.name}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">{m.criteria}</p>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-2">
                  {s === "done" ? (
                    <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Completed
                    </span>
                  ) : s === "progress" ? (
                    <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      In Progress
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200">
                      <Circle className="w-3 h-3 text-slate-400" />
                      Pending
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white border border-slate-300 rounded-xl p-5 shadow-xs">
        <h4 className="font-bold text-xs uppercase text-slate-700 tracking-wider mb-4">
          Timeline Activity
        </h4>
        {activity.length === 0 ? (
          <p className="text-xs text-slate-500">No activity recorded yet.</p>
        ) : (
          <div className="space-y-3">
            {activity.map((item) => (
              <div
                key={item.key}
                className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs flex flex-col gap-1"
              >
                <div className="font-semibold text-slate-900">{item.title}</div>
                {item.notes && <div className="text-slate-600 whitespace-pre-line">{item.notes}</div>}
                <div className="text-[11px] text-slate-400 mt-1">{new Date(item.at).toLocaleString()}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
