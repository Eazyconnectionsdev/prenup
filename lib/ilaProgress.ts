/**
 * Where one partner is in the independent legal advice steps, worked out from
 * their pre-lawyer slot. Shared by the dashboard and the My Legal Advice page,
 * so both always show the same state.
 */

/** Where partners write to the Case Management team about these steps. */
export const CASE_MANAGER_SUPPORT_EMAIL = "support@letsprenup.com";

export type QuestionnaireState = "not_started" | "in_progress" | "submitted";
export type SolicitorState = "locked" | "open" | "chosen";

export type IlaProgress = {
  questionnaire: QuestionnaireState;
  solicitor: SolicitorState;
  /** Both steps done. */
  complete: boolean;
  /** Anything at all done or started. */
  started: boolean;
  submittedAt: string | null;
};

type Slot = Record<string, any> | null | undefined;

function hasAnswers(responses: unknown): boolean {
  return Boolean(
    responses &&
      typeof responses === "object" &&
      Object.keys(responses as object).length > 0,
  );
}

export function ilaProgress(slot: Slot): IlaProgress {
  const submitted = Boolean(slot?.submitted);
  const chosen = Boolean(slot?.selectedLawyer);
  // The other partner's answers are withheld by the server, which then says
  // only whether they have started (`started`).
  const begun =
    submitted ||
    Boolean(slot?.started) ||
    Boolean(slot?.draftSavedAt) ||
    hasAnswers(slot?.responses);

  const questionnaire: QuestionnaireState = submitted
    ? "submitted"
    : begun
      ? "in_progress"
      : "not_started";
  const solicitor: SolicitorState = chosen
    ? "chosen"
    : submitted
      ? "open"
      : "locked";

  return {
    questionnaire,
    solicitor,
    complete: submitted && chosen,
    started: begun || chosen,
    submittedAt: (slot?.submittedAt as string | null | undefined) ?? null,
  };
}

/** "23 Dec 2026, 14:05" -- for "Submitted on ...". */
export function formatIlaDate(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
