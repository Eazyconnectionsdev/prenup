"use client";

import Image from "next/image";
import { Check, Scale } from "lucide-react";
import LawyerPhoto from "@/components/ila/LawyerPhoto";
import { asLawyer, lawyerFirmName, lawyerInitials } from "@/lib/ila";
import type { LawyerOption, PreQuestionnaireSlot } from "@/types/dashboard/lawyer-selection";

type Member = {
  key: string;
  /** Whose solicitor this is. */
  whose: string;
  lawyer: LawyerOption | null;
};

function Avatar({ name, src }: { name: string; src?: string | null }) {
  if (src) {
    return (
      <Image
        src={src}
        alt={`Photo of ${name}`}
        width={52}
        height={52}
        unoptimized
        className="h-[52px] w-[52px] flex-shrink-0 rounded-full object-cover"
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className="flex h-[52px] w-[52px] flex-shrink-0 items-center justify-center rounded-full bg-[#EDE9FE] text-sm font-semibold text-[#5B3FD9]"
    >
      {lawyerInitials(name)}
    </div>
  );
}

/** One short line about the solicitor: their experience, or what they do. */
function lawyerDetail(lawyer: LawyerOption): string {
  const years = (n?: number | null) => (typeof n === "number" && n > 0 ? n : null);
  const family = years(lawyer.familyLawExperienceYears);
  const total = years(lawyer.totalExperienceYears);
  if (family) return `${family} year${family === 1 ? "" : "s"}' family law experience`;
  if (total) return `${total} year${total === 1 ? "" : "s"}' experience`;
  const specialisms = (lawyer.specialisations ?? []).filter(Boolean);
  if (specialisms.length) return specialisms.slice(0, 2).join(" · ");
  return "";
}

/**
 * The two independent solicitors on the case -- the one this user chose and
 * the one their partner chose -- with their photo and a line about each.
 * A side that has not chosen yet says so.
 */
export default function LegalTeamCard({
  caseId,
  myPre,
  partnerPre,
}: {
  caseId?: string | null;
  myPre?: PreQuestionnaireSlot;
  partnerPre?: PreQuestionnaireSlot;
}) {
  const members: Member[] = [
    { key: "mine", whose: "Your solicitor", lawyer: asLawyer(myPre?.selectedLawyer) },
    {
      key: "partner",
      whose: "Your partner's solicitor",
      lawyer: asLawyer(partnerPre?.selectedLawyer),
    },
  ];

  const allChosen = members.every((m) => m.lawyer);

  return (
    <section
      aria-label="Your legal team"
      className="w-full rounded-2xl border border-[#EDEDF5] bg-white p-5 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EDE9FE] text-[#5B3FD9]"
          >
            <Scale className="h-4 w-4" strokeWidth={1.8} />
          </span>
          <h3 className="text-base font-bold tracking-tight text-[#1E1B3C]">
            Your Legal Team
          </h3>
        </div>
        {allChosen && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-medium text-[#16A34A]">
            <Check className="h-3 w-3" aria-hidden="true" />
            Complete
          </span>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-3">
        {members.map((member) => {
          const lawyer = member.lawyer;

          if (!lawyer) {
            return (
              <div
                key={member.key}
                className="flex items-center gap-3 rounded-xl border border-dashed border-[#E4E1F5] p-3"
              >
                <div
                  aria-hidden="true"
                  className="h-[52px] w-[52px] flex-shrink-0 rounded-full border border-dashed border-[#DDD6FE] bg-[#FAF9FF]"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-[#6D28D9]">
                    {member.whose}
                  </p>
                  <p className="truncate text-sm text-[#8A8AA0]">Not selected yet</p>
                </div>
                <span className="flex-shrink-0 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
                  Awaiting
                </span>
              </div>
            );
          }

          const firm = lawyerFirmName(lawyer);
          const role = lawyer.jobTitle?.trim() || "Solicitor";
          const detail = lawyerDetail(lawyer);

          return (
            <div
              key={member.key}
              className="flex items-center gap-3 rounded-xl bg-[#F8F7FF] p-3"
            >
              {caseId && lawyer.photoKey ? (
                <LawyerPhoto
                  caseId={caseId}
                  lawyer={lawyer}
                  className="h-[52px] w-[52px] flex-shrink-0 rounded-full"
                  initialsClassName="text-sm"
                />
              ) : (
                <Avatar name={lawyer.name} src={lawyer.avatarUrl} />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[#6D28D9]">
                  {member.whose}
                </p>
                <p className="truncate text-sm font-bold text-[#1E1B3C]">
                  {lawyer.name}
                </p>
                <p className="truncate text-xs text-[#6B6B80]">
                  {role}
                  {firm ? ` · ${firm}` : ""}
                </p>
                {detail && (
                  <p className="truncate text-xs text-[#8A8AA0]">{detail}</p>
                )}
              </div>
              <span className="flex-shrink-0 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
                Selected
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
