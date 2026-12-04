"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import Axios from "@/lib/ApiConfig";
import { getErrorMessage } from "@/lib/api/http-error";
import { showSavedToast } from "@/lib/save-toast";
import { AppDispatch, RootState } from "@/store/store";
import { getCasesDetails } from "@/store/asyncThunk/casesThunk";
import { FIRST_STEP_SLUG, getStep } from "./steps";
import { isCasePaid } from "@/lib/casePayment";
import { SERVICE_SELECTOR_HREF } from "@/components/ServiceStatus";
import { useEditingPartnerForm } from "./EditingPartnerContext";
import { useEnsureCaseId } from "@/hooks/useEnsureCaseId";
import {
  endUserTypeOnCase,
  otherSectionName,
  ownSectionName,
} from "@/lib/caseSections";
import type { QuestionnaireStepSlug } from "@/types/questionnaire/steps";
import type { Options } from "@/types/questionnaire/use-questionnaire";

export function useQuestionnaire({ step, source = "own", onLoad }: Options) {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);
  const caseId = useSelector((state: RootState) => state.auth.caseId);
  const cases = useSelector((state: RootState) => state.cases);

  // Choosing a service and paying for it are the owner's to do -- both screens
  // are read-only for the invited partner, so only the owner is sent to them.
  const isCaseOwner =
    user?.endUserType === "user1" ||
    Boolean(
      user?._id &&
      cases.owner?._id &&
      String(cases.owner._id) === String(user._id),
    );

  const stepInfo = getStep(step);
  // The invited partner's own answers live in `partnerInformation`; the
  // owner's in `myInformation`. Resolved centrally so every screen agrees.
  const isInvitedPartner = user?.endUserType === "user2";

  // The `partner-…` pages show this same form on the other partner's answers
  // for the partner who sent the case back for changes.
  const editingPartner = useEditingPartnerForm() && source === "own";

  const ensureCaseId = useEnsureCaseId();

  const sectionName =
    source === "own" && !editingPartner
      ? ownSectionName(user?.endUserType)
      : otherSectionName(user?.endUserType);

  const [isLoading, setIsLoading] = useState(Boolean(caseId && user?.endUserType));
  const [isSaving, setIsSaving] = useState(false);

  const handleLoaded = useEffectEvent((section: Record<string, any>) =>
    onLoad(section),
  );

  // Before payment either partner may pay, and whoever does becomes Partner 1
  // -- possibly from another device while this one still holds the old case.
  // Loading the case fresh corrects this user's side (authSlice), and with it
  // the section below, so the form opens on their own answers.
  const casePaid = isCasePaid(cases);
  useEffect(() => {
    if (caseId && !casePaid) dispatch(getCasesDetails(caseId));
  }, [caseId, casePaid, dispatch]);

  useEffect(() => {
    if (!caseId || !user?.endUserType) return;
    let cancelled = false;

    Axios.get(`/cases/${caseId}/section/${sectionName}`)
      .then(({ data }) => {
        if (!cancelled) handleLoaded(data?.data ?? {});
      })
      .catch((error) => {
        if (!cancelled) {
          toast.error(getErrorMessage(error, "Couldn't load the saved answers."));
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [caseId, sectionName, user?.endUserType]);

  // Saves the step, refreshes the sidebar status and moves to the next form
  const save = async (payload: unknown) => {
    // The `partner-` steps write to `partnerInformation`, which is the invited
    // partner's own section -- so that is the prefix THEY save through.
    // Editing the other partner's answers flips which section is written to.
    const writesPartnerSection = isInvitedPartner !== editingPartner;
    const apiStep = writesPartnerSection
      ? `partner-${stepInfo.apiStep}`
      : stepInfo.apiStep;

    try {
      setIsSaving(true);
      // The first form can be filled in before an agreement is chosen, so the
      // case is started here if the client hasn't got one yet.
      const activeCaseId = await ensureCaseId();

      // The partner may have paid since this form opened, which can swap who
      // is Partner 1. Check this user's side on the case as the server has it
      // now, so the answers never land in the other partner's section.
      if (!casePaid) {
        const latest = await dispatch(getCasesDetails(activeCaseId))
          .unwrap()
          .catch(() => null);
        const side = endUserTypeOnCase(latest, user?._id);
        if (side && (side === "user2") !== isInvitedPartner) {
          toast.info(
            "Your partner has just paid for your agreement, so your case has been updated. Your saved answers have been reloaded. Please check them and save again.",
          );
          setIsSaving(false);
          return;
        }
      }

      await Axios.post(`/cases/${activeCaseId}/questionnaire/${apiStep}`, payload);

      // Awaited, so what happens next is decided on the case as the server has
      // it -- a payment made in another tab is not missed, and a stale store
      // cannot send someone to a screen they are already past.
      const fresh = await dispatch(getCasesDetails(activeCaseId))
        .unwrap()
        .catch(() => null);
      const caseNow = fresh ?? cases;

      // Resolved before the toast is raised, because the toast's countdown is
      // what performs the navigation -- so the destination has to be known by
      // the time it is shown, and it names itself on the toast's second line.
      let next: { href: string; label: string } | null = null;

      if (stepInfo.slug === FIRST_STEP_SLUG && !isCasePaid(caseNow)) {
        // The first form is the only one open before the case is paid for, so
        // finishing it leads to the service selector, where the client picks or
        // confirms their agreement and goes on to pay, rather than to a form
        // that is still locked. Choosing and paying are the owner's to do, so
        // the invited partner goes back to their dashboard instead.
        next = isCaseOwner
          ? { href: SERVICE_SELECTOR_HREF, label: "your agreement options" }
          : { href: "/dashboard", label: "your dashboard" };
      } else if (stepInfo.nextPath && stepInfo.nextTitle) {
        // Stay on the partner's pages while editing their answers
        const isQuestionnairePath = stepInfo.nextPath !== "/dashboard/joint-assets";
        next = {
          href:
            editingPartner && isQuestionnairePath
              ? stepInfo.nextPath.replace("/dashboard/", "/dashboard/partner-")
              : stepInfo.nextPath,
          label: stepInfo.nextTitle,
        };
      }

      // The last step has no next form, so stay on the page -- one line only,
      // with the save button released again since nothing follows.
      if (!next) {
        showSavedToast({ title: `${stepInfo.title} saved.`, description: null });
        setIsSaving(false);
        return;
      }

      // Held in a `const` so the closure below keeps the non-null narrowing.
      const destination = next;

      // Saving is deliberately left on until the toast closes and the next
      // form opens, so the same answers cannot be posted twice while the
      // countdown is still running.
      showSavedToast({
        title: `${stepInfo.title} saved.`,
        description: `Moving to ${destination.label}...`,
        onClose: () => router.push(destination.href),
      });
    } catch (error) {
      toast.error(
        getErrorMessage(error, `Couldn't save ${stepInfo.title.toLowerCase()}.`),
      );
      setIsSaving(false);
    }
  };

  return { isLoading, isSaving, save, stepInfo };
}