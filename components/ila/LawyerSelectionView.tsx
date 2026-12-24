"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import IlaGateNotice from "@/components/ila/IlaGateNotice";
import MyLegalAdviceView from "@/components/ila/MyLegalAdviceView";
import ChooseLawyerModal from "@/components/ila/ChooseLawyerModal";
import LawyerCard from "@/components/ila/LawyerCard";
import { useLawyerChoice } from "@/components/ila/useLawyerChoice";

// "mine" lets the signed-in partner choose; "partner" shows the same page with
// the other partner's choice, read-only.
export default function LawyerSelectionView({
  viewer = "mine",
}: {
  viewer?: "mine" | "partner";
}) {
  const {
    caseId,
    gate,
    mine,
    loading,
    visibleLawyers,
    myLawyerId,
    myLawyer,
    partnerLawyer,
    blockReason,
    saving,
    choosing,
    setChoosing,
    choose,
  } = useLawyerChoice();
  const isPartnerView = viewer === "partner";
  const router = useRouter();

  // Once you have a solicitor this page has nothing left to do: the dashboard
  // shows who you chose.
  const chosenAlready = !isPartnerView && Boolean(myLawyerId);
  useEffect(() => {
    if (chosenAlready) router.replace("/dashboard");
  }, [chosenAlready, router]);

  // Whose choice this page highlights
  const shownLawyer = isPartnerView ? partnerLawyer : myLawyer;

  // The case manager reset this partner's choice: say why, above the list.
  const history = Array.isArray(mine.resetHistory) ? mine.resetHistory : [];
  const lastReset = history[history.length - 1];
  const reopened = !isPartnerView && !myLawyerId && lastReset?.kind === "lawyer-reset" ? lastReset : null;

  if (!gate.unlocked) {
    return (
      <IlaGateNotice
        title={isPartnerView ? "Partner's Lawyer Selection" : "My Lawyer Selection"}
        handshakeDone={gate.handshakeDone}
        caseManagerApproved={gate.caseManagerApproved}
        reason={gate.reason}
      />
    );
  }

  // Your partner chooses on their own; nothing to show until they have
  if (isPartnerView && !shownLawyer) {
    return (
      <div className="min-h-full bg-slate-100 px-5 py-6 sm:px-8" style={{ zoom: 0.9 }}>
        <div className="mx-auto max-w-3xl rounded-2xl border border-[#E7E7F2] bg-white p-8 shadow-[0_10px_25px_-5px_rgba(15,23,42,0.06)]">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#6D28D9]">
            Awaiting partner
          </p>
          <h2 className="mt-1 text-[1.3rem] font-extrabold tracking-tight text-slate-900">
            Partner&apos;s Lawyer Selection
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Your partner selects their own solicitor independently. You will be notified
            once your partner has completed this step.
          </p>
        </div>
      </div>
    );
  }

  // Choosing a solicitor follows the questionnaire. Until it is submitted
  // this page shows the My Legal Advice journey, with this step locked.
  if (!isPartnerView && !mine.submitted) {
    return <MyLegalAdviceView />;
  }

  return (
    <div
      className="min-h-full bg-slate-100 px-5 py-6 sm:px-8"
      style={{ zoom: 0.9 }}
    >
      <div className="mx-auto max-w-6xl">
        <div className="mb-6">
          {!isPartnerView && !myLawyerId && (
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#6D28D9]">Meet the legal team</p>
          )}
          <h2 className="mt-1 text-[1.6rem] font-extrabold tracking-tight text-slate-900">
            {isPartnerView
              ? "Partner's Lawyer Selection"
              : myLawyerId
                ? "My Lawyer Selection"
                : "Choose Your Independent Solicitor"}
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-slate-500">
            {isPartnerView
              ? "The independent solicitor your partner has instructed. This is read-only; only they can change it."
              : myLawyerId
                ? "Your independent solicitor. Write to them below whenever you need to."
                : "Choose the SRA-regulated solicitor who will give you independent legal advice. You and your partner must each instruct a solicitor from a different firm. View a solicitor's profile, or Connect to choose them and introduce yourself in one step. Your choice is final."}
          </p>
        </div>

        {reopened && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-sm leading-relaxed text-amber-900">
            <p className="font-semibold">Your case manager has reopened your solicitor selection.</p>
            <p className="mt-1">
              {reopened.previousLawyerName ? `${reopened.previousLawyerName} is no longer acting for you. ` : ""}
              Please choose your independent solicitor again.
            </p>
            {reopened.reason && <p className="mt-2 text-amber-800">Reason: {reopened.reason}</p>}
          </div>
        )}

        {chosenAlready ? (
          <div className="h-56 animate-pulse rounded-2xl border border-[#E7E7F2] bg-white" />
        ) : loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="animate-pulse overflow-hidden rounded-[22px] border border-[#E7E7F2] bg-white">
                <div className="flex justify-center bg-slate-100 pb-5 pt-7">
                  <div className="h-28 w-28 rounded-[18px] bg-slate-200" />
                </div>
                <div className="space-y-2 p-5">
                  <div className="h-4 w-32 rounded bg-slate-200" />
                  <div className="h-3 w-40 rounded bg-slate-100" />
                  <div className="mt-4 h-12 rounded-xl bg-slate-100" />
                  <div className="mt-4 h-10 rounded-[12px] bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleLawyers.length === 0 ? (
          <div className="rounded-2xl border border-[#E7E7F2] bg-white p-10 text-center text-sm text-slate-500">
            No solicitors are listed yet. Your case manager will add them
            shortly.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visibleLawyers.map((lawyer) => (
              <LawyerCard
                key={lawyer._id}
                caseId={caseId}
                lawyer={lawyer}
                selected={shownLawyer?._id === lawyer._id}
                selectedLabel={isPartnerView ? "Partner's solicitor" : "Your solicitor"}
                readOnly={isPartnerView}
                block={isPartnerView ? null : blockReason(lawyer)}
                onConnect={() => setChoosing(lawyer)}
                saving={saving}
              />
            ))}
          </div>
        )}
      </div>

      {!isPartnerView && (
        <ChooseLawyerModal
          caseId={caseId}
          lawyer={choosing}
          saving={saving}
          onClose={() => setChoosing(null)}
          onConfirm={choose}
        />
      )}
    </div>
  );
}
