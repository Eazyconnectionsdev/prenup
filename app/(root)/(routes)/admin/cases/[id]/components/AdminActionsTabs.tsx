"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import Axios from "@/lib/ApiConfig";
import { toast } from "react-toastify";
import { getErrorMessage } from "@/lib/api/http-error";
import { UserCheck, ShieldAlert, ArrowLeft } from "lucide-react";
import CaseDocuments from "@/components/caseShared/CaseDocuments";
import IlaCaseManagementPanel from "@/components/caseManager/IlaCaseManagementPanel";
import type { Props } from "@/types/case-detail/tabs/cm-actions-tabs";

const NOTE_CATEGORIES = [
  {
    label: "Operational Note",
    value: "OPERATIONAL",
  },
  {
    label: "Clarification Note",
    value: "CLARIFICATION",
  },
  {
    label: "Escalation Note",
    value: "ESCALATION",
  },
  {
    label: "Risk Note",
    value: "RISK",
  },
  {
    label: "Complaint Note",
    value: "COMPLAINT",
  },
];

export default function AdminActionsTab({
  caseData,
  onCaseUpdated,
}: Props) {
  const caseId = caseData?._id;

  // Independent Legal Advice: shown once the case manager has approved the
  // case, until it is completed (the same stages as the case manager page).
  const ILA_STAGES = [
    "CM_APPROVED",
    "PRE_LAWYER_PENDING",
    "PRE_LAWYER_COMPLETED",
    "LAWYERS_ASSIGNED",
    "LAWYER_REVIEW",
    "LAWYER_REVIEW_COMPLETED",
    "LAWYER_ILA_PENDING",
    "LAWYER_SIGNOFF_COMPLETE",
    "LAWYER_CLIENT_CONFIRMATION",
  ];
  const showIla = ILA_STAGES.includes(caseData?.workflowStatus);
  const personName = (u: any, fallback: string) =>
    u && typeof u === "object" ? `${u.firstName || ""} ${u.lastName || ""}`.trim() || fallback : fallback;

  // Return to draft: while the case manager is reviewing it, and after
  // approval until the lawyers start. Once approved, only an admin can.
  const RETURNABLE_STAGES = ["COUPLE_SUBMITTED", "CM_APPROVED", "PRE_LAWYER_PENDING", "PRE_LAWYER_COMPLETED"];
  const canReturnToDraft = RETURNABLE_STAGES.includes(caseData?.workflowStatus);
  const returningAfterApproval = canReturnToDraft && caseData?.workflowStatus !== "COUPLE_SUBMITTED";
  const [draftNoteP1, setDraftNoteP1] = useState("");
  const [draftNoteP2, setDraftNoteP2] = useState("");
  const [returning, setReturning] = useState(false);
  const p1Label = `${personName(caseData?.owner, "Partner 1")} (Partner 1)`;
  const p2Label = `${personName(caseData?.invitedUser, "Partner 2")} (Partner 2)`;

  const handleReturnToDraft = async () => {
    if (draftNoteP1.trim().length < 5 && draftNoteP2.trim().length < 5) {
      toast.error("Write a note (at least 5 characters) for at least one partner.");
      return;
    }
    if (
      !window.confirm(
        returningAfterApproval
          ? "Return this approved case to draft? It is disapproved and sent back to the couple; their pre-lawyer answers and any solicitor chosen are kept."
          : "Return this case to draft? It is sent back to the couple with your notes.",
      )
    ) {
      return;
    }
    try {
      setReturning(true);
      await Axios.post(`/case-manager/${caseId}/return-draft`, {
        p1Note: draftNoteP1.trim(),
        p2Note: draftNoteP2.trim(),
      });
      toast.success("Case returned to draft.");
      setDraftNoteP1("");
      setDraftNoteP2("");
      onCaseUpdated?.();
    } catch (err) {
      toast.error(getErrorMessage(err, "Couldn't return the case to draft."));
    } finally {
      setReturning(false);
    }
  };



  // Notes
  const [notes, setNotes] = useState<any[]>([]);
  const [noteCategory, setNoteCategory] =
    useState("");
  const [noteText, setNoteText] =
    useState("");

  // Case Managers
  const [caseManagers, setCaseManagers] = useState<any[]>([]);

  // Action 1: Assign this case
  const initialCmId = caseData?.assignedCaseManager?._id || caseData?.assignedCaseManager || "";
  const [selectedAssignCmId, setSelectedAssignCmId] = useState<string>(
    typeof initialCmId === "string" ? initialCmId : ""
  );
  const [assigningCase, setAssigningCase] = useState(false);

  useEffect(() => {
    if (!caseId) return;

    loadNotes();
    loadCaseManagers();
  }, [caseId]);

  useEffect(() => {
    const assigned = caseData?.assignedCaseManager?._id || caseData?.assignedCaseManager;
    if (assigned && typeof assigned === "string") {
      setSelectedAssignCmId(assigned);
    }
  }, [caseData?.assignedCaseManager]);

  const loadCaseManagers = async () => {
    try {
      const res = await Axios.get("/admin/case-managers");
      const list = res.data?.docs || res.data || [];
      setCaseManagers(list);

      const assigned = caseData?.assignedCaseManager?._id || caseData?.assignedCaseManager;
      if (assigned && typeof assigned === "string") {
        setSelectedAssignCmId(assigned);
      }
    } catch (err) {
      console.error("Failed to load case managers", err);
    }
  };

  const handleAssignCmToCase = async () => {
    if (!selectedAssignCmId) {
      toast.error("Please select a Case Manager to assign");
      return;
    }
    try {
      setAssigningCase(true);
      await Axios.post(`/cases/${caseId}/assign-case-manager`, {
        managerId: selectedAssignCmId,
      });

      if (selectedAssignCmId === "unassign") {
        toast.success("Case has been unassigned.");
      } else {
        const assignedCm = caseManagers.find((m) => m._id === selectedAssignCmId);
        const cmName = assignedCm ? `${assignedCm.firstName} ${assignedCm.lastName}`.trim() : "Case Manager";
        toast.success(`Case assigned to ${cmName} successfully.`);
      }

      onCaseUpdated?.();
    } catch (err: any) {
      console.error("Failed to assign case manager", err);
      toast.error(getErrorMessage(err, "Failed to assign case manager"));
    } finally {
      setAssigningCase(false);
    }
  };



  const loadNotes = async () => {
    try {
      const res = await Axios.get(
        `/case-manager/${caseId}/notes`,
      );

      setNotes(res.data || []);
    } catch (error) {
      console.error(error);
    }
  };



  const handleAddNote =
    async () => {
      try {
        if (
          !noteCategory ||
          !noteText.trim()
        ) {
          alert(
            "Category and note are required",
          );
          return;
        }

        await Axios.post(
          `/case-manager/${caseId}/notes`,
          {
            category: noteCategory,
            note: noteText,
          },
        );

        setNoteCategory("");
        setNoteText("");

        loadNotes();
      } catch (error) {
        console.error(error);
      }
    };

  const handleDeleteNote =
    async (noteId: string) => {
      try {
        await Axios.delete(
          `/case-manager/${caseId}/notes/${noteId}`,
        );

        loadNotes();
      } catch (error) {
        console.error(error);
      }
    };

  const currentCm = caseData?.assignedCaseManager;
  const currentCmName =
    typeof currentCm === "object" && currentCm
      ? `${currentCm.firstName || ""} ${currentCm.lastName || ""}`.trim() || currentCm.email
      : typeof currentCm === "string"
      ? currentCm
      : null;
  const currentCmEmail = typeof currentCm === "object" && currentCm ? currentCm.email : "";
  const currentCmJurisdiction =
    typeof currentCm === "object" && currentCm
      ? currentCm.primaryJurisdiction || currentCm.jurisdiction || "England & Wales"
      : "";


  return (
    <div className="space-y-6">
      {/* ── 1. Case Assignment (Assign to Any Case Manager) ── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-bold flex items-center justify-between">
            <span className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-600" />
              1. Case Assignment
            </span>
            <span className="text-[11px] font-normal text-slate-500">
              Assign or re-assign this case to any Case Manager (full admin override)
            </span>
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Current Assignment Status Pill */}
          <div className="p-3.5 rounded-xl border bg-slate-50 border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3">
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                  currentCm ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                }`}
              >
                {currentCm ? (
                  <UserCheck className="w-4 h-4 text-emerald-600" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                )}
              </div>
              <div>
                <p className="font-bold text-slate-900">
                  {currentCm
                    ? `Currently Assigned: ${currentCmName}`
                    : "Status: Unassigned"}
                </p>
                <p className="text-slate-500 text-[11px]">
                  {currentCm
                    ? `${currentCmEmail} · Jurisdiction: ${currentCmJurisdiction}`
                    : "No Case Manager has been assigned to this matter yet."}
                </p>
              </div>
            </div>

            {currentCm && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 self-start sm:self-auto">
                Active Assignment
              </span>
            )}
          </div>

          {/* Selector & Action */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 pt-1">
            <div className="flex-1 space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">
                Select Case Manager to Assign
              </Label>
              <Select
                value={selectedAssignCmId}
                onValueChange={setSelectedAssignCmId}
              >
                <SelectTrigger className="w-full bg-white text-xs">
                  <SelectValue placeholder="Choose a Case Manager..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassign" className="text-xs text-amber-700 font-semibold">
                    -- Unassign (Remove Case Manager) --
                  </SelectItem>
                  {caseManagers.map((cm) => (
                    <SelectItem key={cm._id} value={cm._id} className="text-xs">
                      {cm.firstName} {cm.lastName} ({cm.email}) — {cm.primaryJurisdiction || cm.jurisdiction || "England & Wales"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              type="button"
              onClick={handleAssignCmToCase}
              disabled={assigningCase || !selectedAssignCmId}
              className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs h-9 px-5 shrink-0"
            >
              {assigningCase
                ? "Updating..."
                : selectedAssignCmId === "unassign"
                ? "Unassign Case"
                : currentCm
                ? "Re-assign Case Manager"
                : "Assign Case Manager"}
            </Button>
          </div>
        </CardContent>
      </Card>



      {/* ── Independent Legal Advice – Case Management ── */}
      {showIla && (
        <IlaCaseManagementPanel
          caseData={caseData}
          p1Name={personName(caseData?.owner, "Partner 1")}
          p2Name={personName(caseData?.invitedUser, "Partner 2")}
          onChanged={() => onCaseUpdated?.()}
        />
      )}

      {/* ── Return to Draft (once approved, admin only) ── */}
      {canReturnToDraft && (
        <Card className="border-rose-200">
          <CardHeader>
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <ArrowLeft className="w-4 h-4 text-rose-600" />
              Return to Draft
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-slate-600">
              Write a note for each partner explaining what they need to change. The case is unlocked and
              returned to the couple; each partner sees and is emailed only their own note. Leave a note empty
              if that partner has nothing to change.
            </p>
            {returningAfterApproval && (
              <p className="rounded-lg border border-rose-200 bg-rose-50/60 px-3 py-2 text-xs text-rose-900">
                This case is already approved, so only an admin can return it. Returning it disapproves the case;
                the partners&apos; pre-lawyer answers and any solicitor already chosen are kept. The case manager
                approves it again once the couple have made the changes.
              </p>
            )}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="admin-draft-note-p1" className="text-xs font-bold text-slate-900 block mb-1">
                  Note for {p1Label}
                </Label>
                <Textarea
                  id="admin-draft-note-p1"
                  value={draftNoteP1}
                  onChange={(e) => setDraftNoteP1(e.target.value)}
                  maxLength={4000}
                  placeholder="What this partner needs to change..."
                  className="bg-white text-xs min-h-[110px] resize-y"
                />
              </div>
              <div>
                <Label htmlFor="admin-draft-note-p2" className="text-xs font-bold text-slate-900 block mb-1">
                  Note for {p2Label}
                </Label>
                <Textarea
                  id="admin-draft-note-p2"
                  value={draftNoteP2}
                  onChange={(e) => setDraftNoteP2(e.target.value)}
                  maxLength={4000}
                  placeholder="What this partner needs to change..."
                  className="bg-white text-xs min-h-[110px] resize-y"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button
                variant="destructive"
                onClick={handleReturnToDraft}
                disabled={returning}
                className="font-bold text-xs"
              >
                {returning ? "Returning..." : "Return To Draft"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {caseId && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-bold">2. Case Documents</CardTitle>
          </CardHeader>
          <CardContent>
            <CaseDocuments basePath={`/case-manager/${caseId}`} canUpload />
          </CardContent>
        </Card>
      )}

      {/* Add Note */}

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-bold">
            3. Add Admin Note
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          <Select
            value={noteCategory}
            onValueChange={
              setNoteCategory
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Select category" />
            </SelectTrigger>

            <SelectContent>
              {NOTE_CATEGORIES.map(
                (cat) => (
                  <SelectItem
                    key={cat.value}
                    value={
                      cat.value
                    }
                  >
                    {cat.label}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>

          <Textarea
            value={noteText}
            onChange={(e) =>
              setNoteText(
                e.target.value,
              )
            }
            placeholder="Enter note..."
          />

          <Button
            onClick={
              handleAddNote
            }
          >
            Save Note
          </Button>
        </CardContent>
      </Card>

      {/* Notes History */}

      <Card>
        <CardHeader>
          <CardTitle>
            Notes History
          </CardTitle>
        </CardHeader>

        <CardContent>
          <div className="space-y-3">
            {notes.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No notes available.
              </p>
            )}

            {notes.map((note) => (
              <div
                key={note.id}
                className="border rounded-lg p-4 flex items-start justify-between gap-4"
              >
                <div>
                  <div className="font-medium">
                    {
                      note.category
                    }
                  </div>

                  <div className="text-sm text-muted-foreground mt-1">
                    {note.note}
                  </div>

                  {note.createdAt && (
                    <div className="text-xs text-muted-foreground mt-2">
                      {new Date(
                        note.createdAt,
                      ).toLocaleString()}
                    </div>
                  )}
                </div>

                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() =>
                    handleDeleteNote(
                      note.id,
                    )
                  }
                >
                  Delete
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

