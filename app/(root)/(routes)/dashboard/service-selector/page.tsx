"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import type { AppDispatch, RootState } from "@/store/store";
import {
  completeOnboarding,
  getCasesDetails,
  getOnboarding,
} from "@/store/asyncThunk/casesThunk";
import { useEnsureCaseId } from "@/hooks/useEnsureCaseId";
import { setAgreementType } from "@/store/slices/casesSlice";
import { getErrorMessage } from "@/lib/getErrorMessage";
import { isCasePaid, paymentHref } from "@/lib/casePayment";
import {
  agreementTypeLabel,
  fromAgreementType,
  toAgreementType,
  type ServiceId,
} from "@/lib/agreementTypes";

export type { ServiceId };

export type ServiceSelection = {
  service: ServiceId;
  situation: string;
};

type Situation = { id: string; title: string; description: string };

type Service = {
  id: ServiceId;
  title: string;
  short: string;
  heading: string;
  subheading: string;
  question: string | null;
  situations: Situation[] | null;
  accent: string;
};

const SERVICES: Service[] = [
  {
    id: "prenup",
    title: "Prenuptial Agreement",
    short: "For couples planning to get married or enter a civil partnership.",
    heading: "Prenuptial Agreement",
    subheading: "Tell us a little more about your situation.",
    question: "What are you planning to do?",
    accent: "from-amber-400 to-orange-500",
    situations: [
      {
        id: "marriage",
        title: "Get married",
        description: "I am planning to get married.",
      },
      {
        id: "civil-partnership",
        title: "Enter a civil partnership",
        description: "I am planning to enter a civil partnership.",
      },
    ],
  },
  {
    id: "postnup",
    title: "Postnuptial Agreement",
    short: "For couples who are already married or in a civil partnership.",
    heading: "Postnuptial Agreement",
    subheading: "Tell us a little more about your situation.",
    question: "Which best describes you?",
    accent: "from-rose-400 to-pink-600",
    situations: [
      {
        id: "married",
        title: "We are married",
        description: "We are already legally married.",
      },
      {
        id: "civil-partnership",
        title: "We are in a civil partnership",
        description: "We are in a registered civil partnership.",
      },
    ],
  },
  {
    id: "cohabitation",
    title: "Cohabitation Agreement",
    short:
      "For couples who live together or plan to live together without marrying.",
    heading: "Cohabitation Agreement",
    subheading: "Tell us a little more about your living arrangements.",
    question: "Which best describes your situation?",
    accent: "from-emerald-400 to-teal-600",
    situations: [
      {
        id: "living-together",
        title: "We currently live together",
        description: "We already share a home.",
      },
      {
        id: "planning",
        title: "We are planning to live together",
        description: "We intend to share a home.",
      },
    ],
  },
];

const SETUP_HEADINGS: Record<ServiceId, { title: string; subtitle: string; section1: string }> = {
  prenup: {
    title: "Let's Set Up Your Prenuptial Agreement",
    subtitle: "Tell us a little about your plans so we can prepare the right agreement for you.",
    section1: "Ceremony Type",
  },
  postnup: {
    title: "Let's Set Up Your Postnuptial Agreement",
    subtitle: "Tell us a little about your situation so we can prepare the right agreement for you.",
    section1: "Your Relationship",
  },
  cohabitation: {
    title: "Let's Set Up Your Cohabitation Agreement",
    subtitle: "Tell us a little about your living arrangements so we can prepare the right agreement for you.",
    section1: "Living Arrangements",
  },
};

// Shown on the summary panel; the amount charged always comes from the server
// (the payment page reads it from GET /payments/cases/:id).
const SERVICE_PRICE: Record<ServiceId, string> = {
  prenup: "£499",
  postnup: "£549",
  cohabitation: "£399",
};

const SUMMARY_INCLUDES = [
  "Guided online questionnaires",
  "Professionally prepared agreement",
  "Financial disclosure process",
  "Independent legal advice",
  "Final document for review and signing",
];

const RESIDENCY = { id: "residency", label: "I reside in England or Wales." };

/** The confirmations asked for each service. */
function confirmationsFor(service: ServiceId) {
  if (service === "prenup") {
    return [
      {
        id: "ceremonyTiming",
        label:
          "My wedding or ceremony is more than 28 days away, and there is sufficient time to complete the prenuptial agreement process before the date.",
      },
      RESIDENCY,
    ];
  }
  return [RESIDENCY];
}

function ServiceIcon({ id }: { id: ServiceId }) {
  const common = "h-5 w-5 text-white";
  if (id === "prenup")
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        className={common}
      >
        <circle cx="9" cy="14" r="5.5" />
        <circle cx="15" cy="14" r="5.5" />
        <path d="M7.5 5.5 9 3h6l1.5 2.5L12 8.5z" strokeLinejoin="round" />
      </svg>
    );
  if (id === "postnup")
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        className={common}
      >
        <path
          d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"
          strokeLinejoin="round"
        />
        <path d="M14 3v5h5" strokeLinejoin="round" />
        <path
          d="M12 17.5s-3-1.8-3-3.8a1.6 1.6 0 0 1 3-.8 1.6 1.6 0 0 1 3 .8c0 2-3 3.8-3 3.8z"
          fill="currentColor"
          stroke="none"
        />
      </svg>
    );
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      className={common}
    >
      <path d="M3 11 12 4l9 7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 10v10h14V10" strokeLinejoin="round" />
      <path d="M10 20v-5h4v5" strokeLinejoin="round" />
    </svg>
  );
}

function CheckIcon({ className = "h-3 w-3" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      className={className}
    >
      <path
        d="m5 10.5 3.2 3L15 6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ArrowRight() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      className="h-4 w-4 transition-transform group-hover:translate-x-1"
    >
      <path
        d="M4 10h12m-5-5 5 5-5 5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function ServiceSelector({
  onContinue,
  defaultService = "prenup",
}: {
  onContinue?: (selection: ServiceSelection) => void;
  defaultService?: ServiceId;
} = {}) {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const ensureCaseId = useEnsureCaseId();

  const user = useSelector((state: RootState) => state.auth.user);
  const cases = useSelector((state: RootState) => state.cases);
  const caseId: string | undefined = cases.caseId || user?.inviteCaseId;

  const isPaid = isCasePaid(cases) || Boolean(user?.paymentDone);

  const startedCase =
    user?.endUserType === "user1" ||
    Boolean(
      user?._id &&
      cases.owner?._id &&
      String(cases.owner._id) === String(user._id),
    );
  const isInvitedPartner =
    user?.endUserType === "user2" ||
    Boolean(
      user?._id &&
      (cases as any).invitedUser?._id &&
      String((cases as any).invitedUser._id) === String(user._id),
    );
  // Until the case is paid either partner may choose the service and pay;
  // whoever pays becomes Partner 1. Afterwards only Partner 1 can.
  const isCaseOwner = startedCase || (isInvitedPartner && !isPaid);

  const [choice, setChoice] = useState<ServiceSelection | null>(null);
  const [confirmed, setConfirmed] = useState<Record<string, boolean>>({});
  const [savedType, setSavedType] = useState<string | null>(null);
  const [checkedOnboarding, setCheckedOnboarding] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    if (caseId) dispatch(getCasesDetails(caseId));
  }, [dispatch, caseId]);

  const needsOnboardingCheck = Boolean(caseId) && isCaseOwner;
  const isLoading = needsOnboardingCheck && !checkedOnboarding;

  useEffect(() => {
    if (!caseId || !isCaseOwner) return;
    let active = true;
    dispatch(getOnboarding(caseId))
      .unwrap()
      .then((res) => {
        if (!active) return;
        setSavedType(res.completed ? res.agreementType : null);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCheckedOnboarding(true);
      });
    return () => {
      active = false;
    };
  }, [dispatch, caseId, isCaseOwner]);

  const existingType = savedType ?? cases.agreementType;
  const existingChoice = fromAgreementType(existingType);

  // The normal flow offers the Prenuptial Agreement only. A case that already
  // holds another service (chosen before, or via /dashboard2) still shows it.
  const serviceId: ServiceId = existingChoice?.service ?? choice?.service ?? defaultService;
  const situation: string = choice?.situation ?? existingChoice?.situation ?? "";

  const service = useMemo(
    () => SERVICES.find((s) => s.id === serviceId)!,
    [serviceId],
  );
  
  const CONFIRMATIONS = confirmationsFor(serviceId);
  const setup = SETUP_HEADINGS[serviceId];
  const allConfirmed = CONFIRMATIONS.every((c) => confirmed[c.id]);

  const requiresSituation = Boolean(service.situations?.length);

  const isReadOnly = !isCaseOwner || Boolean(savedType);
  const chosenLabel = agreementTypeLabel(existingType);
  const canContinue =
    (!requiresSituation || Boolean(situation)) && allConfirmed && !isSaving;

  const selectSituation = (id: string) => {
    if (isReadOnly) return;
    setChoice({ service: serviceId, situation: id });
  };

  const handleContinue = async () => {
    const agreementType = toAgreementType(serviceId, situation);
    if (!agreementType) {
      toast.error("Please choose an option to continue.");
      return;
    }
    if (!isCaseOwner) {
      toast.error("Only Partner 1 can change the service once the case is paid for.");
      return;
    }

    setIsSaving(true);
    try {
      const activeCaseId = await ensureCaseId();

      await dispatch(
        completeOnboarding({
          caseId: activeCaseId,
          agreementType,
          residesInUK: Boolean(confirmed.residency),
          understandsService: Boolean(confirmed.final),
        }),
      ).unwrap();

      dispatch(setAgreementType(agreementType));
      setSavedType(agreementType);
      await dispatch(getCasesDetails(activeCaseId));
      toast.success("Your service selection has been saved.");

      if (onContinue) {
        onContinue({ service: serviceId, situation });
      } else if (isPaid) {
        router.push("/dashboard");
      } else {
        router.push(paymentHref(agreementType));
      }
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          "Unable to save your selection. Please try again.",
        ),
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading your service...
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-50">
      <div className="relative mx-auto max-w-5xl px-4 py-6 sm:px-20 lg:py-8">
        <div className="mb-6 flex items-center justify-between border-b border-slate-200 pb-3">
          <span className="text-base font-bold tracking-tight text-slate-900">Let&apos;s Prenup</span>
          <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5 text-emerald-500" aria-hidden>
              <path
                fillRule="evenodd"
                d="M10 1.9 3.5 4.3v5c0 4.2 2.8 7.6 6.5 8.8 3.7-1.2 6.5-4.6 6.5-8.8v-5zm3.2 6.3-4 4a.8.8 0 0 1-1.1 0l-2-2a.8.8 0 1 1 1.1-1.1l1.5 1.4 3.4-3.4a.8.8 0 0 1 1.1 1.1z"
                clipRule="evenodd"
              />
            </svg>
            Secure &amp; Confidential
          </span>
        </div>

        <div className="mb-6 text-center lg:mb-8">
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {isReadOnly ? "Your selected service" : setup.title}
          </h1>
          {!isReadOnly && (
            <>
              <p className="mt-2 text-sm text-slate-500">{setup.subtitle}</p>
              <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-violet-600">
                Progress: 1 of 2
              </p>
            </>
          )}
        </div>

        {isReadOnly && (
          <div className="mx-auto mb-6 flex max-w-2xl items-start gap-2.5 rounded-xl border border-violet-200 bg-violet-50/70 px-4 py-3">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-600 text-white">
              <CheckIcon />
            </span>
            <div className="text-[13px] text-slate-700">
              <span className="font-semibold text-slate-900">
                {chosenLabel ?? "Your service"}
              </span>{" "}
              is the service on this case.
              <div className="mt-0.5 text-xs text-slate-500">
                {isCaseOwner
                  ? isPaid
                    ? "Your selection has been submitted, so it can no longer be changed here."
                    : "Your selection has been saved. It can no longer be changed here, and there is still the fee to pay."
                  : "It was chosen by Partner 1, who paid for the case."}
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-[minmax(0,320px)_1fr] lg:gap-6">
          {/* Agreement summary */}
          <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-lg shadow-slate-200/60 sm:p-6">
            <div className="flex items-center gap-3">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${service.accent} shadow-md`}
              >
                <ServiceIcon id={service.id} />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Agreement Summary
                </p>
                <h2 className="text-base font-bold text-slate-900">{service.title}</h2>
              </div>
            </div>
            <div className="mt-5 flex items-baseline gap-2">
              <span className="text-3xl font-bold tracking-tight text-slate-900">
                {SERVICE_PRICE[service.id]}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">One-time payment per couple</p>
            <div className="my-5 h-px bg-slate-100" />
            <p className="mb-3 text-sm font-semibold text-slate-900">Your agreement includes:</p>
            <ul className="space-y-2.5">
              {SUMMARY_INCLUDES.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-[13px] text-slate-700">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                    <CheckIcon className="h-2.5 w-2.5" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </aside>

          <div
            key={service.id}
            className="animate-[fadeIn_.35s_ease-out] rounded-2xl border border-slate-200 bg-white p-5 shadow-lg shadow-slate-200/60 sm:p-6 lg:p-7"
          >
            <div className="flex items-center gap-3">
              <span
                className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${service.accent} shadow-lg`}
              >
                <ServiceIcon id={service.id} />
              </span>
              <div>
                <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                  {service.heading}
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">{service.subheading}</p>
              </div>
            </div>

            {service.question !== null && (
              <div className="my-6 h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />
            )}

            {/* Situation */}
            {requiresSituation && (
              <fieldset>
                <legend className="mb-3 text-sm font-semibold text-slate-900">
                  <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Section 1 – {setup.section1}
                  </span>
                  1. {service.question}
                </legend>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {service?.situations?.map((opt) => {
                    const active = situation === opt.id;
                    return (
                      <label
                        key={opt.id}
                        className={`relative flex items-start gap-2.5 rounded-xl border-2 p-3.5 transition-all ${
                          isReadOnly ? "cursor-default" : "cursor-pointer"
                        } ${
                          active
                            ? "border-violet-600 bg-violet-50/70 shadow-md shadow-violet-100"
                            : isReadOnly
                              ? "border-slate-200 opacity-60"
                              : "border-slate-200 hover:border-violet-300 hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="radio"
                          name="situation"
                          value={opt.id}
                          checked={active}
                          disabled={isReadOnly}
                          onChange={() => selectSituation(opt.id)}
                          className="peer sr-only"
                        />
                        <span
                          className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2 transition-all peer-focus-visible:ring-4 peer-focus-visible:ring-violet-200 ${
                            active ? "border-violet-600" : "border-slate-300"
                          }`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full bg-violet-600 transition-transform ${active ? "scale-100" : "scale-0"}`}
                          />
                        </span>
                        <span>
                          <span className="block text-sm font-semibold text-slate-900">
                            {opt.title}
                          </span>
                          <span className="mt-0.5 block text-xs text-slate-500">
                            {opt.description}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {/* Confirmations — only asked when the selection can still be made */}
            <fieldset className={`mt-6 ${isReadOnly ? "hidden" : ""}`}>
              <legend className="mb-3 text-sm font-semibold text-slate-900">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Section 2 – Confirmations
                </span>
                2. Please confirm the following
              </legend>
              <div className="space-y-2.5">
                {CONFIRMATIONS?.map((c) => {
                  const checked = !!confirmed[c.id];
                  return (
                    <label
                      key={c.id}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 transition-colors ${
                        checked
                          ? "border-violet-200 bg-violet-50/50"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setConfirmed((p) => ({
                            ...p,
                            [c.id]: e.target.checked,
                          }))
                        }
                        className="peer sr-only"
                      />
                      <span
                        className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border-2 transition-all peer-focus-visible:ring-4 peer-focus-visible:ring-violet-200 ${
                          checked
                            ? "border-violet-600 bg-violet-600 text-white"
                            : "border-slate-300 bg-white text-transparent"
                        }`}
                      >
                        <CheckIcon className="h-2.5 w-2.5" />
                      </span>
                      <span className="text-[13px] text-slate-700">{c.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* CTA */}
            {isReadOnly ? (
              isCaseOwner && !isPaid && existingType ? (
                <button
                  type="button"
                  onClick={() => router.push(paymentHref(existingType))}
                  className="group mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-violet-300/50 transition-all hover:shadow-xl hover:shadow-violet-300/70 hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-300"
                >
                  Continue to payment
                  <ArrowRight />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => router.push("/dashboard")}
                  className="group mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition-all hover:bg-slate-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-300"
                >
                  Back to dashboard
                  <ArrowRight />
                </button>
              )
            ) : (
              <>
                <button
                  type="button"
                  disabled={!canContinue}
                  onClick={handleContinue}
                  className="group mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-violet-300/50 transition-all hover:shadow-xl hover:shadow-violet-300/70 hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-300 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-300 disabled:shadow-none"
                >
                  {isSaving ? "Saving..." : isPaid ? "Continue" : "Continue to Payment"}
                  {!isSaving && <ArrowRight />}
                </button>
                {!canContinue && (
                  <p className="mt-2.5 text-center text-[11px] text-slate-400">
                    {isSaving
                      ? "Saving your selection..."
                      : requiresSituation && !situation
                        ? "Choose an option above to continue."
                        : CONFIRMATIONS.length > 1
                          ? "Tick the confirmations above to continue."
                          : "Tick the confirmation above to continue."}
                  </p>
                )}
              </>
            )}

            <div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-slate-500">
              <svg
                viewBox="0 0 20 20"
                fill="currentColor"
                className="h-3.5 w-3.5 text-emerald-500"
              >
                <path
                  fillRule="evenodd"
                  d="M10 1.9 3.5 4.3v5c0 4.2 2.8 7.6 6.5 8.8 3.7-1.2 6.5-4.6 6.5-8.8v-5zm3.2 6.3-4 4a.8.8 0 0 1-1.1 0l-2-2a.8.8 0 1 1 1.1-1.1l1.5 1.4 3.4-3.4a.8.8 0 0 1 1.1 1.1z"
                  clipRule="evenodd"
                />
              </svg>
              Your information is kept secure and confidential.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
