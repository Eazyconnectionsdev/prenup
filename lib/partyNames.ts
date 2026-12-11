// The two people on a case, by name. P1 is the case owner and P2 the invited
// partner; their answers live in myInformation / partnerInformation
// respectively (the backend swaps both together if the roles change).
//
// Screens show only the name: no "(Partner 1)" / "(P2)" tag. The side label is
// a last resort for a case that has no name for that person at all yet.

export type PartySide = "P1" | "P2";

const joinName = (p: any): string =>
  p && typeof p === "object"
    ? [p.firstName, p.middleName, p.lastName]
        .map((s) => (typeof s === "string" ? s.trim() : ""))
        .filter(Boolean)
        .join(" ")
    : "";

/**
 * A partner's name from a case (the Redux `cases` state, or a case fetched
 * from GET /cases/:id). Prefers the legal name they entered in Personal
 * Information, then their account, then the invitation, then an email.
 */
export function partyName(c: any, side: PartySide): string {
  if (!c) return side === "P1" ? "Partner 1" : "Partner 2";
  if (side === "P1") {
    return (
      joinName(c.myInformation?.personalInformation) ||
      joinName(c.owner) ||
      (typeof c.owner?.email === "string" ? c.owner.email : "") ||
      "Partner 1"
    );
  }
  return (
    joinName(c.partnerInformation?.personalInformation) ||
    joinName(c.invitedUser) ||
    joinName(c.partnerInviteDetails) ||
    (typeof c.invitedUser?.email === "string" ? c.invitedUser.email : "") ||
    (typeof c.invitedEmail === "string" ? c.invitedEmail : "") ||
    "Partner 2"
  );
}

/** The name for a stored "Partner 1" / "Partner 2" value (e.g. an inheritance recipient). */
export function partyNameForValue(c: any, value: string): string {
  if (value === "Partner 1") return partyName(c, "P1");
  if (value === "Partner 2") return partyName(c, "P2");
  return value;
}
