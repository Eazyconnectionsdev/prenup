"use client";

import { isCasePaid } from "@/lib/casePayment";
import { caseLawyers } from "@/lib/caseStages";
import { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "@/store/store";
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
import LawyerMessageBox from "@/components/ila/LawyerMessageBox";
import IlaCaseManagementPanel from "@/components/caseManager/IlaCaseManagementPanel";
import CaseDocuments from "@/components/caseShared/CaseDocuments";
import { ALLOWED_FILE_EXTENSIONS, UPLOAD_TIMEOUT_MS, fileProblem } from "@/components/admin/views/AdminFormKit";
import {
  CheckCircle2,
  UserCheck,
  ShieldAlert,
  ArrowLeft,
  Upload,
  FileText,
  X,
  FileCheck2,
  AlertCircle,
  Mail,
} from "lucide-react";
import type { Props } from "@/types/case-detail/tabs/cm-actions-tabs";

const NOTE_CATEGORIES = [
  { label: "Operational Note", value: "OPERATIONAL" },
  { label: "Clarification Note", value: "CLARIFICATION" },
  { label: "Escalation Note", value: "ESCALATION" },
  { label: "Risk Note", value: "RISK" },
  { label: "Complaint Note", value: "COMPLAINT" },
];

interface FileUploadProps {
  id: string;
  files: File[];
  onChange: (files: File[]) => void;
  multiple?: boolean;
}

function FancyFileUpload({ id, files, onChange, multiple = true }: FileUploadProps) {
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const selected = Array.from(e.target.files).filter((file) => {
      const problem = fileProblem(file);
      if (problem) toast.error(`${file.name}: ${problem}`);
      return !problem;
    });
    if (selected.length === 0) {
      e.target.value = "";
      return;
    }
    if (multiple) {
      onChange([...files, ...selected]);
    } else {
      onChange(selected.slice(0, 1));
    }
    e.target.value = "";
  };

  const removeFile = (index: number) => {
    onChange(files.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-2">
      <input
        type="file"
        id={id}
        multiple={multiple}
        accept={ALLOWED_FILE_EXTENSIONS.join(",")}
        onChange={handleFileChange}
        className="hidden"
      />
      <div className="flex flex-wrap items-center gap-3">
        <label
          htmlFor={id}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer shadow-xs transition-colors hover:border-slate-400 shrink-0"
        >
          <Upload className="w-3.5 h-3.5 text-sky-600" />
          <span>{multiple ? "Choose Files" : "Choose File"}</span>
        </label>
        <span className="text-[11px] text-slate-400">
          {files.length === 0
            ? multiple
              ? "Multiple files supported (PDF, DOCX, PNG, JPG up to 10MB each)"
              : "Supported formats: PDF, DOCX, PNG, JPG up to 10MB"
            : `${files.length} file${files.length > 1 ? "s" : ""} selected`}
        </span>
      </div>

      {files.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {files.map((file, idx) => (
            <div
              key={idx}
              className="inline-flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-md text-xs text-slate-700 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span className="truncate max-w-[200px] font-medium" title={file.name}>
                {file.name}
              </span>
              <span className="text-[10px] text-slate-400">
                ({(file.size / 1024).toFixed(0)} KB)
              </span>
              <button
                type="button"
                onClick={() => removeFile(idx)}
                className="text-slate-400 hover:text-rose-600 ml-1 p-0.5 cursor-pointer"
                title="Remove file"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CMActionsTab({ caseData, onCaseUpdated }: Props) {
  const caseId = caseData?._id;
  const [loading, setLoading] = useState(false);
  const [documentsVersion, setDocumentsVersion] = useState(0);
  // A ref, not state: it stops a second click in the same moment, before
  // `loading` has re-rendered the buttons as disabled.
  const decisionInFlight = useRef(false);
  // Every action changes the case, so the page (header, overview, workflow,
  // this tab's own buttons) is reloaded from the server afterwards.
  const refreshCase = () => onCaseUpdated?.();

  // Redux user role check (Admin check for re-assignment)
  const currentUser = useSelector((state: RootState) => state.auth?.user);
  const isAdmin = currentUser?.role === "admin" || currentUser?.role === "superadmin";

  // A case is "fully ready" for case-manager actions only when:
  //   1. The partner has been invited (partnerInvited === true)
  //   2. The final review has been accepted by both users
  // Until that is true, only sections 1 (Case Details & Priority) and
  // 2 (Case Assignment) are shown; all other actions are restricted.
  const currentUserId = currentUser?._id || currentUser?.id;

  // 1. Partner invited check
  const isPartnerInvited = Boolean(caseData?.partnerInvited);

  // 2. Handed over by the couple: paid, both partners' information complete
  //    and the final review approved by both. Same rule as the backend
  //    (CmActionGuard / isHandedToCaseManager), so the buttons match the API.
  const isFinalReviewAccepted =
    isCasePaid(caseData) &&
    Boolean(caseData?.approval?.user1Approved && caseData?.approval?.user2Approved) &&
    !["NOT_PAID", "DRAFT", "CANCELLED"].includes(caseData?.workflowStatus);

  // The review decision (approve / return to draft) is taken while the case
  // is with the case manager, and only then.
  const isWithCaseManager = caseData?.workflowStatus === "COUPLE_SUBMITTED";

  // Returning (disapproving) the case is also open after approval while the
  // partners are on their pre-lawyer steps, until the lawyers start -- but
  // once approved, only to an admin. Same rules as the backend's
  // RETURNABLE_STAGES and 'return' guard.
  const RETURNABLE_STAGES = [
    "COUPLE_SUBMITTED",
    "CM_APPROVED",
    "PRE_LAWYER_PENDING",
    "PRE_LAWYER_COMPLETED",
  ];
  const returnableStage = RETURNABLE_STAGES.includes(caseData?.workflowStatus);
  const canReturnToDraft = returnableStage && (isWithCaseManager || isAdmin);
  const returningAfterApproval = canReturnToDraft && !isWithCaseManager;
  // Approved, still returnable, but this person is not an admin.
  const returnNeedsAdmin = returnableStage && !isWithCaseManager && !isAdmin;

  // 3. Assignment checks
  const assignedCm = caseData?.assignedCaseManager;
  const assignedCmId =
    assignedCm && typeof assignedCm === "object"
      ? assignedCm._id || assignedCm.id || ""
      : typeof assignedCm === "string"
      ? assignedCm
      : "";

  const isCaseAssigned = Boolean(assignedCmId);
  const isAssignedToMe = Boolean(
    assignedCmId && currentUserId && String(assignedCmId) === String(currentUserId)
  );

  // When a case comes into case manager, only Case Details & Priority (Section 1)
  // and Case Assignment (Section 2) are enabled.
  // Full actions (Case Review & Decision, Case Manager Notes) are only unlocked
  // once the case is assigned to the current case manager (or admin), and
  // partner is invited & final review is accepted.
  // Once a case is assigned, only that case manager (or an admin) can change it.
  const assignedToSomeoneElse = isCaseAssigned && !isAssignedToMe && !isAdmin;

  const canPerformFullActions =
    isPartnerInvited &&
    isFinalReviewAccepted &&
    isCaseAssigned &&
    (isAssignedToMe || isAdmin);

  // 1. Case Details / Priority
  const [priority, setPriority] = useState<string>(caseData?.priority || "LOW");
  // Follow the saved value when the case is reloaded.
  useEffect(() => {
    if (caseData?.priority) setPriority(caseData.priority);
  }, [caseData?.priority]);
  const [savingPriority, setSavingPriority] = useState(false);

  // 2. Case Assignment
  const [caseManagers, setCaseManagers] = useState<any[]>([]);
  const [selectedCm, setSelectedCm] = useState<string>("");
  const [assigningCm, setAssigningCm] = useState(false);
  const alreadyAssigned = Boolean(caseData?.assignedCaseManager);
  const canAssign = !alreadyAssigned || isAdmin;

  // 3. Ask both partners, by email, to confirm their information. Their
  // replies reach the case manager, who uploads them below as confirmation
  // documents.
  const [confirmMessage, setConfirmMessage] = useState("");
  const [requestingConfirmation, setRequestingConfirmation] = useState(false);
  const lastConfirmationRequest = caseData?.coupleApprovalRequestedAt;

  // 3. Return To Draft -- a separate note for each partner
  const [draftNoteP1, setDraftNoteP1] = useState("");
  const [draftNoteP2, setDraftNoteP2] = useState("");
  const [draftFiles, setDraftFiles] = useState<File[]>([]);

  // 3. Approval
  const [p1Files, setP1Files] = useState<File[]>([]);
  const [p2Files, setP2Files] = useState<File[]>([]);
  const [p1Notes, setP1Notes] = useState("");
  const [p2Notes, setP2Notes] = useState("");
  const isApproved = Boolean(caseData?.cmApproved);


  // 5. Change a partner's lawyer (after approval, while the lawyers work)
  const LAWYER_CHANGE_STAGES = [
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
  const canChangeLawyer = LAWYER_CHANGE_STAGES.includes(caseData?.workflowStatus);
  const [lawyerOptions, setLawyerOptions] = useState<any[]>([]);
  const [changeSide, setChangeSide] = useState<"P1" | "P2">("P1");
  const [changeLawyerId, setChangeLawyerId] = useState("");
  const [changeReason, setChangeReason] = useState("");
  const [changingLawyer, setChangingLawyer] = useState(false);
  const lawyerName = (l: any) =>
    l && typeof l === "object"
      ? [l.firstName, l.lastName].filter(Boolean).join(" ").trim() || l.name || "Lawyer"
      : "";
  const currentLawyers = caseLawyers(caseData);

  // 6. Message a partner's lawyer (once they have one, until the case closes)
  const [messageSide, setMessageSide] = useState<"P1" | "P2">("P1");
  const messageLawyer = messageSide === "P1" ? currentLawyers.p1 : currentLawyers.p2;
  const canMessageLawyer =
    Boolean(currentLawyers.p1 || currentLawyers.p2) &&
    !["ARCHIVED", "CANCELLED"].includes(caseData?.workflowStatus);

  // 4. Notes
  const [notes, setNotes] = useState<any[]>([]);
  const [noteCategory, setNoteCategory] = useState("");
  const [noteText, setNoteText] = useState("");

  const p1Name = caseData?.owner
    ? `${caseData.owner.firstName || ""} ${caseData.owner.lastName || ""}`.trim() || "Primary Applicant"
    : "Primary Applicant";

  const p2Name = caseData?.invitedUser
    ? `${caseData.invitedUser.firstName || ""} ${caseData.invitedUser.lastName || ""}`.trim() || "Secondary Applicant"
    : "Secondary Applicant";

  // A case is approved on each partner's confirmation document, so one must be
  // on file for both, or chosen here, before Approve is offered. The API
  // refuses an approval without them too.
  const p1OnFile = Boolean(caseData?.p1Confirmed);
  const p2OnFile = Boolean(caseData?.p2Confirmed);
  const missingConfirmations = [
    !p1OnFile && p1Files.length === 0 ? `${p1Name} (Partner 1)` : null,
    !p2OnFile && p2Files.length === 0 ? `${p2Name} (Partner 2)` : null,
  ].filter(Boolean) as string[];
  const confirmationsHint = missingConfirmations.length
    ? `Upload the confirmation document for ${missingConfirmations.join(" and ")} to approve the case.`
    : null;
  const onFileNote = (at: unknown) =>
    `A confirmation document is already on file${
      at ? ` (uploaded ${new Date(String(at)).toLocaleDateString()})` : ""
    }. Add another if needed.`;

  const loadCaseManagers = async () => {
    try {
      const { data } = await Axios.get("/admin/case-managers");
      const list = Array.isArray(data) ? data : Array.isArray(data?.docs) ? data.docs : [];
      setCaseManagers(list);
    } catch (err) {
      console.error("Failed to load case managers", err);
    }
  };

  const loadNotes = async () => {
    try {
      const { data } = await Axios.get(`/case-manager/${caseId}/notes`);
      setNotes(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    if (!caseId) return;
    loadNotes();
    loadCaseManagers();
  }, [caseId]);

  useEffect(() => {
    if (!caseId || !canChangeLawyer) return;
    Axios.get(`/case-manager/${caseId}/available-lawyers`)
      .then(({ data }) => setLawyerOptions(Array.isArray(data) ? data : []))
      .catch(() => setLawyerOptions([]));
  }, [caseId, canChangeLawyer]);

  // ── 5. Change a partner's lawyer ──────────────────────────────────────────────
  const handleChangeLawyer = async () => {
    if (!changeLawyerId) {
      toast.error("Choose the new lawyer.");
      return;
    }
    if (!changeReason.trim()) {
      toast.error("Give a reason for changing the lawyer.");
      return;
    }
    const sideName = changeSide === "P1" ? `${p1Name} (Partner 1)` : `${p2Name} (Partner 2)`;
    if (
      !window.confirm(
        `Change the lawyer for ${sideName}? Their lawyer review, ILA and sign-off start again with the new lawyer. The partner and the previous lawyer are emailed. The other partner's lawyer and progress are not affected.`,
      )
    ) {
      return;
    }
    try {
      setChangingLawyer(true);
      const { data } = await Axios.post(`/case-manager/${caseId}/reassign-lawyer`, {
        side: changeSide,
        lawyerId: changeLawyerId,
        reason: changeReason.trim(),
      });
      const told: string[] = [];
      if (data?.notified?.partner) told.push(changeSide === "P1" ? p1Name : p2Name);
      if (data?.notified?.lawyer) told.push("the previous lawyer");
      toast.success(`Lawyer changed for ${sideName}.${told.length ? ` Emailed ${told.join(" and ")}.` : ""}`);
      setChangeLawyerId("");
      setChangeReason("");
      refreshCase();
    } catch (error) {
      toast.error(getErrorMessage(error, "Couldn't change the lawyer."));
    } finally {
      setChangingLawyer(false);
    }
  };

  // ── 1. Save Priority ──────────────────────────────────────────────────────────
  const handleSavePriority = async () => {
    try {
      setSavingPriority(true);
      await Axios.put(`/cases/${caseId}`, { priority });
      toast.success("Case priority updated successfully");
      refreshCase();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to update priority"));
    } finally {
      setSavingPriority(false);
    }
  };

  // ── 2. Assign Case Manager ────────────────────────────────────────────────────
  const handleAssignCaseManager = async () => {
    if (!selectedCm) {
      alert("Please select a Case Manager.");
      return;
    }
    if (!canAssign) {
      alert("Only an Administrator can re-assign this case.");
      return;
    }
    try {
      setAssigningCm(true);
      await Axios.post(`/cases/${caseId}/assign-case-manager`, { managerId: selectedCm });
      const label = alreadyAssigned ? "Case re-assigned successfully." : "Case assigned to Case Manager successfully.";
      toast.success(label);
      setSelectedCm("");
      refreshCase();
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to assign Case Manager"));
    } finally {
      setAssigningCm(false);
    }
  };

  const uploadFile = async (to: "p1-confirmation" | "p2-confirmation" | "documents", file: File) => {
    const form = new FormData();
    form.append("file", file);
    await Axios.post(`/case-manager/${caseId}/${to}`, form, { timeout: UPLOAD_TIMEOUT_MS });
    setDocumentsVersion((v) => v + 1);
  };

  // ── 3. Return to Draft ────────────────────────────────────────────────────────
  const handleReturnToDraft = async () => {
    if (draftNoteP1.trim().length < 5 && draftNoteP2.trim().length < 5) {
      toast.error("Write a note (at least 5 characters) for at least one partner.");
      return;
    }
    if (decisionInFlight.current) return;
    decisionInFlight.current = true;
    try {
      setLoading(true);
      // Attachments first: once the case is back with the couple, the case
      // manager can no longer add to it.
      for (const file of draftFiles) {
        await uploadFile("documents", file);
        setDraftFiles((files) => files.filter((f) => f !== file));
      }

      await Axios.post(`/case-manager/${caseId}/return-draft`, {
        p1Note: draftNoteP1.trim(),
        p2Note: draftNoteP2.trim(),
      });

      toast.success("Case returned to draft successfully");
      setDraftNoteP1("");
      setDraftNoteP2("");
      setDraftFiles([]);
    } catch (error) {
      console.error(error);
      toast.error(getErrorMessage(error, "Failed to return draft"));
    } finally {
      setLoading(false);
      decisionInFlight.current = false;
      refreshCase();
    }
  };

  // ── 3. Ask both partners to confirm ──────────────────────────────────────────
  const handleRequestConfirmation = async () => {
    if (requestingConfirmation) return;
    setRequestingConfirmation(true);
    try {
      const { data } = await Axios.post(`/case-manager/${caseId}/request-couple-approval`, {
        emailMessage: confirmMessage.trim() || undefined,
      });
      if (data?.failed) {
        toast.warn(`Sent, but ${data.failed} of the emails could not be delivered. Please try again.`);
      } else {
        toast.success("Both partners have been emailed to confirm their information.");
        setConfirmMessage("");
      }
      refreshCase();
    } catch (error) {
      toast.error(getErrorMessage(error, "The email could not be sent. Please try again."));
    } finally {
      setRequestingConfirmation(false);
    }
  };

  // ── 3. Approve Case ───────────────────────────────────────────────────────────
  const handleApproveCase = async () => {
    if (decisionInFlight.current) return;
    if (confirmationsHint) {
      toast.error(confirmationsHint);
      return;
    }
    decisionInFlight.current = true;
    try {
      setLoading(true);

      // Each file is taken off the list once it is saved, so trying again
      // after a failure does not upload it twice.
      for (const file of p1Files) {
        await uploadFile("p1-confirmation", file);
        setP1Files((files) => files.filter((f) => f !== file));
      }
      for (const file of p2Files) {
        await uploadFile("p2-confirmation", file);
        setP2Files((files) => files.filter((f) => f !== file));
      }

      // Record notes if provided
      if (p1Notes.trim()) {
        await Axios.post(`/case-manager/${caseId}/notes`, {
          category: "OPERATIONAL",
          note: `[Primary Applicant Confirmation Note]: ${p1Notes}`,
        });
      }
      if (p2Notes.trim()) {
        await Axios.post(`/case-manager/${caseId}/notes`, {
          category: "OPERATIONAL",
          note: `[Secondary Applicant Confirmation Note]: ${p2Notes}`,
        });
      }

      // The case manager's current draft is what the solicitors receive; the
      // API carries it over (or drafts one from the answers if there is none),
      // so approving never replaces a draft the case manager has edited.
      await Axios.post(`/case-manager/${caseId}/approve`, {});
      toast.success("Case approved successfully");
      setP1Files([]);
      setP2Files([]);
      setP1Notes("");
      setP2Notes("");
    } catch (error) {
      console.error(error);
      toast.error(getErrorMessage(error, "Approval failed"));
    } finally {
      setLoading(false);
      decisionInFlight.current = false;
      refreshCase();
    }
  };

  // ── 4. Notes ──────────────────────────────────────────────────────────────────
  const handleAddNote = async () => {
    if (!noteCategory || !noteText.trim()) {
      alert("Category and note are required");
      return;
    }
    try {
      await Axios.post(`/case-manager/${caseId}/notes`, {
        category: noteCategory,
        note: noteText,
      });
      setNoteCategory("");
      setNoteText("");
      loadNotes();
    } catch (error) {
      console.error(error);
    }
  };



  return (
    <div className="space-y-6">
      {/* ── 1. Case Details (Priority Selector & Save) ── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-bold flex items-center justify-between">
            <span>1. Case Details &amp; Priority</span>
            <span className="text-[11px] font-normal text-slate-500">
              Set priority level for tracking and SLA alerts
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="w-full sm:w-64">
              <Label className="text-xs mb-1 block">Case Priority</Label>
              <Select value={priority} onValueChange={setPriority} disabled={assignedToSomeoneElse}>
                <SelectTrigger className="w-full bg-white">
                  <SelectValue placeholder="Select priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="LOW">Low</SelectItem>
                  <SelectItem value="MEDIUM">Medium</SelectItem>
                  <SelectItem value="HIGH">High</SelectItem>
                  <SelectItem value="URGENT">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="sm:mt-5">
              <Button
                onClick={handleSavePriority}
                disabled={savingPriority || assignedToSomeoneElse}
                size="sm"
                className="bg-slate-900 hover:bg-slate-800 text-white font-bold"
              >
                {savingPriority ? "Saving..." : "Save Priority"}
              </Button>
            </div>
          </div>
          {assignedToSomeoneElse && (
            <p className="text-xs text-slate-500">
              This case is assigned to another case manager. Only they or an admin can change it.
            </p>
          )}
        </CardContent>
      </Card>

      {/* ── 2. Case Assignment ── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-bold flex items-center justify-between">
            <span>2. Case Assignment</span>
            <span className="text-[11px] font-normal text-slate-500">
              {alreadyAssigned
                ? "Initial assignment completed"
                : "Assign to yourself or any other Case Manager"}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {alreadyAssigned && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4 text-emerald-700" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-800">
                    Currently Assigned To:{" "}
                    <span className="font-bold text-slate-900">
                      {caseData?.assignedCaseManager?.firstName}{" "}
                      {caseData?.assignedCaseManager?.lastName}
                    </span>
                  </p>
                  {!isAdmin && (
                    <p className="text-[11px] text-amber-700 font-medium flex items-center gap-1 mt-0.5">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Initial assignment is completed. Re-assignment is restricted to Administrators only.
                      </span>
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <Select
                value={selectedCm}
                onValueChange={setSelectedCm}
                disabled={!canAssign}
              >
                <SelectTrigger className="w-full bg-white">
                  <SelectValue
                    placeholder={
                      !canAssign
                        ? "Re-assignment restricted to Admin"
                        : "Select Case Manager to assign"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {caseManagers.length === 0 ? (
                    <SelectItem value="__loading__" disabled>
                      {caseManagers.length === 0 ? "Loading..." : "No case managers found"}
                    </SelectItem>
                  ) : (
                    caseManagers.map((cm: any) => (
                      <SelectItem key={cm._id} value={cm._id}>
                        {cm.firstName} {cm.lastName} ({cm.email})
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={handleAssignCaseManager}
              disabled={assigningCm || !selectedCm || !canAssign}
              size="sm"
              className="bg-sky-600 hover:bg-sky-700 text-white font-bold"
            >
              {assigningCm ? "Assigning..." : alreadyAssigned ? "Re-assign Case" : "Assign Case"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {caseId && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-bold">Case Documents</CardTitle>
          </CardHeader>
          <CardContent>
            <CaseDocuments
              basePath={`/case-manager/${caseId}`}
              canUpload={canPerformFullActions}
              refreshKey={documentsVersion}
            />
          </CardContent>
        </Card>
      )}

      {/* Sections 3 & 4 are only available once the partner is invited and both
           users have accepted the final review. */}
      {canPerformFullActions ? (
        <>
  {/* ── 3. Case Review & Decision ── */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-bold flex items-center justify-between">
                    <span>3. Case Review &amp; Decision</span>
                    <span className="text-[11px] font-normal text-slate-500">
                      Approve case with confirmation attachments or return to draft
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Section A: Approve Case */}
                  <div className="p-5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-5">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                      <div className="flex items-center gap-2">
                        <FileCheck2 className="w-4 h-4 text-emerald-600" />
                        <h4 className="text-xs font-bold uppercase text-slate-800 tracking-wider">
                          A. Approve Case
                        </h4>
                      </div>
                      {isApproved && (
                        <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approved at{" "}
                          {caseData?.cmApprovedAt
                            ? new Date(caseData.cmApprovedAt).toLocaleTimeString()
                            : "—"}
                        </span>
                      )}
                    </div>

                    {/* Ask both partners to confirm (their replies are the documents below) */}
                    {isWithCaseManager && (
                      <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-3">
                        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                          <div>
                            <Label className="text-xs font-bold text-slate-900 block">
                              Ask both partners to confirm
                            </Label>
                            <p className="mt-1 text-[11px] text-slate-500">
                              Emails {p1Name} and {p2Name} asking them to confirm that their information is
                              complete and correct. Their replies come to you: upload each one below as that
                              partner&apos;s confirmation document.
                            </p>
                          </div>
                          {lastConfirmationRequest && (
                            <span className="shrink-0 text-[11px] font-medium text-slate-600">
                              Last sent {new Date(lastConfirmationRequest).toLocaleString()}
                            </span>
                          )}
                        </div>
                        <Textarea
                          value={confirmMessage}
                          onChange={(e) => setConfirmMessage(e.target.value)}
                          maxLength={2000}
                          placeholder="Message to both partners (optional)"
                          className="text-xs min-h-[70px] bg-white resize-y"
                        />
                        <div className="flex justify-end">
                          <Button
                            variant="outline"
                            onClick={handleRequestConfirmation}
                            disabled={requestingConfirmation || loading}
                            className="text-xs font-bold"
                          >
                            <Mail className="w-3.5 h-3.5 mr-1.5" />
                            {requestingConfirmation
                              ? "Sending..."
                              : lastConfirmationRequest
                                ? "Email both partners again"
                                : "Email both partners"}
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Row 1: Primary Applicant Confirmation */}
                    <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-3">
                      <Label className="text-xs font-bold text-slate-900 block">
                        Primary Applicant ({p1Name}) Confirmation Documents
                        <span className="ml-0.5 text-red-500">*</span>
                      </Label>
                      {p1OnFile && (
                        <p className="text-[11px] font-medium text-emerald-700">
                          {onFileNote(caseData?.p1ConfirmedAt)}
                        </p>
                      )}
                      <FancyFileUpload
                        id="p1-confirm-files"
                        files={p1Files}
                        onChange={setP1Files}
                        multiple={true}
                      />
                      <div>
                        <Label className="text-[11px] font-semibold text-slate-500 block mb-1">
                          Confirmation Notes
                        </Label>
                        <Textarea
                          value={p1Notes}
                          onChange={(e) => setP1Notes(e.target.value)}
                          placeholder="Notes for Primary Applicant confirmation..."
                          className="text-xs min-h-[120px] bg-white resize-y"
                        />
                      </div>
                    </div>

                    {/* Row 2: Secondary Applicant Confirmation */}
                    <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-3">
                      <Label className="text-xs font-bold text-slate-900 block">
                        Secondary Applicant ({p2Name}) Confirmation Documents
                        <span className="ml-0.5 text-red-500">*</span>
                      </Label>
                      {p2OnFile && (
                        <p className="text-[11px] font-medium text-emerald-700">
                          {onFileNote(caseData?.p2ConfirmedAt)}
                        </p>
                      )}
                      <FancyFileUpload
                        id="p2-confirm-files"
                        files={p2Files}
                        onChange={setP2Files}
                        multiple={true}
                      />
                      <div>
                        <Label className="text-[11px] font-semibold text-slate-500 block mb-1">
                          Confirmation Notes
                        </Label>
                        <Textarea
                          value={p2Notes}
                          onChange={(e) => setP2Notes(e.target.value)}
                          placeholder="Notes for Secondary Applicant confirmation..."
                          className="text-xs min-h-[120px] bg-white resize-y"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
                      {isWithCaseManager && confirmationsHint && (
                        <p role="status" className="text-xs font-semibold text-amber-700 sm:mr-2">
                          {confirmationsHint}
                        </p>
                      )}
                      <Button
                        onClick={handleApproveCase}
                        disabled={loading || !isWithCaseManager || Boolean(confirmationsHint)}
                        title={
                          !isWithCaseManager
                            ? "This case is no longer with the case manager for review"
                            : confirmationsHint ?? undefined
                        }
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                      >
                        {loading ? "Processing..." : "Approve Case"}
                      </Button>
                    </div>
                  </div>

                  {/* Section B: Return To Draft */}
                  <div className="p-5 rounded-xl border border-rose-200 bg-rose-50/40 space-y-4">
                    <div className="flex items-center gap-2 border-b border-rose-200 pb-3">
                      <ArrowLeft className="w-4 h-4 text-rose-600" />
                      <h4 className="text-xs font-bold uppercase text-rose-900 tracking-wider">
                        B. Return to Draft
                      </h4>
                    </div>
                    <p className="text-xs text-rose-800">
                      Write a note for each partner explaining what they need to change. The case will be
                      unlocked and returned to the couple; each partner sees and is emailed only their own
                      note. Leave a note empty if that partner has nothing to change.
                    </p>
                    {returnNeedsAdmin && (
                      <p role="note" className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-900">
                        This case has been approved, so only an admin can return it to draft. Ask an
                        admin if it needs to go back to the couple.
                      </p>
                    )}
                    {returningAfterApproval && (
                      <p className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs text-rose-900">
                        This case is already approved and the partners are on their pre-lawyer steps.
                        Returning it disapproves the case and sends it back to the couple; their
                        pre-lawyer answers and any solicitor already chosen are kept. Approve it again
                        once they have made the changes.
                      </p>
                    )}

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div>
                        <Label className="text-xs font-bold text-slate-900 block mb-1">
                          Note for {p1Name} (Partner 1)
                        </Label>
                        <Textarea
                          value={draftNoteP1}
                          onChange={(e) => setDraftNoteP1(e.target.value)}
                          placeholder={`What ${p1Name} needs to change...`}
                          className="bg-white text-xs min-h-[130px] resize-y"
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-bold text-slate-900 block mb-1">
                          Note for {p2Name} (Partner 2)
                        </Label>
                        <Textarea
                          value={draftNoteP2}
                          onChange={(e) => setDraftNoteP2(e.target.value)}
                          placeholder={`What ${p2Name} needs to change...`}
                          className="bg-white text-xs min-h-[130px] resize-y"
                        />
                      </div>
                    </div>

                    <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-2">
                      <Label className="text-xs font-bold text-slate-900 block">
                        Supporting Attachments (Optional)
                      </Label>
                      <FancyFileUpload
                        id="draft-support-files"
                        files={draftFiles}
                        onChange={setDraftFiles}
                        multiple={true}
                      />
                    </div>

                    <div className="flex justify-end pt-1">
                      <Button
                        variant="destructive"
                        onClick={handleReturnToDraft}
                        disabled={loading || !canReturnToDraft}
                        title={
                          canReturnToDraft
                            ? undefined
                            : returnNeedsAdmin
                              ? "This case has been approved, so only an admin can return it to draft"
                              : "This case can no longer be returned: the lawyers have started"
                        }
                        className="font-bold text-xs"
                      >
                        Return To Draft
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* ── 4. Case Manager Notes ── */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-bold">4. Case Manager Notes</CardTitle>
                </CardHeader>

                <CardContent className="space-y-4">
                  <Select value={noteCategory} onValueChange={setNoteCategory}>
                    <SelectTrigger className="w-full bg-white">
                      <SelectValue placeholder="Select note category" />
                    </SelectTrigger>
                    <SelectContent>
                      {NOTE_CATEGORIES.map((cat) => (
                        <SelectItem key={cat.value} value={cat.value}>
                          {cat.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Textarea
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Enter internal operational or clarification note..."
                    className="text-xs min-h-[100px] bg-white resize-y"
                  />

                  <Button onClick={handleAddNote} size="sm" className="font-bold">
                    Save Note
                  </Button>

                  {/* Notes History */}
                  <div className="pt-4 border-t border-slate-200 space-y-3">
                    <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Notes History
                    </h5>
                    {notes.length === 0 ? (
                      <p className="text-xs text-slate-400">No notes recorded yet.</p>
                    ) : (
                      notes.map((note) => (
                        <div
                          key={note.id || note._id}
                          className="border rounded-lg p-3 bg-slate-50 text-xs"
                        >
                          <span className="font-bold text-sky-900 bg-sky-100 px-2 py-0.5 rounded text-[10px]">
                            {note.category}
                          </span>
                          <p className="text-slate-700 mt-1.5 whitespace-pre-wrap">{note.note}</p>
                          {note.createdAt && (
                            <span className="text-[10px] text-slate-400 block mt-1">
                              {new Date(note.createdAt).toLocaleString()}
                            </span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
          </Card>

          {/* ── Independent Legal Advice – Case Management ── */}
          {canChangeLawyer && (
            <IlaCaseManagementPanel
              caseData={caseData}
              p1Name={p1Name}
              p2Name={p2Name}
              onChanged={refreshCase}
            />
          )}

          {/* ── 5. Change a Partner's Lawyer ── */}
          {canChangeLawyer && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-bold flex items-center justify-between">
                  <span>5. Change a Partner&apos;s Lawyer</span>
                  <span className="text-[11px] font-normal text-slate-500">
                    Only the chosen partner&apos;s lawyer steps start again
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
                    <span className="font-semibold text-slate-500">{p1Name} (Partner 1):</span>{" "}
                    <span className="text-slate-900">{lawyerName(currentLawyers.p1) || "No lawyer yet"}</span>
                  </div>
                  <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
                    <span className="font-semibold text-slate-500">{p2Name} (Partner 2):</span>{" "}
                    <span className="text-slate-900">{lawyerName(currentLawyers.p2) || "No lawyer yet"}</span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">
                  Each partner needs a lawyer from a different firm, so lawyers at the other partner&apos;s
                  lawyer&apos;s firm are not listed.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs mb-1 block">Partner</Label>
                    <select
                      value={changeSide}
                      onChange={(e) => setChangeSide(e.target.value as "P1" | "P2")}
                      className="w-full border border-slate-200 rounded-md p-2 bg-white text-xs"
                    >
                      <option value="P1">{p1Name} (Partner 1)</option>
                      <option value="P2">{p2Name} (Partner 2)</option>
                    </select>
                  </div>
                  <div>
                    <Label className="text-xs mb-1 block">New lawyer</Label>
                    <select
                      value={changeLawyerId}
                      onChange={(e) => setChangeLawyerId(e.target.value)}
                      className="w-full border border-slate-200 rounded-md p-2 bg-white text-xs"
                    >
                      <option value="">Select a lawyer</option>
                      {lawyerOptions
                        .filter((l) => {
                          const id = String(l._id);
                          const mine = changeSide === "P1" ? currentLawyers.p1 : currentLawyers.p2;
                          const theirs = changeSide === "P1" ? currentLawyers.p2 : currentLawyers.p1;
                          const idOf = (x: any) => (x && typeof x === "object" ? String(x._id) : x ? String(x) : "");
                          // Each partner needs a lawyer from a different firm,
                          // so the other partner's firm is left out too.
                          const firmOf = (x: any) => idOf(x?.company);
                          const theirFirm =
                            firmOf(theirs) || firmOf(lawyerOptions.find((o) => String(o._id) === idOf(theirs)));
                          return (
                            id !== idOf(mine) &&
                            id !== idOf(theirs) &&
                            !(theirFirm && firmOf(l) === theirFirm)
                          );
                        })
                        .map((l) => (
                          <option key={l._id} value={l._id}>
                            {lawyerName(l)}
                            {l.company?.name ? ` — ${l.company.name}` : ""}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
                <div>
                  <Label htmlFor="change-lawyer-reason" className="text-xs mb-1 block">
                    Reason <span className="text-red-600">*</span>
                  </Label>
                  <Textarea
                    id="change-lawyer-reason"
                    value={changeReason}
                    onChange={(e) => setChangeReason(e.target.value)}
                    maxLength={1000}
                    placeholder="Why the lawyer is being changed. The partner will see this."
                    className="text-xs min-h-[70px] bg-white resize-y"
                  />
                </div>
                <div className="flex justify-end">
                  <Button
                    onClick={handleChangeLawyer}
                    disabled={changingLawyer || !changeLawyerId || !changeReason.trim()}
                    className="font-bold text-xs"
                  >
                    {changingLawyer ? "Changing..." : "Change Lawyer"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* ── 6. Message a Partner's Lawyer ── */}
          {canMessageLawyer && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-bold flex items-center justify-between">
                  <span>{canChangeLawyer ? "6" : "5"}. Message a Partner&apos;s Lawyer</span>
                  <span className="text-[11px] font-normal text-slate-500">
                    Emailed to the lawyer and their client contact
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="message-lawyer-side" className="text-xs mb-1 block">
                    Partner
                  </Label>
                  <select
                    id="message-lawyer-side"
                    value={messageSide}
                    onChange={(e) => setMessageSide(e.target.value as "P1" | "P2")}
                    className="w-full border border-slate-200 rounded-md p-2 bg-white text-xs"
                  >
                    <option value="P1">{p1Name} (Partner 1)</option>
                    <option value="P2">{p2Name} (Partner 2)</option>
                  </select>
                </div>
                {messageLawyer ? (
                  <LawyerMessageBox
                    key={`${messageSide}-${messageLawyer?._id ?? messageLawyer}`}
                    caseId={caseId}
                    side={messageSide}
                    lawyerName={lawyerName(messageLawyer) || "the lawyer"}
                  />
                ) : (
                  <p className="text-xs text-slate-500">This partner has no lawyer yet.</p>
                )}
              </CardContent>
            </Card>
          )}
        </>
      ) : (
        <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 text-xs text-amber-900 space-y-1">
          <div className="flex items-center gap-2 font-bold text-amber-800">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Case Actions Restricted</span>
          </div>
          <p className="text-amber-800">
            {!isPartnerInvited || !isFinalReviewAccepted ? (
              <>
                The couple have not finished yet. Case manager actions open once the case is paid, the
                partner has joined, both applicants have completed their information and both have
                approved the final review. Until then only <strong>Case Details &amp; Priority</strong> and{" "}
                <strong>Case Assignment</strong> are available; assigning a case manager does not move the case on.
              </>
            ) : !isCaseAssigned ? (
              <>
                This case is currently unassigned. Only <strong>Case Details &amp; Priority</strong> and{" "}
                <strong>Case Assignment</strong> are available. Assign this case to a Case Manager to enable
                case review, approval, return to draft, and notes.
              </>
            ) : (
              <>
                This case is currently assigned to another Case Manager. Full review, decision, and notes
                actions are restricted to the assigned Case Manager.
              </>
            )}
          </p>
        </div>
      )}
    </div>
  );
}