"use client";

import { useSelector } from "react-redux";
import { RootState } from "@/store/store";

const hasData = (value: unknown) =>
  !!value && typeof value === "object" && Object.keys(value as object).length > 0;

export function useJointSectionStatus() {
  const user = useSelector((state: RootState) => state.auth.user);
  const cases = useSelector((state: RootState) => state.cases);

  const myId: string | null = user?._id ? String(user._id) : null;
  const ownerId = cases.owner?._id ? String(cases.owner._id) : null;
  const isOwner = !!myId && ownerId === myId;

  const status = cases.status?.jointInformation;
  const submittedById = status?.submittedBy ? String(status.submittedBy) : null;
  const disapprovedById = cases.approval?.disapprovedBy ? String(cases.approval.disapprovedBy) : null;

  const locked = !!status?.locked;
  // Review starts only when the partner holding the pen sends the approval
  // request from the Final Review page (never from saving a form)
  const reviewPending =
    !locked &&
    !!status?.submitted &&
    (hasData((cases.jointInformation as Record<string, unknown>)?.matrimonialAgreement) ||
      // cases created before the matrimonial agreement form existed
      hasData((cases.jointInformation as Record<string, unknown>)?.jointLiabilitiesAndDebts));

  // Owner edits first; after a disapproval the disapproving partner edits next
  const isMyTurn = submittedById === null ? isOwner : submittedById === myId;
  const isMyTurnToApprove =
    reviewPending && submittedById !== null && submittedById !== myId;
  const iAmWaitingForReview = reviewPending && submittedById === myId;
  // The joint forms name both partners, so nobody fills them in until the
  // partner has joined the case.
  const partnerJoined = Boolean((cases.invitedUser as { _id?: unknown } | null)?._id);
  const canEdit = !locked && !reviewPending && isMyTurn && partnerJoined;
  // The joint forms themselves: until the first review request both partners
  // fill them in together, paid or not. Once a review round has started the
  // turn rules above apply. Sending for review stays with `canEdit`.
  const canEditJoint =
    !locked &&
    !reviewPending &&
    partnerJoined &&
    (submittedById === null ? !!myId : isMyTurn);
  // Read-only for me: my request is being reviewed, or my partner sent it
  // back and is editing. Everything, my own information included, is locked.
  const lockedOut =
    iAmWaitingForReview ||
    (!locked && !reviewPending && !isMyTurn && !!disapprovedById && disapprovedById !== myId);

  return {
    // false until the case has been fetched into redux
    ready: !!cases.caseId && !cases.isLoading,
    myId,
    isOwner,
    locked,
    reviewPending,
    canEdit,
    canEditJoint,
    iAmWaitingForReview,
    isMyTurnToApprove,
    isWaitingOnPartner: !locked && !reviewPending && !isMyTurn,
    partnerDisapproved: !!disapprovedById && disapprovedById !== myId,
    iDisapproved: canEdit && !!disapprovedById && disapprovedById === myId,
    lockedOut,
    // My own questionnaire forms are read-only while the agreement is out for
    // review, on both sides: the sender waits (lockedOut), and the reviewer
    // only reads until they press "Make Changes", which ends the review.
    formsReadOnly: lockedOut || isMyTurnToApprove,
  };
}
