"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ChartNoAxesCombined,
  Check,
  CircleCheck,
  Clock3,
  Hourglass,
  Info,
  Lock,
  Send,
  UserRoundCheck,
  UserRoundPlus,
} from "lucide-react";
import { FaUserPlus } from "react-icons/fa6";
import { LuChartNoAxesCombined } from "react-icons/lu";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { AppDispatch, RootState } from "@/store/store";
import { getCasesDetails } from "@/store/asyncThunk/casesThunk";
import {
  calculateOverallProgress,
  JOINT_KEYS,
  MY_PARTNER_KEYS,
} from "@/lib/progressCalculator";
import { resolvePartyInformation } from "@/lib/caseSections";
import type { StepConfig, StepId } from "@/types/dashboard/dashboard-home";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import { isCaseManagerApproved } from "@/lib/caseStage";
import { isCasePaid } from "@/lib/casePayment";
import Axios from "@/lib/ApiConfig";
import { AlertModal } from "@/components/modals";
import type { AlertModalProps, AlertTone } from "@/types/ui/modal";
import { ServiceStatus } from "@/components/ServiceStatus";
import CaseManagerCard from "@/components/dashboard/CaseManagerCard";
import DashboardSkeleton from "@/components/dashboard/DashboardSkeleton";
import AgreementDocumentCard from "@/components/dashboard/AgreementDocumentCard";
import LegalAdviceProgress from "@/components/dashboard/LegalAdviceProgress";
import {
  journeyButtonBase,
} from "@/components/dashboard/journeyRowStyles";
import LegalTeamCard from "@/components/dashboard/LegalTeamCard";
import PurchasePrompt from "@/components/dashboard/PurchasePrompt";
import StatCard, {
  ApprovedPill,
  statCardActionClasses,
  statCardBadgeClasses,
  statCardCaptionClasses,
} from "@/components/dashboard/StatCard";

const steps: StepConfig[] = [
  {
    id: "questionnaire",
    title: "My Questionnaire",
    description: "Complete your personal details & terms.",
    cta: "Select Terms",
    completedLabel: "Completed",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        className="h-5 w-5"
      >
        <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    ),
  },
  {
    id: "partner_questionnaire",
    title: "Partner Questionnaire",
    description: "Your partner completes their details & terms.",
    cta: "Select Terms",
    completedLabel: "Completed",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        className="h-5 w-5"
      >
        <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    ),
  },
  {
    id: "joint_questionnaire",
    title: "Joint Questionnaire",
    description: "Work through the joint agreement terms.",
    cta: "Select Terms",
    completedLabel: "Completed",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        className="h-5 w-5"
      >
        <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
      </svg>
    ),
  },
  {
    id: "final_review",
    title: "Final Review & Confirmation",
    description: "Review, change or confirm your agreement.",
    cta: "Review & Submit",
    completedLabel: "Completed",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        className="h-5 w-5"
      >
        <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
];

// Step one is the only one open before the case is paid for: its CTA is the
// personal questionnaire, the single route the sidebar also leaves unlocked.
const FIRST_STEP_ID = steps[0].id;

const STEP_TILES: Record<StepId, string> = {
  questionnaire: "from-[#FBBF24] to-[#F59E0B]",
  partner_questionnaire: "from-[#FB7185] to-[#E11D48]",
  joint_questionnaire: "from-[#34D399] to-[#059669]",
  final_review: "from-[#60A5FA] to-[#2563EB]",
};

function ProgressDial({
  percent,
  completed,
  total,
}: {
  percent: number;
  completed: number;
  total: number;
}) {
  const size = 44;
  const stroke = 3;
  const center = size / 2;
  const radius = center - stroke / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = (circumference * Math.min(Math.max(percent, 0), 100)) / 100;

  return (
    <div className="relative h-11 w-11 flex-shrink-0">
      <svg viewBox={`0 0 ${size} ${size}`} className="h-11 w-11 -rotate-90">
        <circle cx={center} cy={center} r={center} fill="#F6F6FB" />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="#EDEDF5"
          strokeWidth={stroke}
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="#6D4AFF"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference - filled}
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold text-[#6B6B80]">
        {completed} / {total}
      </span>
    </div>
  );
}

function CircularProgress({ percent }: { percent: number }) {
  const size = 48;
  const stroke = 3.5;
  const center = size / 2;
  const radius = center - stroke / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = (circumference * Math.min(Math.max(percent, 0), 100)) / 100;

  return (
    <div
      className="relative h-12 w-12 flex-shrink-0"
      title={`${percent}% Complete`}
    >
      <svg viewBox={`0 0 ${size} ${size}`} className="h-12 w-12 -rotate-90">
        <circle cx={center} cy={center} r={center} fill="#F6F6FB" />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="#EDEDF5"
          strokeWidth={stroke}
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="#6D4AFF"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference - filled}
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-[#1E1B3C]">
        {percent}%
      </span>
    </div>
  );
}

function StepTrack({ completed, total }: { completed: number; total: number }) {
  if (total <= 0) {
    return <div className="h-1.5 w-full rounded-full bg-[#EDEDF5]" />;
  }

  return (
    <div className="flex w-full items-center gap-1" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`h-1.5 flex-1 rounded-full transition-colors ${
            i < completed ? "bg-[#6D4AFF]" : "bg-[#EDEDF5]"
          }`}
        />
      ))}
    </div>
  );
}

const hasData = (obj: unknown): boolean => {
  if (!obj || typeof obj !== "object") return false;
  return Object.keys(obj).length > 0;
};

const hasAllKeys = (
  section: Record<string, any> | undefined,
  keys: string[],
): boolean => keys.every((key) => hasData(section?.[key]));

const QUESTIONNAIRE_KEYS = MY_PARTNER_KEYS;


type StepProgress = "not-started" | "in-progress" | "completed";

const hasAnyKey = (
  section: Record<string, any> | undefined,
  keys: string[],
): boolean => keys.some((key) => hasData(section?.[key]));

/** The status a journey row reports, whoever fills that section in. */
const statusText = (progress: StepProgress) =>
  progress === "completed"
    ? "Completed"
    : progress === "in-progress"
      ? "In Progress"
      : "Not Started";

/** One fixed size for every row action, so the buttons line up. */
const stepButtonBase = journeyButtonBase;
/** Outlined: a finished step, or one I can only read. */
const stepButtonDone = `${stepButtonBase} border border-[#C4B5FD] bg-white text-[#6D4AFF] hover:bg-[#F5F3FF]`;
const stepButtonTodo = `${stepButtonBase} bg-primary text-white hover:bg-primary/90`;
const stepButtonMuted = stepButtonDone;
const stepButtonReview = `${stepButtonBase} bg-[#16A34A] text-white shadow-sm hover:bg-[#15803D]`;
const stepButtonWaiting = `${stepButtonBase} bg-amber-100 text-amber-700`;
const stepButtonLockedBase = `${stepButtonBase} gap-1.5 border border-[#E5E7EB] bg-[#F3F4F6] text-[#9CA3AF]`;

/** How each journey status is shown: pill colours and its icon. */
function statusPill(status: string): { className: string; icon: ReactNode } {
  const icon = "h-3.5 w-3.5";
  switch (status) {
    case "Completed":
      return {
        className: "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]",
        icon: <CircleCheck className={icon} aria-hidden="true" />,
      };
    case "In Progress":
      return {
        className: "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]",
        icon: <Clock3 className={icon} aria-hidden="true" />,
      };
    case "Ready to Submit for Partner Review":
      return {
        className: "border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]",
        icon: <Send className={icon} aria-hidden="true" />,
      };
    case "Waiting for Partner":
    case "Partner Reviewing":
      return {
        className: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
        icon: <Hourglass className={icon} aria-hidden="true" />,
      };
    default: // Not Started, Not Ready, Locked
      return {
        className: "border-[#E5E7EB] bg-[#F9FAFB] text-[#4B5563]",
        icon: <Lock className={icon} aria-hidden="true" />,
      };
  }
}

/** Pill wording: the long review status is shortened to fit the pill. */
const pillLabel = (status: string) =>
  status === "Ready to Submit for Partner Review" ? "Ready to Submit" : status;
/** Dead end: the step stays shut until the case is paid for. */
const stepButtonLocked = `${stepButtonLockedBase} cursor-not-allowed opacity-80`;
/** Clickable: opens the popup that explains why the step is still locked. */
const stepButtonLockedInfo = `${stepButtonLockedBase} hover:bg-[#E8E8F0]`;

type InviteSummary = {
  status?: string;
  invitee?: { email?: string | null };
};

type PopupId =
  | "p1-joint-initial"
  | "p1-joint-no-partner"
  | "p2-joint-initial"
  | "p1-review-locked"
  | "p2-review-waiting"
  | "awaiting-review"
  | "my-quest-complete"
  | "joint-quest-complete";

/**
 * The two "you're done" popups are one-offs per case: the completion flags
 * they watch stay true for good, so without this they would greet the user on
 * every visit to the dashboard.
 */
function celebrationSeen(caseId: string, id: PopupId): boolean {
  try {
    return localStorage.getItem(`prenup_done_${id}_${caseId}`) === "1";
  } catch {
    // No storage (private mode): better silent than on every load.
    return true;
  }
}

function markCelebrationSeen(caseId: string, id: PopupId) {
  try {
    localStorage.setItem(`prenup_done_${id}_${caseId}`, "1");
  } catch {
    // As above.
  }
}

export default function PrenupDashboard() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();

  const { user } = useSelector((state: RootState) => state.auth);
  const cases = useSelector((state: RootState) => state.cases);

  const isUser1 = user?.endUserType === "user1";
  const isUser2 =
    user?.endUserType === "user2" ||
    (Boolean(cases?.owner?._id) &&
      String(user?._id) === String((cases as any)?.invitedUser?._id));

  const [invite, setInvite] = useState<InviteSummary | null | undefined>(
    undefined,
  );
  const inviteCaseId = user?.inviteCaseId;

  useEffect(() => {
    if (inviteCaseId) {
      dispatch(getCasesDetails(inviteCaseId));
    }
  }, [inviteCaseId, dispatch]);


  useEffect(() => {
    if (!inviteCaseId) return;
    const handleFocus = () => {
      dispatch(getCasesDetails(inviteCaseId));
    };
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [inviteCaseId, dispatch]);

  const expectsInvite = Boolean(inviteCaseId) && isUser1;
  const [inviteSettledFor, setInviteSettledFor] = useState<string | null>(null);
  const inviteSettled = !expectsInvite || inviteSettledFor === inviteCaseId;

  useEffect(() => {
    if (!expectsInvite) return;

    let cancelled = false;
    Axios.get(`cases/${inviteCaseId}/invite`)
      .then(({ data }) => {
        if (!cancelled) {
          setInvite(data?.invite ?? null);
          if (data?.invite) {
            dispatch(getCasesDetails(inviteCaseId));
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setInviteSettledFor(inviteCaseId);
      });

    return () => {
      cancelled = true;
    };
  }, [inviteCaseId, expectsInvite, dispatch]);

  const isPartnerInvited =
    Boolean(cases?.partnerInvited) ||
    Boolean(cases?.invitedEmail) ||
    (invite === undefined ? false : invite !== null);
  const hasP2Joined = Boolean((cases as any)?.invitedUser?._id);
  const isPartnerComplete = isUser2 || hasP2Joined || isPartnerInvited;
  const isBothCompleted = Boolean(cases?.agreementType) && isPartnerComplete;

  const ownerName =
    [cases?.owner?.firstName, cases?.owner?.lastName]
      .filter(Boolean)
      .join(" ")
      .trim() ||
    cases?.owner?.email ||
    "Your partner";

  const inviteName = [
    cases?.partnerInviteDetails?.firstName,
    cases?.partnerInviteDetails?.lastName,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  const invitedUserName = [
    cases?.invitedUser?.firstName,
    cases?.invitedUser?.lastName,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  const partnerName = isUser2
    ? ownerName
    : invitedUserName || inviteName || cases?.invitedEmail || "Your partner";
  const partnerEmail = isUser2
    ? (cases?.owner?.email ?? "")
    : (cases?.invitedUser?.email ??
      invite?.invitee?.email ??
      cases?.invitedEmail ??
      "");

  const { mine: myQuestData, theirs: partnerQuestData } =
    resolvePartyInformation(
      user?.endUserType,
      cases?.myInformation,
      cases?.partnerInformation,
    );

  const isMyQuestComplete = hasAllKeys(myQuestData, QUESTIONNAIRE_KEYS);
  const isPartnerQuestComplete = hasAllKeys(
    partnerQuestData,
    QUESTIONNAIRE_KEYS,
  );

  const isQuestionnaireComplete = isMyQuestComplete && isPartnerQuestComplete;

  const isJointComplete =
    Boolean((cases?.jointInformation as any)?.jointAssets) ||
    Boolean((cases?.jointInformation as any)?.jointLiabilitiesAndDebts);

  const myQuestProgress: StepProgress = isMyQuestComplete
    ? "completed"
    : hasAnyKey(myQuestData as Record<string, any>, QUESTIONNAIRE_KEYS)
      ? "in-progress"
      : "not-started";

  const partnerQuestProgress: StepProgress = isPartnerQuestComplete
    ? "completed"
    : hasAnyKey(partnerQuestData as Record<string, any>, QUESTIONNAIRE_KEYS)
      ? "in-progress"
      : "not-started";

  const jointProgress: StepProgress = isJointComplete
    ? "completed"
    : hasAnyKey(cases?.jointInformation as Record<string, any>, JOINT_KEYS)
      ? "in-progress"
      : "not-started";

  // Both partners fill the joint questionnaire in, paid or not. It stays
  // locked for each of them until their own questionnaire is complete, and
  // until the partner has joined: the joint forms name them both.
  const jointWaitsForPartner = !hasP2Joined;
  const jointLocked = !isMyQuestComplete || jointWaitsForPartner;

  const areAll4SectionsComplete = isQuestionnaireComplete && isJointComplete;

  const isJointSubmitted = Boolean(
    (cases as any)?.status?.jointInformation?.submitted,
  );
  const isP1SentForReview =
    Boolean((cases as any)?.approval?.user1Approved) || isJointSubmitted;
  const {
    isMyTurnToApprove,
    iAmWaitingForReview,
    partnerDisapproved,
    isWaitingOnPartner,
    lockedOut,
    iDisapproved,
  } = useJointSectionStatus();
  const isMutualApproved = Boolean(
    (cases as any)?.approval?.user1Approved &&
    (cases as any)?.approval?.user2Approved,
  );

  const progressResult = calculateOverallProgress({
    myInformation: cases.myInformation,
    partnerInformation: cases.partnerInformation,
    jointInformation: cases.jointInformation,
    approval: (cases as any)?.approval,
  });

  const [activePopup, setActivePopup] = useState<PopupId | null>(null);
  const [completed] = useState<Set<StepId>>(new Set());

  const effectiveCompleted = useMemo(() => {
    const merged = new Set(completed);
    if (isMyQuestComplete) merged.add("questionnaire");
    if (isPartnerQuestComplete) merged.add("partner_questionnaire");
    if (isJointComplete) merged.add("joint_questionnaire");
    if (isMutualApproved) merged.add("final_review");
    return merged;
  }, [
    completed,
    isMyQuestComplete,
    isPartnerQuestComplete,
    isJointComplete,
    isMutualApproved,
  ]);

  const activeIndex = steps.findIndex((s) => !effectiveCompleted.has(s.id));
  const currentIndex = activeIndex === -1 ? steps.length : activeIndex;

  const caseManager =
    cases.assignedCaseManager && typeof cases.assignedCaseManager === "object"
      ? cases.assignedCaseManager
      : null;
  const caseManagerName = [caseManager?.firstName, caseManager?.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();
  const caseManagerEmail = caseManager?.email ?? "";

  const isAgreementReady = isMutualApproved;
  const caseManagerApproved = isCaseManagerApproved(
    cases?.approval,
    cases?.workflowStatus,
  );
  const isLegalAdviceStage = isAgreementReady && caseManagerApproved;

  const { mine: myPre, theirs: partnerPre } = resolvePartyInformation<
    Record<string, any>
  >(
    user?.endUserType,
    cases?.preQuestionnaireUser1 as Record<string, any>,
    cases?.preQuestionnaireUser2 as Record<string, any>,
  );

  const isPaymentDone = isCasePaid(cases);

  const senderLocked = lockedOut && !isMutualApproved;
  const reviewerOpen = (isMyTurnToApprove || iDisapproved) && !isMutualApproved;

  const STEP_TARGETS: Record<StepId, string> = {
    questionnaire: "/dashboard/personal-info",
    partner_questionnaire: "/dashboard/partner-personal-info",
    joint_questionnaire: "/dashboard/joint-assets",
    final_review: "/dashboard/final-review-confirmation",
  };

  // The agreement is out for review: whoever sent it waits, and whoever
  // received it reviews. Either way, no section can be edited.
  const inReview = senderLocked || reviewerOpen;

  // Once we have both approved, my own sections are read-only for good.
  const readOnly = isMutualApproved;

  /** "Start" / "Continue" / "Edit" for a section I fill in myself. */
  const ownActionLabel = (progress: StepProgress) => {
    if (readOnly) return "View";
    if (progress === "completed") return "View / Edit";
    return progress === "in-progress" ? "Continue" : "Start";
  };

  /** The review row reports on the agreement, not on a questionnaire. */
  function reviewStatus() {
    if (isMutualApproved) return "Completed";
    if (isUser2) {
      return isP1SentForReview ? "In Progress" : "Waiting for Partner";
    }
    return areAll4SectionsComplete
      ? "Ready to Submit for Partner Review"
      : "Not Ready";
  }

  const STEP_STATUS: Record<StepId, string> = {
    questionnaire: statusText(myQuestProgress),
    partner_questionnaire: statusText(partnerQuestProgress),
    joint_questionnaire: jointLocked ? "Locked" : statusText(jointProgress),
    final_review: reviewStatus(),
  };

  /** The short line under a row's status pill, saying what it means for me. */
  function stepHint(id: StepId, status: string): string {
    if (senderLocked) return "With your partner for review. You can view it, read-only.";
    if (reviewerOpen) {
      return id === "final_review"
        ? "Review, make changes or confirm."
        : "Review this section before you confirm.";
    }

    switch (id) {
      case "questionnaire":
        if (status === "Completed") return "Your information is complete.";
        if (status === "In Progress") return "Continue where you left off.";
        return "Start with your personal details.";
      case "partner_questionnaire":
        if (status === "Completed") return "Your partner has completed their questionnaire.";
        if (status === "In Progress") return "Your partner is completing their questionnaire.";
        return "Waiting for your partner to start.";
      case "joint_questionnaire":
        if (status === "Locked") {
          return isMyQuestComplete && jointWaitsForPartner
            ? "You can start this once your partner has joined."
            : "You can start this after completing My Questionnaire.";
        }
        if (status === "Waiting for Partner") return "Your partner will complete this section.";
        if (status === "Completed") return "Your joint information is complete.";
        if (status === "In Progress") return "Continue the joint questionnaire.";
        return "You can now start the joint questionnaire.";
      case "final_review":
        if (status === "Completed") return "You have both approved the agreement.";
        if (partnerDisapproved && isWaitingOnPartner) return "Your partner is making changes.";
        if (status === "Ready to Submit for Partner Review")
          return "Submit your agreement for your partner's review.";
        if (status === "Waiting for Partner")
          return "Your partner will send the agreement for your review.";
        if (status === "In Progress") return "Your agreement is being reviewed.";
        return "Complete all three questionnaires before you can submit for your partner's review.";
    }
  }

  /** The one thing to do next, shown under the journey. */
  function nextStepText(): string {
    if (isMutualApproved) return "You have both approved the agreement.";
    if (senderLocked) return "Your partner is reviewing the agreement. We'll let you know when they respond.";
    if (reviewerOpen) return "Review the agreement and confirm it, or request changes.";
    if (partnerDisapproved && isWaitingOnPartner) return "Your partner is making changes to the agreement.";
    if (!isMyQuestComplete) {
      return isUser2
        ? "Complete your My Questionnaire to continue."
        : "You can start the Joint Questionnaire once you have completed your My Questionnaire.";
    }
    if (isUser2) {
      if (isP1SentForReview) return "Review the agreement and confirm it.";
      if (!isJointComplete) return "You can now complete the Joint Questionnaire with your partner.";
      return "Your partner will send the agreement for your review.";
    }
    if (jointWaitsForPartner) {
      return "Waiting for your partner to join. The Joint Questionnaire opens once they have.";
    }
    if (!isJointComplete) return "You can now complete the Joint Questionnaire.";
    if (!isPartnerQuestComplete) return "Waiting for your partner to complete their questionnaire.";
    return "Everything is complete. Submit the agreement for your partner's review.";
  }



  /** A button that only explains, in a popup, why its step is still locked. */
  function lockedButton(popup: PopupId) {
    return (
      <button
        onClick={() => setActivePopup(popup)}
        className={stepButtonLockedInfo}
      >
        <Lock className="h-3 w-3" aria-hidden="true" />
        Locked
      </button>
    );
  }

  function renderStepButton(step: StepConfig) {
    const go = () => router.push(STEP_TARGETS[step.id]);

    if (!isPaymentDone && step.id !== FIRST_STEP_ID) {
      return (
        <button
          disabled
          title="Complete your payment to unlock this step"
          className={stepButtonLocked}
        >
          <Lock className="h-3 w-3" aria-hidden="true" />
          Locked
        </button>
      );
    }

    // I sent the agreement over: every row is still mine to read, but nothing
    // can be changed until my partner responds.
    if (senderLocked) {
      return (
        <button onClick={go} className={stepButtonMuted}>
          View (Read-only)
        </button>
      );
    }

    // My partner sent it to me: every row is mine to read through.
    if (reviewerOpen) {
      const isFinal = step.id === "final_review";
      return (
        <button
          onClick={go}
          className={isFinal ? stepButtonReview : stepButtonTodo}
        >
          {isFinal
            ? "Review Agreement"
            : isMyTurnToApprove
              ? "Review (Read-only)"
              : "Review"}
        </button>
      );
    }

    if (step.id === "questionnaire") {
      return (
        <button
          onClick={go}
          className={isMyQuestComplete ? stepButtonDone : stepButtonTodo}
        >
          {ownActionLabel(myQuestProgress)}
        </button>
      );
    }

    // My partner's questionnaire is theirs to fill in: I can only read it.
    if (step.id === "partner_questionnaire") {
      return (
        <button
          onClick={go}
          className={isPartnerQuestComplete ? stepButtonDone : stepButtonMuted}
        >
          View (Read-only)
        </button>
      );
    }

    // Both partners fill the joint questionnaire in, whoever paid for the case.
    if (step.id === "joint_questionnaire") {
      if (jointLocked) {
        return lockedButton(
          isMyQuestComplete ? "p1-joint-no-partner" : "p1-joint-initial",
        );
      }

      return (
        <button
          onClick={go}
          className={isJointComplete ? stepButtonDone : stepButtonTodo}
        >
          {ownActionLabel(jointProgress)}
        </button>
      );
    }

    if (step.id === "final_review") {
      if (isMutualApproved) {
        return (
          <button onClick={go} className={stepButtonDone}>
            Completed
          </button>
        );
      }

      if (partnerDisapproved && isWaitingOnPartner) {
        return (
          <button
            onClick={go}
            className={`${stepButtonWaiting} hover:bg-amber-200`}
          >
            Partner Making Changes
          </button>
        );
      }

      // The partner never submits: they wait until the agreement reaches them.
      if (isUser2) {
        return isP1SentForReview ? (
          <button onClick={go} className={stepButtonReview}>
            Review Agreement
          </button>
        ) : (
          lockedButton("p2-review-waiting")
        );
      }

      if (!areAll4SectionsComplete) return lockedButton("p1-review-locked");

      return (
        <button onClick={go} className={stepButtonReview}>
          Review &amp; Submit
        </button>
      );
    }

    return null;
  }

  // Either partner may finish the joint forms, but only the case owner sends
  // the agreement for review, so the "go review" popup is theirs.
  // Each popup's "What's next?" only holds until that next step is done: once
  // the agreement has gone for review (or further), a first visit from another
  // browser must not tell the user to go back and do it.
  const myQuestNextStepDone = isUser1 ? isJointComplete : isP1SentForReview;
  const celebration: PopupId | null =
    isJointComplete && isUser1 && !isP1SentForReview
      ? "joint-quest-complete"
      : isMyQuestComplete && !myQuestNextStepDone
        ? "my-quest-complete"
        : null;

  useEffect(() => {
    const caseId = cases?.caseId;
    if (!caseId || !cases?.hasLoaded || !celebration) return;
    if (celebrationSeen(String(caseId), celebration)) return;

    markCelebrationSeen(String(caseId), celebration);
    // localStorage is the external state here: whether this case has already
    // been congratulated is only knowable on the client, after it loads.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActivePopup(celebration);
  }, [cases?.caseId, cases?.hasLoaded, celebration]);

  const popups: Record<
    PopupId,
    {
      tone: AlertTone;
      title: string;
      body: ReactNode;
      action?: AlertModalProps["action"];
    }
  > = {
    "p1-joint-initial": {
      tone: "info",
      title: "Complete My Questionnaire",
      body: "Please complete all sections of My Questionnaire before proceeding to the Joint Questionnaire. Once completed, you\u2019ll be able to continue.",
    },
    "p1-joint-no-partner": {
      tone: "info",
      title: "Waiting for your partner to join",
      body: "The Joint Questionnaire opens once your partner has accepted your invitation and joined the case, so their details can appear in the joint forms.",
    },
    "p2-joint-initial": {
      tone: "info",
      title: "Joint Questionnaire",
      body: "Your partner will submit the completed information for your review.",
    },
    "p1-review-locked": {
      tone: "info",
      title: "Questionnaires Pending Completion",
      body: (
        <>
          <p>
            All three sections should be completed before the agreement can be
            submitted for your partner’s review.
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 font-medium text-[#1E1B3C]">
            {steps.slice(0, 3).map((section) => (
              <li key={section.id}>{section.title}</li>
            ))}
          </ul>
        </>
      ),
    },
    "p2-review-waiting": {
      tone: "warning",
      title: "Waiting for Your Partner",
      body: (
        <>
          <p>
            Your partner is completing the required sections. Once they submit
            the agreement, you’ll be able to review it, request changes, or
            approve it.
          </p>
          <p className="mt-2">
            <span className="font-medium text-[#1E1B3C]">In the meantime:</span>{" "}
            If you haven’t completed your My Questionnaire section, please
            complete it so you’re ready for the review.
          </p>
        </>
      ),
    },
    "my-quest-complete": {
      tone: "success",
      title: "My Questionnaire Completed!",
      body: (
        <>
          <p>
            You have successfully completed all six sections of your personal
            questionnaire.
          </p>
          <p className="mt-2">
            <span className="font-medium text-[#1E1B3C]">What’s next?</span>{" "}
            You can now proceed to the Joint Questionnaire.
          </p>
        </>
      ),
      action: {
        label: "Go to Joint Questionnaire",
        onClick: () => router.push(STEP_TARGETS.joint_questionnaire),
      },
    },
    "joint-quest-complete": {
      tone: "success",
      title: "Joint Questionnaire Completed!",
      body: (
        <>
          <p>You have completed all four sections of the joint questionnaire.</p>
          <p className="mt-2">
            <span className="font-medium text-[#1E1B3C]">What’s next?</span> You
            can now review the agreement and send it to your partner.
          </p>
        </>
      ),
      action: {
        label: "Review & Submit",
        onClick: () => router.push(STEP_TARGETS.final_review),
      },
    },
    "awaiting-review": {
      tone: "warning",
      title: "Awaiting Partner\u2019s Review",
      body: "Your agreement has been sent to your partner for review. They can review and approve it or make changes and send it back to you.",
    },
  };

  const popup = activePopup ? popups[activePopup] : null;

  const isBootstrapping =
    (Boolean(inviteCaseId) && !cases?.hasLoaded) || !inviteSettled;

  if (isBootstrapping) return <DashboardSkeleton />;

  return (
    <div className=" h-full bg-[#F6F6FB]">
      <div className="mx-auto max-w-5xl px-8 py-8">
        {isLegalAdviceStage ? (
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-[1.75rem] font-bold tracking-tight text-[#1E1B3C]">
                Welcome back! 👋
              </h1>
              <p className="mt-1 text-sm text-[#6B6B80]">
                Your case has passed Case Manager Review. Here&apos;s where you are in the
                legal advice process.
              </p>
            </div>
            <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-semibold text-[#15803D]">
              <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
              Case approved
            </span>
          </div>
        ) : (
        <div>
          <h1 className="text-[1.75rem] font-bold tracking-tight text-[#1E1B3C]">
            Welcome , {user.firstName} 👋
          </h1>
          <p className="mt-1 text-sm text-[#6B6B80]">
            {!isPaymentDone
              ? "You're one step closer to a clear and fair agreement."
              : !isAgreementReady
              ? "Your prenup is taking shape."
              : isLegalAdviceStage
                ? "Your case is approved. Next, each of you picks an independent lawyer."
                : caseManagerName
                  ? "Your draft agreement is ready and your case manager is reviewing it."
                  : "Your draft agreement is ready. A case manager will be assigned to you soon."}
          </p>
        </div>
        )}

        {isLegalAdviceStage && (
          <LegalAdviceProgress
            myPre={myPre}
            partnerPre={partnerPre}
            isUser2={isUser2}
            myName={[user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() || "You"}
            partnerName={partnerName}
          />
        )}

        {/* The case manager sent the case back: each partner sees only the
            note written for them. */}
        {cases?.workflowStatus === "DRAFT" &&
          (cases?.cmReturnNotes?.p1 || cases?.cmReturnNotes?.p2) && (
            <div
              role="status"
              className="mt-6 rounded-xl border border-rose-200 border-l-4 border-l-rose-500 bg-rose-50/60 p-5"
            >
              <p className="text-sm font-bold text-rose-800">
                Your case manager has returned your case for changes
              </p>
              {(isUser2 ? cases.cmReturnNotes?.p2 : cases.cmReturnNotes?.p1) ? (
                <>
                  <p className="mt-2 text-[12px] font-semibold uppercase tracking-wide text-rose-700">
                    Note for you
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-800">
                    {isUser2 ? cases.cmReturnNotes?.p2 : cases.cmReturnNotes?.p1}
                  </p>
                  <p className="mt-3 text-[12.5px] text-slate-600">
                    Please update your answers, then approve the final review again.
                  </p>
                </>
              ) : (
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  There is nothing specific for you to change. Your partner has been asked to make some
                  changes; please approve the final review again once they have.
                </p>
              )}
            </div>
          )}

        {/* Until the case is paid for, what to buy and what it unlocks stand
            in for the progress cards and the journey. */}
        {!isPaymentDone && (
          <PurchasePrompt />
        )}

        {isPaymentDone && !isBothCompleted && (
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <StatCard
              label="Progress"
              icon={
                <LuChartNoAxesCombined className="h-5 w-5 text-[#6D4AFF]" />
              }
              value={
                <>
                  {progressResult?.percentage || 0}
                  <span className="text-lg">%</span>
                </>
              }
              valueAside={
                <ProgressDial
                  percent={progressResult?.percentage || 0}
                  completed={progressResult?.completed || 0}
                  total={progressResult?.total || 0}
                />
              }
              subtitle={
                <StepTrack
                  completed={progressResult?.completed || 0}
                  total={progressResult?.total || 0}
                />
              }
              action={
                <span className={statCardCaptionClasses}>steps complete</span>
              }
            />

            <ServiceStatus
              agreementType={cases?.agreementType}
              approved={isLegalAdviceStage}
            />

            {isUser2 || hasP2Joined ? (
              <StatCard
                label="Your partner"
                icon={
                  isLegalAdviceStage ? (
                    <ApprovedPill />
                  ) : (
                    <UserRoundCheck className="h-5 w-5 text-[#6D4AFF]" />
                  )
                }
                value={partnerName}
                subtitle={partnerEmail || "Partner has joined your case"}
                subtitleTooltip={partnerEmail || undefined}
                action={
                  isLegalAdviceStage ? (
                    <span className={statCardCaptionClasses}>Completed</span>
                  ) : (
                    <span className={statCardBadgeClasses}>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Joined
                    </span>
                  )
                }
              />
            ) : isPartnerInvited ? (
              <StatCard
                label="Invite partner"
                icon={<Send className="h-5 w-5 text-[#6D4AFF]" />}
                value="Invitation sent"
                subtitle={partnerEmail || "Waiting for them to join"}
                subtitleTooltip={partnerEmail || undefined}
                action={
                  <button
                    onClick={() => router.push("/dashboard/invite-partner")}
                    className={statCardActionClasses}
                    aria-label="Resend the invitation to your partner"
                  >
                    Resend
                  </button>
                }
              />
            ) : (
              <StatCard
                label="Invite partner"
                icon={<FaUserPlus className="h-5 w-5 text-[#6D4AFF]" />}
                value="Invite your partner"
                subtitle="Send them an email to join"
                action={
                  <button
                    onClick={() => router.push("/dashboard/invite-partner")}
                    className={statCardActionClasses}
                    aria-label="Invite your partner"
                  >
                    Invite
                  </button>
                }
              />
            )}
          </div>
        )}

        {isPaymentDone && !isAgreementReady && (
          <div className="mt-8 bg-white p-5 rounded-2xl shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-[#1E1B3C]">
                  Your Prenup Journey
                </h2>
                <p className="mt-1 text-sm text-[#6B6B80]">
                  Welcome to your dashboard! This page will help guide you
                  through your prenup journey.
                </p>
              </div>

              <div className="flex flex-shrink-0 items-center gap-4 self-start sm:self-center">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-3 py-1 text-xs font-semibold text-[#6D28D9]">
                  <UserRoundCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {isUser2 ? "P2 (Partner)" : "P1 (Primary Applicant)"}
                </span>

                {isBothCompleted && (
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="text-xs font-semibold text-[#475569]">
                      Progress
                    </span>
                    <CircularProgress percent={progressResult?.percentage || 0} />
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3">
              {steps.map((step, i) => {
                const isActive = i === currentIndex;

                return (
                  <div
                    key={step.id}
                    className={`flex items-center gap-4 rounded-2xl border px-4 py-4 transition-colors ${
                      isActive
                        ? "border-[#DDD6FE] bg-[#FAF9FF]"
                        : "border-[#EDEDF5] bg-white"
                    }`}
                  >
                    <div
                      className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white text-lg font-bold shadow-sm ${
                        STEP_TILES[step.id]
                      }`}
                    >
                      {i + 1}
                    </div>

                    <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-[#EDE9FE] text-[#6D28D9]">
                      {step.icon}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-[#1E1B3C]">
                        {step.title}
                      </div>
                      <div className="mt-1.5 max-w-md text-xs font-medium text-[#4B5563]">
                        {step.description}
                      </div>
                    </div>

                    {(() => {
                      const status = senderLocked
                        ? "Partner Reviewing"
                        : inReview
                          ? "In Progress"
                          : STEP_STATUS[step.id];
                      const pill = statusPill(status);
                      return (
                        <div className="hidden w-60 flex-shrink-0 flex-col items-start gap-1.5 md:flex">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${pill.className}`}
                          >
                            {pill.icon}
                            {pillLabel(status)}
                          </span>
                          <span className="text-xs leading-snug text-[#6B6B80]">
                            {stepHint(step.id, status)}
                          </span>
                        </div>
                      );
                    })()}

                    {renderStepButton(step)}
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] px-4 py-3 text-sm text-[#4C1D95]">
              <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#6D28D9]" aria-hidden="true" />
              <p>
                <span className="font-semibold">Next step:</span> {nextStepText()}
              </p>
            </div>
          </div>
        )}

        {/* Reveal-on-complete section */}
        <div
          className={`grid transition-all duration-500 ease-out ${
            isAgreementReady
              ? "mt-6 grid-rows-[1fr] opacity-100"
              : "mt-0 grid-rows-[0fr] opacity-0"
          }`}
        >
          <div className="overflow-hidden">
            {isLegalAdviceStage && (
              <div className="mb-4 mt-2">
                <h2 className="text-lg font-bold tracking-tight text-[#1E1B3C]">
                  Your Documents &amp; Legal Team
                </h2>
                <p className="mt-1 text-sm text-[#6B6B80]">
                  Your current agreement documents and selected solicitors.
                </p>
              </div>
            )}
            <div className="grid items-start gap-6 md:grid-cols-2">
              <AgreementDocumentCard
                caseId={cases?.caseId ?? null}
                agreementType={cases?.agreementType}
              />

              {isLegalAdviceStage ? (
                <LegalTeamCard caseId={cases?.caseId ?? null} myPre={myPre} partnerPre={partnerPre} />
              ) : (
                <CaseManagerCard
                  name={caseManagerName || undefined}
                  email={caseManagerEmail || undefined}
                  status={caseManagerName ? "assigned" : "pending"}
                />
              )}
            </div>
          </div>
        </div>

      </div>

      {/* ── Popups ────────────────────────────────── */}
      <AlertModal
        isOpen={Boolean(popup)}
        onClose={() => setActivePopup(null)}
        tone={popup?.tone}
        title={popup?.title}
        action={popup?.action}
        closeLabel="Got it"
      >
        {popup?.body}
      </AlertModal>
    </div>
  );
}
