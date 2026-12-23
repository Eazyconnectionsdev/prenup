"use client";

import type { ReviewTimelineItem } from "@/types/store/cases-slice";

/**
 * "Notes & Comments": every note the two partners have sent each other during
 * the handshake, grouped by partner (P1 first, then P2) rather than as a chat.
 *
 * The notes live on `approval.reviewTimeline`: a request for changes records
 * its reason, and sending the changes back records the note that travels with
 * them. `approval.disapprovalReason` only ever holds the latest one, which is
 * why the history is read from the timeline instead.
 */

/** "18 Dec 2026 · 15:19" */
const when = (timestamp: string) => {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  const day = date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const time = date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${day} · ${time}`;
};

function PartyNotes({
  label,
  notes,
  emptyText,
  highlightLatest,
}: {
  label: string;
  notes: ReviewTimelineItem[];
  emptyText: string;
  highlightLatest: boolean;
}) {
  return (
    <section className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-bold text-[#1E1B3C]">{label}</h4>
        {notes.length === 0 ? (
          <span className="text-xs font-medium text-[#8A8AA0]">
            Awaiting response
          </span>
        ) : (
          notes.length === 1 && (
            <span className="text-xs font-medium text-[#8A8AA0]">
              {when(notes[0].timestamp)}
            </span>
          )
        )}
      </div>

      {notes.length === 0 ? (
        <p className="mt-3 rounded-lg border border-dashed border-[#D9D9E6] px-4 py-3 text-center text-sm text-[#8A8AA0]">
          {emptyText}
        </p>
      ) : (
        <ul className="mt-2 space-y-3">
          {notes.map((entry, i) => {
            const isLatest = i === notes.length - 1;
            return (
              <li key={`${entry.timestamp}-${i}`}>
                {notes.length > 1 && (
                  <div className="flex items-center justify-end gap-2">
                    {highlightLatest && isLatest && (
                      <span className="rounded-md bg-[#FEF3C7] px-1.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
                        Needs your review
                      </span>
                    )}
                    <span className="text-xs font-medium text-[#8A8AA0]">
                      {when(entry.timestamp)}
                    </span>
                  </div>
                )}
                {notes.length === 1 && highlightLatest && (
                  <span className="mb-1 inline-block rounded-md bg-[#FEF3C7] px-1.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
                    Needs your review
                  </span>
                )}
                <p className="whitespace-pre-line px-3 text-sm leading-relaxed text-[#1E1B3C]">
                  {entry.notes}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function PartnerMessageThread({
  timeline,
  fallback = null,
  isOwner,
  highlight = false,
}: {
  timeline?: ReviewTimelineItem[] | null;
  /**
   * The one note to show when the timeline carries none: cases that ran
   * before the notes were recorded there still hold the latest on
   * `approval.disapprovalReason`.
   */
  fallback?: ReviewTimelineItem | null;
  /** True when the signed-in user is the primary applicant (P1). */
  isOwner: boolean;
  /** Draws attention to the card while the partner's latest note is mine to act on. */
  highlight?: boolean;
}) {
  const recorded = (timeline ?? []).filter((entry) => entry.notes?.trim());
  const messages =
    recorded.length > 0 ? recorded : fallback?.notes?.trim() ? [fallback] : [];

  // Nothing has been said yet: no card until the handshake carries a note.
  if (messages.length === 0) return null;

  const p1Notes = messages.filter((entry) => entry.actorRole !== "SECONDARY");
  const p2Notes = messages.filter((entry) => entry.actorRole === "SECONDARY");
  // "Needs your review" sits on the partner's note only when it is the latest.
  const latestFromP2 = messages[messages.length - 1]?.actorRole === "SECONDARY";

  return (
    <div
      className={`rounded-2xl border bg-white p-5 shadow-sm ${
        highlight ? "border-[#FDE68A] ring-2 ring-[#FEF3C7]" : "border-[#E7E7F2]"
      }`}
    >
      <div className="border-b border-[#F1F1F6] pb-3">
        <h3 className="text-sm font-bold text-[#1E1B3C]">Notes &amp; Comments</h3>
        <p className="mt-0.5 text-xs text-[#6B6B80]">
          See the notes shared between you and your partner about requested
          changes.
        </p>
      </div>

      <div className="mt-4 max-h-96 divide-y divide-[#F1F1F6] overflow-y-auto pr-1">
        <PartyNotes
          label={isOwner ? "P1 – You" : "P1 – Your Partner"}
          notes={p1Notes}
          emptyText={isOwner ? "You haven't added any notes yet." : "No notes from your partner yet."}
          highlightLatest={highlight && !isOwner && !latestFromP2}
        />
        <PartyNotes
          label={isOwner ? "P2 – Your Partner" : "P2 – You"}
          notes={p2Notes}
          emptyText={isOwner ? "No notes from your partner yet." : "You haven't added any notes yet."}
          highlightLatest={highlight && isOwner && latestFromP2}
        />
      </div>
    </div>
  );
}
