"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import Axios from "@/lib/ApiConfig";
import { getErrorMessage } from "@/lib/api/http-error";
import { useIlaStage } from "@/lib/useIlaStage";
import { asLawyer, lawyerFirmId } from "@/lib/ila";
import type { LawyerOption } from "@/types/dashboard/lawyer-selection";

/** Why a solicitor can't be chosen, or null when they can. */
export type BlockReason = "partner" | "partnersFirm" | "unavailable" | null;

export const BLOCK_LABELS: Record<Exclude<BlockReason, null>, { button: string; title: string }> = {
  partner: {
    button: "Chosen by your partner",
    title: "Your partner has chosen this solicitor",
  },
  partnersFirm: {
    button: "Same firm as your partner's solicitor",
    title: "Your partner's solicitor is at this firm. You need a solicitor from a different firm.",
  },
  unavailable: {
    button: "Unavailable",
    title: "Not currently accepting new clients",
  },
};

/**
 * Everything the lawyer list and a lawyer's profile page share: the list of
 * solicitors, who each partner has chosen, which solicitors are blocked and
 * why, and the one-step "choose and introduce yourself" action.
 */
export function useLawyerChoice() {
  const stage = useIlaStage();
  const { caseId, gate, mine, partner, reload } = stage;

  // null until the list has come back, so "loading" needs no separate state
  const [lawyers, setLawyers] = useState<LawyerOption[] | null>(null);
  const [saving, setSaving] = useState(false);
  // The solicitor whose "choose and introduce yourself" dialog is open
  const [choosing, setChoosing] = useState<LawyerOption | null>(null);

  const loading = Boolean(caseId) && gate.unlocked && lawyers === null;

  useEffect(() => {
    if (!caseId || !gate.unlocked) return;
    let cancelled = false;

    const load = async () => {
      try {
        const { data } = await Axios.get(`/cases/${caseId}/lawyers`);
        if (cancelled) return;
        setLawyers(Array.isArray(data?.lawyers) ? data.lawyers : []);
      } catch (error) {
        if (cancelled) return;
        setLawyers([]);
        toast.error(getErrorMessage(error, "Failed to load the list of solicitors."));
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [caseId, gate.unlocked]);

  // Populated by the case; an unpopulated id is looked up in the list.
  const myLawyerId =
    typeof mine.selectedLawyer === "string" ? mine.selectedLawyer : (mine.selectedLawyer?._id ?? null);
  const listedMine = (lawyers ?? []).find((l) => l._id === myLawyerId);
  // The list carries the full profile; the case's copy is enough meanwhile.
  const myLawyer = listedMine ?? asLawyer(mine.selectedLawyer) ?? null;

  const partnerLawyerId =
    asLawyer(partner.selectedLawyer)?._id ??
    (typeof partner.selectedLawyer === "string" ? partner.selectedLawyer : null);
  const partnerLawyer =
    (lawyers ?? []).find((l) => l._id === partnerLawyerId) ?? asLawyer(partner.selectedLawyer) ?? null;

  // The firm of the partner's solicitor, from the populated choice or the list.
  const partnerFirmId = useMemo(() => {
    const fromChoice = lawyerFirmId(asLawyer(partner.selectedLawyer));
    if (fromChoice || !partnerLawyerId) return fromChoice;
    return lawyerFirmId((lawyers ?? []).find((l) => l._id === partnerLawyerId));
  }, [partner.selectedLawyer, partnerLawyerId, lawyers]);

  const visibleLawyers = useMemo(() => (lawyers ?? []).filter((l) => l.status !== "archived"), [lawyers]);

  const blockReason = (lawyer: LawyerOption): BlockReason => {
    if (partnerLawyerId === lawyer._id) return "partner";
    // Advice must come from a different firm to the partner's solicitor.
    if (partnerFirmId && lawyerFirmId(lawyer) === partnerFirmId) return "partnersFirm";
    if (lawyer.status && lawyer.status !== "available") return "unavailable";
    return null;
  };

  // One step: the choice and the (optional) introduction go together, and the
  // API puts the introduction in the email that tells the lawyer they were chosen.
  const choose = async (lawyer: LawyerOption, message: string) => {
    if (!caseId) return false;
    try {
      setSaving(true);
      const { data } = await Axios.post(`/cases/${caseId}/select-lawyer`, {
        lawyerId: lawyer._id,
        ...(message ? { message } : {}),
      });
      if (data?.messageSent === false) {
        toast.warning(
          `${lawyer.name} is now your solicitor, but your message couldn't be emailed. Please contact them using the details in your confirmation email.`,
        );
      } else {
        toast.success(
          message
            ? `${lawyer.name} is now your independent solicitor. Your message is on its way to them.`
            : `${lawyer.name} is now your independent solicitor. We have let them know.`,
        );
      }
      setChoosing(null);
      reload();
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to save your choice."));
      // Refused because a choice was already made (another tab): show it.
      setChoosing(null);
      reload();
      return false;
    } finally {
      setSaving(false);
    }
  };

  return {
    ...stage,
    lawyers,
    loading,
    visibleLawyers,
    myLawyerId,
    myLawyer,
    partnerLawyerId,
    partnerLawyer,
    blockReason,
    saving,
    choosing,
    setChoosing,
    choose,
  };
}
