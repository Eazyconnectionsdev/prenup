"use client";

import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  Building2,
  Check,
  ExternalLink,
  Gavel,
  HeartHandshake,
  Languages,
  Lock,
  MessagesSquare,
  Phone,
  Video,
  Users,
} from "lucide-react";
import IlaGateNotice from "@/components/ila/IlaGateNotice";
import ChooseLawyerModal from "@/components/ila/ChooseLawyerModal";
import LawyerClientContact from "@/components/ila/LawyerClientContact";
import LawyerPhoto from "@/components/ila/LawyerPhoto";
import { BLOCK_LABELS, useLawyerChoice } from "@/components/ila/useLawyerChoice";
import { describeConsultation, describeFee } from "@/lib/lawyerFees";
import { lawyerFirmName } from "@/lib/ila";

const METHOD_ICONS: Record<string, typeof Video> = {
  Video,
  Telephone: Phone,
  "In-person": Users,
};

function websiteHref(url: string) {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

/** A solicitor's full profile, with "Connect" to choose them. */
export default function LawyerProfileView({ lawyerId }: { lawyerId: string }) {
  const {
    caseId,
    gate,
    mine,
    lawyers,
    loading,
    myLawyerId,
    partnerLawyerId,
    blockReason,
    saving,
    choosing,
    setChoosing,
    choose,
  } = useLawyerChoice();

  if (!gate.unlocked) {
    return (
      <IlaGateNotice
        title="Solicitor profile"
        handshakeDone={gate.handshakeDone}
        caseManagerApproved={gate.caseManagerApproved}
        reason={gate.reason}
      />
    );
  }

  const lawyer = (lawyers ?? []).find((l) => l._id === lawyerId && l.status !== "archived") ?? null;

  const back = (
    <Link
      href="/dashboard/lawyer-selection"
      className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-indigo-700"
    >
      <ArrowLeft className="h-4 w-4" />
      All solicitors
    </Link>
  );

  if (loading || !lawyers) {
    return (
      <div className="min-h-full bg-slate-100 px-5 py-6 sm:px-8" style={{ zoom: 0.9 }}>
        <div className="mx-auto max-w-5xl space-y-5">
          {back}
          <div className="h-64 animate-pulse rounded-[26px] border border-[#E7E7F2] bg-white" />
          <div className="h-48 animate-pulse rounded-2xl border border-[#E7E7F2] bg-white" />
        </div>
      </div>
    );
  }

  if (!lawyer) {
    return (
      <div className="min-h-full bg-slate-100 px-5 py-6 sm:px-8" style={{ zoom: 0.9 }}>
        <div className="mx-auto max-w-3xl space-y-5">
          {back}
          <div className="rounded-2xl border border-[#E7E7F2] bg-white p-10 text-center text-sm text-slate-500">
            This solicitor is no longer listed.
          </div>
        </div>
      </div>
    );
  }

  const firm = lawyerFirmName(lawyer);
  const fee = describeFee(lawyer);
  const consultation = describeConsultation(lawyer);
  const isMine = myLawyerId === lawyer._id;
  const isPartners = partnerLawyerId === lawyer._id;
  const block = blockReason(lawyer);
  // Connect only for someone who may still choose, once their questionnaire is in.
  const canConnect = !myLawyerId && mine.submitted && !block;

  const stats = [
    { label: "Years in law", value: lawyer.totalExperienceYears, icon: Gavel },
    { label: "Years in family law", value: lawyer.familyLawExperienceYears, icon: HeartHandshake },
    { label: "Years on prenups & postnups", value: lawyer.prenupExperienceYears, icon: Briefcase },
  ].filter((s) => typeof s.value === "number");

  const action = isMine ? (
    <span className="inline-flex items-center gap-2 rounded-[12px] bg-emerald-50 px-5 py-3 text-sm font-semibold text-emerald-700 ring-1 ring-emerald-200">
      <Check className="h-4 w-4" strokeWidth={3} />
      Your solicitor
    </span>
  ) : isPartners ? (
    <span className="inline-flex items-center gap-2 rounded-[12px] bg-slate-100 px-5 py-3 text-sm font-semibold text-slate-600">
      <Lock className="h-4 w-4" />
      Your partner&apos;s solicitor
    </span>
  ) : canConnect ? (
    <button
      type="button"
      onClick={() => setChoosing(lawyer)}
      disabled={saving}
      className="inline-flex cursor-pointer items-center gap-2 rounded-[12px] bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-600/25 transition hover:from-indigo-700 hover:to-violet-700 disabled:opacity-50"
    >
      <MessagesSquare className="h-4 w-4" />
      Connect with {lawyer.name.split(/\s+/)[0]}
    </button>
  ) : block ? (
    <span
      title={BLOCK_LABELS[block].title}
      className="inline-flex items-center gap-2 rounded-[12px] bg-slate-100 px-5 py-3 text-sm font-semibold text-slate-500"
    >
      <Lock className="h-4 w-4" />
      {BLOCK_LABELS[block].button}
    </span>
  ) : null;

  return (
    <div className="min-h-full bg-slate-100 px-5 py-6 sm:px-8" style={{ zoom: 0.9 }}>
      <div className="mx-auto max-w-5xl space-y-5">
        {back}

        {/* Hero */}
        <section className="overflow-hidden rounded-[26px] border border-[#E7E7F2] bg-white shadow-[0_16px_40px_-18px_rgba(15,23,42,0.25)]">
          <div className="h-28 bg-gradient-to-r from-indigo-100 via-violet-50 to-sky-100" />
          <div className="-mt-16 flex flex-col gap-5 px-6 pb-6 sm:flex-row sm:items-end sm:px-8">
            <div className="w-fit rounded-[26px] bg-white p-2 shadow-[0_14px_30px_-12px_rgba(15,23,42,0.4)]">
              <LawyerPhoto caseId={caseId} lawyer={lawyer} className="h-36 w-36 rounded-[20px]" initialsClassName="text-4xl" />
            </div>
            <div className="min-w-0 flex-1 sm:pb-1">
              <h1 className="flex items-center gap-2 text-[1.75rem] font-extrabold tracking-tight text-[#1E1B3C]">
                <span className="truncate">{lawyer.name}</span>
                {lawyer.verified && <BadgeCheck className="h-6 w-6 shrink-0 text-[#6D28D9]" aria-label="Verified solicitor" />}
              </h1>
              {lawyer.jobTitle && <p className="text-[0.95rem] text-slate-500">{lawyer.jobTitle}</p>}
              {firm && (
                <p className="mt-1 flex items-center gap-1.5 text-[0.95rem] font-medium text-[#5B5B75]">
                  <Building2 className="h-4 w-4 shrink-0" />
                  {firm}
                </p>
              )}
              {lawyer.verified && (
                <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  <BadgeCheck className="h-3 w-3" />
                  Verified solicitor
                </span>
              )}
            </div>
            <div className="sm:pb-1">{action}</div>
          </div>

          {stats.length > 0 && (
            <div className="grid grid-cols-1 border-t border-[#E7E7F2] sm:grid-cols-3">
              {stats.map(({ label, value, icon: Icon }) => (
                <div key={label} className="flex items-center gap-3 px-6 py-4 sm:px-8 [&:not(:first-child)]:border-t sm:[&:not(:first-child)]:border-l sm:[&:not(:first-child)]:border-t-0 border-[#E7E7F2]">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-xl font-extrabold text-slate-900">{value}+</span>
                    <span className="block text-xs text-slate-500">{label}</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
          {/* About */}
          <div className="space-y-5">
            <section className="rounded-2xl border border-[#E7E7F2] bg-white p-6">
              <h2 className="text-base font-bold text-slate-900">About {lawyer.name.split(/\s+/)[0]}</h2>
              <p className="mt-2 whitespace-pre-line text-[0.92rem] leading-relaxed text-slate-600">
                {lawyer.biography?.trim() || "This solicitor has not added a biography yet."}
              </p>
              {lawyer.profileLink && (
                <a
                  href={websiteHref(lawyer.profileLink)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:underline"
                >
                  Profile on the firm&apos;s website
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </section>

            {(lawyer.specialisations?.length ?? 0) > 0 && (
              <section className="rounded-2xl border border-[#E7E7F2] bg-white p-6">
                <h2 className="text-base font-bold text-slate-900">Areas of specialisation</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {lawyer.specialisations!.map((s) => (
                    <span key={s} className="rounded-full bg-indigo-50 px-3 py-1 text-[0.8rem] font-medium text-indigo-700 ring-1 ring-indigo-100">
                      {s}
                    </span>
                  ))}
                </div>
              </section>
            )}

            <section className="grid gap-5 sm:grid-cols-2">
              {lawyer.languages && (
                <div className="rounded-2xl border border-[#E7E7F2] bg-white p-6">
                  <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <Languages className="h-4 w-4 text-indigo-600" />
                    Languages
                  </h2>
                  <p className="mt-2 whitespace-pre-line text-[0.9rem] text-slate-600">{lawyer.languages}</p>
                </div>
              )}
              {(lawyer.consultationMethods?.length ?? 0) > 0 && (
                <div className="rounded-2xl border border-[#E7E7F2] bg-white p-6">
                  <h2 className="text-base font-bold text-slate-900">Consultations by</h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {lawyer.consultationMethods!.map((m) => {
                      const Icon = METHOD_ICONS[m] ?? MessagesSquare;
                      return (
                        <span key={m} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-50 px-3 py-1.5 text-[0.85rem] font-medium text-slate-700 ring-1 ring-slate-200">
                          <Icon className="h-4 w-4 text-indigo-600" />
                          {m}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {isMine && <LawyerClientContact lawyer={lawyer} />}
          </div>

          {/* Fees */}
          <aside className="h-fit space-y-4 rounded-2xl border border-[#E7E7F2] bg-white p-6 lg:sticky lg:top-4">
            <h2 className="text-base font-bold text-slate-900">Fees</h2>
            <div className="rounded-xl bg-gradient-to-br from-indigo-50 to-violet-50 p-4 ring-1 ring-indigo-100">
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                {lawyer.feeBasis === "fixed" ? "Legal advice (fixed fee)" : "Legal advice"}
              </p>
              {fee ? (
                <>
                  <p className="mt-1 text-2xl font-extrabold text-slate-900">
                    {fee.amount} <span className="text-sm font-medium text-slate-500">{fee.basis}</span>
                  </p>
                  <p className={`text-sm font-semibold ${fee.vatLabel === "VAT to be confirmed" ? "text-amber-700" : "text-indigo-700"}`}>
                    {fee.vatLabel}
                  </p>
                  <p className="text-xs text-slate-500">{fee.detail}</p>
                </>
              ) : (
                <p className="mt-1 text-sm font-semibold text-slate-800">{lawyer.priceText || "Fee on request"}</p>
              )}
            </div>
            {consultation && (
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-slate-500">Initial consultation</span>
                <span className="text-right font-semibold text-slate-800">{consultation}</span>
              </div>
            )}
            {lawyer.additionalFeeInfo && (
              <p className="whitespace-pre-line rounded-xl bg-slate-50 p-3 text-[0.82rem] leading-relaxed text-slate-600 ring-1 ring-slate-100">
                {lawyer.additionalFeeInfo}
              </p>
            )}
            <p className="text-[0.75rem] leading-relaxed text-slate-500">
              Legal advice fees are payable directly to your selected solicitor. They are not collected by Let&apos;s Prenup.
            </p>
            {action && <div className="pt-1 [&>*]:w-full [&>*]:justify-center">{action}</div>}
          </aside>
        </div>
      </div>

      <ChooseLawyerModal
        caseId={caseId}
        lawyer={choosing}
        saving={saving}
        onClose={() => setChoosing(null)}
        onConfirm={choose}
      />
    </div>
  );
}
