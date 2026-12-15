"use client";

/**
 * app/(root)/(routes)/dashboard/matrimonial-agreement/page.tsx
 *
 * Step 4 of 4 of the joint information - Matrimonial Agreement & Intentions
 * Stack: Next.js (App Router) + react-hook-form + zod + lucide-react + Tailwind
 *
 * DATA FLOW
 *   1. LOAD     GET /cases/{caseId}/section/jointInformation, falling back to
 *               the joint section already in the store
 *                               -> fromApi() -> reset(form values)
 *   2. EDIT     react-hook-form holds the answers; the inheritances are a useFieldArray
 *   3. VALIDATE matrimonialAgreementSchema (below) through zodResolver, on submit only
 *   4. EXTRACT  toPayload(): drops the answers to questions that are no longer
 *               on screen, so they cannot contradict the saved choice
 *   5. SAVE     POST /cases/{caseId}/questionnaire/matrimonial-agreement
 *   6. NAVIGATE the saved toast's countdown moves on to the final review
 *
 * Seven numbered questions, then six complexity gates. Each question starts on
 * a default answer, so what is checked is the box every "Other" choice opens.
 * Everything this page needs is in this file.
 */

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import {
  useFieldArray,
  useForm,
  useWatch,
  type FieldPath,
  type UseFormRegisterReturn,
  type UseFormReturn,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "react-toastify";
import {
  Baby,
  Briefcase,
  CalendarClock,
  FileSignature,
  Gem,
  Gift,
  HeartHandshake,
  HeartPulse,
  HelpingHand,
  Home,
  Landmark,
  PackagePlus,
  Scale,
  TriangleAlert,
  Users,
} from "lucide-react";
import Axios from "@/lib/ApiConfig";
import { getErrorMessage } from "@/lib/api/http-error";
import { showSavedToast } from "@/lib/save-toast";
import { AppDispatch, RootState } from "@/store/store";
import { getCasesDetails } from "@/store/asyncThunk/casesThunk";
import { useJointSectionStatus } from "@/hooks/useJointSectionStatus";
import { JointStatusBanner } from "@/components/joint/JointStatusBanner";
import {
  BoxedField,
  DownwardSelect,
  FieldQuestionLabel,
  SectionSubHeading,
  Tooltip,
  WrappedInput,
  boxedTextareaClasses,
} from "@/components/questionnaire/QuestionnaireUI";
import { partyName } from "@/lib/partyNames";
import FillDummyDataButton from "@/components/dev/FillDummyDataButton";
import { dummyMatrimonialAgreement } from "@/lib/dummyData/joint";

/* -------------------------------------------------------------------------- */
/*  Config                                                                     */
/* -------------------------------------------------------------------------- */

const DASHBOARD = "/dashboard";
const PREVIOUS_STEP = "/dashboard/joint-liabilities-debts";
const NEXT_STEP = "/dashboard/final-review-confirmation";
const STEP_LABEL = "Step 4 of 4";

/** Set to true while developing to see the extracted payload under the form. */
const SHOW_PAYLOAD_PREVIEW = false;

/** One answer on a choice card: what it is called and what it means. */
type Choice = { value: string; title: string; desc: string };

const FUTURE_ASSETS_OPTIONS: Choice[] = [
  {
    value: "SeparateToAcquirer",
    title: "Keep them with whoever acquires them",
    desc: "They must remain entirely the separate property or sole liability of the person who acquires them.",
  },
  {
    value: "FamilyUseJoint",
    title: "Family-use assets joint, everything else separate",
    desc: "Assets acquired specifically for family use (for example, a family home) will be treated as joint marital assets, while all other assets and liabilities remain separate.",
  },
  {
    value: "PooledEqually",
    title: "Pool and share everything equally",
    desc: "They will be pooled automatically and shared equally (50/50) as joint marital assets/debts.",
  },
  {
    value: "Custom",
    title: "Other",
    desc: "We want to write a custom rule for future assets and debts.",
  },
];

const FUTURE_GIFTS_OPTIONS: Choice[] = [
  {
    value: "SeparateToRecipient",
    title: "Separate property of the recipient",
    desc: "The gift will be considered a separate asset entirely for the person who receives it.",
  },
  {
    value: "JointEqually",
    title: "Joint marital asset",
    desc: "The gift will be treated as a joint marital asset shared equally between both of us.",
  },
  {
    value: "Custom",
    title: "Other",
    desc: "We want to write a custom rule for future gifts.",
  },
];

const INHERITANCE_OPTIONS: Choice[] = [
  {
    value: "NoneExpected",
    title: "No inheritance to record",
    desc: "Neither of us expects an inheritance / Any future inheritance stays separate automatically.",
  },
  {
    value: "LogDetails",
    title: "Record our inheritance details",
    desc: "Yes, we want to log our inheritance details and define their rules now.",
  },
];

const SPOUSAL_MAINTENANCE_OPTIONS: Choice[] = [
  {
    value: "MutualWaiver",
    title: "Mutual waiver — clean break",
    desc: "We both completely waive the right to claim spousal maintenance from each other, ensuring an immediate financial clean break.",
  },
  {
    value: "CareerSacrificeOnly",
    title: "Payable only where a career was sacrificed",
    desc: "Spousal maintenance will be payable, but only to support a partner who sacrificed their career to raise our mutual children.",
  },
  {
    value: "Custom",
    title: "Other",
    desc: "We want to draft a custom framework for potential spousal support.",
  },
];

const CRITICAL_ILLNESS_OPTIONS: Choice[] = [
  {
    value: "TermsFixed",
    title: "No — the terms stay fixed",
    desc: "The terms of this agreement must remain fixed regardless of subsequent health changes.",
  },
  {
    value: "Voidable",
    title: "Yes — the agreement becomes voidable",
    desc: "This agreement will become voidable, allowing the courts or the parties to renegotiate a fair distribution based on the new health and care needs.",
  },
  {
    value: "Custom",
    title: "Other",
    desc: "We want to define a specific custom safeguard for illness.",
  },
];

const DEATH_WILLS_OPTIONS: Choice[] = [
  {
    value: "MirrorDivorce",
    title: "Yes — our Wills will mirror this agreement",
    desc: "Our intentions for asset splitting upon death will mirror our intentions for divorce.",
  },
  {
    value: "ProvideDifferently",
    title: "No — we will provide for each other differently",
    desc: "We intend to provide for each other differently in our Wills if we are happily married when one of us passes away.",
  },
  {
    value: "Unsure",
    title: "Other / Unsure at this stage",
    desc: "We have not yet decided how our Wills should relate to this agreement.",
  },
];

const REVIEW_TRIGGER_OPTIONS: Choice[] = [
  {
    value: "Never",
    title: "Never",
    desc: "This agreement is intended to remain permanent unless overridden later.",
  },
  {
    value: "Standard",
    title: "Standard Life Milestones",
    desc: "Review automatically during major marital timeline updates.",
  },
  {
    value: "Custom",
    title: "Custom Schedule",
    desc: "We want to define our own specific review milestones.",
  },
];

const MILESTONE_OPTIONS = [
  { value: "child_birth", label: "Upon the birth or adoption of a child" },
  { value: "career_change", label: "Upon a significant change in health or career capability" },
  { value: "5_year", label: "On our 5th Wedding Anniversary" },
  { value: "10_year", label: "On our 10th Wedding Anniversary" },
];

const INHERITANCE_TREATMENTS = [
  { value: "KeepSeparate", label: "Keep Separate" },
  { value: "ShareEqually", label: "Share Equally (50/50)" },
  { value: "Contribution", label: "Split by Contribution" },
  { value: "Percentage", label: "Share by Percentage" },
  { value: "Custom", label: "Custom Arrangement" },
];

const CURRENCIES = [
  { value: "GBP", label: "GBP (£)" },
  { value: "USD", label: "USD ($)" },
  { value: "EUR", label: "EUR (€)" },
  { value: "AUD", label: "AUD ($)" },
  { value: "CAD", label: "CAD ($)" },
];

/** The six questions that decide how complex the case is to review. */
const COMPLEXITY_GATES: {
  key:
    | "pregnancyOrAdoption"
    | "sharedBusiness"
    | "financialReliance"
    | "coOwnedRealEstate"
    | "highValueAssets"
    | "priorDependents";
  tag: string;
  question: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    key: "pregnancyOrAdoption",
    tag: "Pregnancy",
    question:
      "Is either of you currently pregnant, or actively pursuing adoption?",
    icon: Baby,
  },
  {
    key: "sharedBusiness",
    tag: "Shared Commerce",
    question: "Do you jointly own, operate or manage a business?",
    icon: Briefcase,
  },
  {
    key: "financialReliance",
    tag: "Financial Reliance",
    question:
      "Is either of you financially dependent on the other, unable to work, or on extended sick leave?",
    icon: HelpingHand,
  },
  {
    key: "coOwnedRealEstate",
    tag: "Co-Owned Real Estate",
    question:
      "Is your family home or another property jointly owned with someone outside your relationship?",
    icon: Home,
  },
  {
    key: "highValueAssets",
    tag: "High-Value Threshold",
    question:
      "Do your combined worldwide net assets have an estimated value of £3 million or more?",
    icon: Gem,
  },
  {
    key: "priorDependents",
    tag: "Prior Dependants",
    question:
      "Does a child from either of your current or previous relationships live with you, either full-time or part-time?",
    icon: Users,
  },
];

const FUTURE_ASSETS_TOOLTIP = `Please consider how you would like assets and debts acquired by either of you during your marriage to be treated if you separate or divorce.

This may include property, savings, investments, business interests, vehicles and loans. For example, you may wish to keep assets acquired in each person's own name separate, share assets used by the family, or share assets equally.

Choose the option that best reflects your intentions. If you have a different arrangement in mind, select Other and briefly describe it.

Your answers will help your solicitors understand your intentions and prepare suitable terms for the agreement. The legal treatment of assets and debts may depend on the circumstances and applicable law.`;

const FUTURE_GIFTS_TOOLTIP = `Please consider how you would like significant gifts received by either of you from family members, friends or other third parties during your marriage to be treated if you separate or divorce.

Gifts may include money, property, jewellery, vehicles, investments or other valuable items.

For example, you may wish for a gift to remain the separate property of the person receiving it, to be treated as a shared asset, or to follow another arrangement.

Choose the option that best reflects your intentions. If you have a different arrangement in mind, select Other and briefly describe it.

Your answers will help your solicitors understand your intentions and prepare suitable terms for the agreement.`;

const INHERITANCE_AMOUNT_TOOLTIP =
  "Enter the inheritance amount in the currency in which it is expected to be received or has been received. If the inheritance is in a foreign currency, select that currency and provide an approximate equivalent value in GBP (\u00a3), if known. If the inheritance amount is not yet known, you can leave these fields blank.";

const INHERITANCE_BASIS_TOOLTIP =
  "You may mention an estimated valuation, the date of the valuation, the exchange rate used, or any supporting information such as a will, probate papers or a family trust document.";

const SPOUSAL_MAINTENANCE_TOOLTIP = `Spousal maintenance is ongoing financial support that one person may be required to pay to their former spouse or civil partner following separation or divorce.

Consider whether you would prefer a clean financial break, whether ongoing financial support may be appropriate in certain circumstances, or whether you have another arrangement in mind.

For example, one person may reduce their working hours or give up their career to care for children or support the family.

Choose the option that best reflects your intentions. Your solicitors can advise on how these intentions may be reflected in the agreement.`;

const CRITICAL_ILLNESS_TOOLTIP = `During a marriage, circumstances may change because of serious illness, disability or a significant loss of earning capacity.

For example, one person may become unable to work, require long-term care or need additional financial support.

Consider whether you would like these circumstances to trigger a review of your financial arrangements.

A review does not automatically change or cancel the agreement. Any proposed changes should be discussed with independent solicitors and properly documented.`;

const DEATH_WILLS_TOOLTIP = `A prenuptial agreement primarily deals with financial arrangements if your marriage ends through separation or divorce. It does not replace a Will or determine how your estate will automatically be distributed when you die.

Consider whether you have Wills in place and whether you would like your estate plans to be reviewed following marriage or a significant change in circumstances.

For example, you may wish to provide for your spouse, children from a previous relationship, or other family members.

Your solicitors can advise on how your intentions should be reflected in your agreement and whether your Wills need to be updated.`;

const TIPS = {
  futureAssets: FUTURE_ASSETS_TOOLTIP,
  futureGifts: FUTURE_GIFTS_TOOLTIP,
  inheritances:
    "Inheritances are often treated separately by the courts, but circumstances may affect how they are considered in practice.",
  spousal: SPOUSAL_MAINTENANCE_TOOLTIP,
  illness: CRITICAL_ILLNESS_TOOLTIP,
  wills: DEATH_WILLS_TOOLTIP,
  review:
    "Regular reviews can help ensure that your agreement remains appropriate following significant life events.",
  treatment:
    "Tell us how you would like this to be shared or divided under this agreement. Your independent solicitor will review whether your preference is appropriate and legally workable.",
  customTreatment:
    "Describe any bespoke arrangements you would like your independent solicitors to consider when preparing the draft agreement.",
  overview:
    "Please provide any additional information that may assist your case manager and independent solicitors when reviewing your file.",
};

/* -------------------------------------------------------------------------- */
/*  Validation schema                                                          */
/* -------------------------------------------------------------------------- */

const requiredText = (label: string, max: number) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);

const optionalText = (max: number) => z.string().trim().max(max, "This answer is too long");

const requiredChoice = (label: string) =>
  z.string().trim().min(1, `Select ${label.toLowerCase()}`);

const amount = (raw: string) => Number(raw.replace(/[,£$\s]/g, ""));

const requiredAmount = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .refine((v) => Number.isFinite(amount(v)), `${label} must be a number`)
    .refine((v) => amount(v) >= 0, `${label} cannot be negative`);

const optionalAmount = (label: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || Number.isFinite(amount(v)), `${label} must be a number`)
    .refine((v) => v === "" || amount(v) >= 0, `${label} cannot be negative`);

/** Every inheritance records how it should be treated. */
const treatmentShape = {
  treatment: requiredChoice("How this should be treated"),
  contributionText: optionalText(1000),
  percentageValue: optionalText(10),
  customText: optionalText(1000),
};

/** Choosing a treatment that asks a follow-up means the follow-up is required. */
function checkTreatment(
  row: {
    treatment?: string;
    contributionText?: string;
    percentageValue?: string;
    customText?: string;
  },
  ctx: z.RefinementCtx,
) {
  if (row.treatment === "Contribution" && !row.contributionText?.trim()) {
    ctx.addIssue({
      code: "custom",
      path: ["contributionText"],
      message: "Describe how contributions should be split",
    });
  }

  if (row.treatment === "Percentage") {
    const raw = row.percentageValue?.trim() ?? "";
    const share = Number(raw);
    if (!raw) {
      ctx.addIssue({
        code: "custom",
        path: ["percentageValue"],
        message: "Enter the percentage share",
      });
    } else if (!Number.isFinite(share) || share <= 0 || share > 100) {
      ctx.addIssue({
        code: "custom",
        path: ["percentageValue"],
        message: "Enter a percentage between 1 and 100",
      });
    }
  }

  if (row.treatment === "Custom" && !row.customText?.trim()) {
    ctx.addIssue({
      code: "custom",
      path: ["customText"],
      message: "Describe the arrangement you have in mind",
    });
  }
}

const yesNo = z.enum(["Yes", "No"], { message: "Choose Yes or No" });

const inheritanceEntry = z
  .object({
    id: z.string().optional(),
    recipientPartner: requiredChoice("who the inheritance is for"),
    inheritanceStatus: requiredChoice("the status"),
    composition: requiredText("What the inheritance consists of", 1000),
    // The amount may not be known yet; in GBP it is its own estimated value.
    originalAmount: optionalAmount("Inheritance amount"),
    originalCurrency: optionalText(10),
    gbpEquivalent: optionalAmount("Estimated value (£)"),
    basisOfEstimate: optionalText(1000),
    ...treatmentShape,
  })
  .superRefine(checkTreatment);

const matrimonialAgreementSchema = z
  .object({
    futureAssetsTreatment: requiredChoice("how future assets should be treated"),
    customFutureAssets: optionalText(2000),

    futureGiftsTreatment: requiredChoice("how future gifts should be treated"),
    customFutureGifts: optionalText(2000),

    inheritanceSelection: requiredChoice("your inheritance position"),
    inheritanceEntries: z.array(inheritanceEntry),

    spousalMaintenanceIntention: requiredChoice("your maintenance intentions"),
    customSpousalMaintenance: optionalText(2000),

    criticalIllnessSafeguard: requiredChoice("the critical illness safeguard"),
    customHealthSafeguards: optionalText(2000),

    deathWillsAlignment: requiredChoice("how wills should align"),

    reviewTriggerType: requiredChoice("when the agreement should be reviewed"),
    standardMilestones: z.array(z.string()),
    customReviewTriggers: optionalText(2000),

    specialCircumstances: z.object({
      pregnancyOrAdoption: yesNo,
      sharedBusiness: yesNo,
      financialReliance: yesNo,
      coOwnedRealEstate: yesNo,
      highValueAssets: yesNo,
      priorDependents: yesNo,
    }),
    specialCircumstancesOverview: optionalText(4000),
  })
  .superRefine((values, ctx) => {
    /** A box that only opens behind an "Other" choice is required with it. */
    const requireWhenCustom = (
      choice: string,
      custom: string,
      path: string,
      message: string,
    ) => {
      if (choice === "Custom" && !custom.trim()) {
        ctx.addIssue({ code: "custom", path: [path], message });
      }
    };

    requireWhenCustom(
      values.futureAssetsTreatment,
      values.customFutureAssets,
      "customFutureAssets",
      "Describe how future assets should be treated",
    );
    requireWhenCustom(
      values.futureGiftsTreatment,
      values.customFutureGifts,
      "customFutureGifts",
      "Describe how future gifts should be treated",
    );
    requireWhenCustom(
      values.spousalMaintenanceIntention,
      values.customSpousalMaintenance,
      "customSpousalMaintenance",
      "Describe your maintenance intentions",
    );
    requireWhenCustom(
      values.criticalIllnessSafeguard,
      values.customHealthSafeguards,
      "customHealthSafeguards",
      "Describe the safeguards you have in mind",
    );
    requireWhenCustom(
      values.reviewTriggerType,
      values.customReviewTriggers,
      "customReviewTriggers",
      "Describe what should trigger a review",
    );

    // "We expect an inheritance" with nothing logged says nothing.
    if (values.inheritanceSelection === "LogDetails" && values.inheritanceEntries.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["inheritanceEntries"],
        message: "Add the details of at least one inheritance",
      });
    }

    // Likewise choosing the standard review milestones and then clearing all
    // of them: nothing would trigger a review.
    if (values.reviewTriggerType === "Standard" && values.standardMilestones.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["standardMilestones"],
        message: "Choose at least one milestone",
      });
    }

    // The overview is what the case manager reads to size the case, so it is
    // required exactly when something out of the ordinary has been flagged.
    const flagged = Object.values(values.specialCircumstances).some((v) => v === "Yes");
    if (flagged && !values.specialCircumstancesOverview.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["specialCircumstancesOverview"],
        message: "Tell us about the circumstances you have flagged",
      });
    }
  });

type MatrimonialForm = z.infer<typeof matrimonialAgreementSchema>;

/* -------------------------------------------------------------------------- */
/*  Blank rows and defaults                                                    */
/* -------------------------------------------------------------------------- */

/** A row id in the shape the rest of the questionnaire uses. */
const makeId = (prefix: string) =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

const blankInheritance = () => ({
  id: makeId("inh"),
  recipientPartner: "",
  inheritanceStatus: "",
  composition: "",
  originalAmount: "",
  originalCurrency: "GBP",
  gbpEquivalent: "",
  basisOfEstimate: "",
  treatment: "",
  contributionText: "",
  percentageValue: "",
  customText: "",
});

/** Every question starts on an answer, so nothing is blank to begin with. */
const DEFAULT_FORM: MatrimonialForm = {
  futureAssetsTreatment: "SeparateToAcquirer",
  customFutureAssets: "",
  futureGiftsTreatment: "SeparateToRecipient",
  customFutureGifts: "",
  inheritanceSelection: "NoneExpected",
  inheritanceEntries: [],
  spousalMaintenanceIntention: "MutualWaiver",
  customSpousalMaintenance: "",
  criticalIllnessSafeguard: "TermsFixed",
  customHealthSafeguards: "",
  deathWillsAlignment: "MirrorDivorce",
  reviewTriggerType: "Standard",
  standardMilestones: ["child_birth", "career_change", "5_year", "10_year"],
  customReviewTriggers: "",
  specialCircumstances: {
    pregnancyOrAdoption: "No",
    sharedBusiness: "No",
    financialReliance: "No",
    coOwnedRealEstate: "No",
    highValueAssets: "No",
    priorDependents: "No",
  },
  specialCircumstancesOverview: "",
};

/* -------------------------------------------------------------------------- */
/*  Data extraction: API section  <->  form values                             */
/* -------------------------------------------------------------------------- */

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
const choice = (value: unknown, fallback: string) =>
  typeof value === "string" && value ? value : fallback;
const yesOrNo = (value: unknown): "Yes" | "No" => (value === "Yes" ? "Yes" : "No");
const rows = (value: unknown) =>
  (Array.isArray(value) ? value : []) as Record<string, unknown>[];

/** `jointInformation.matrimonialAgreement` -> the form values. */
function fromApi(saved: Record<string, unknown> | undefined): MatrimonialForm {
  if (!saved) return DEFAULT_FORM;

  const flags = (saved.specialCircumstances ?? {}) as Record<string, unknown>;
  const milestones = saved.standardMilestones;

  return {
    futureAssetsTreatment: choice(
      saved.futureAssetsTreatment,
      DEFAULT_FORM.futureAssetsTreatment,
    ),
    customFutureAssets: text(saved.customFutureAssets),

    futureGiftsTreatment: choice(saved.futureGiftsTreatment, DEFAULT_FORM.futureGiftsTreatment),
    customFutureGifts: text(saved.customFutureGifts),

    inheritanceSelection: choice(saved.inheritanceSelection, DEFAULT_FORM.inheritanceSelection),
    inheritanceEntries: rows(saved.inheritanceEntries).map((row) => ({
      id: text(row.id) || makeId("inh"),
      recipientPartner: text(row.recipientPartner),
      inheritanceStatus: text(row.inheritanceStatus),
      composition: text(row.composition),
      originalAmount: text(row.originalAmount),
      originalCurrency: text(row.originalCurrency) || "GBP",
      gbpEquivalent: text(row.gbpEquivalent),
      basisOfEstimate: text(row.basisOfEstimate),
      treatment: text(row.treatment),
      contributionText: text(row.contributionText),
      percentageValue: text(row.percentageValue),
      customText: text(row.customText),
    })),

    spousalMaintenanceIntention: choice(
      saved.spousalMaintenanceIntention,
      DEFAULT_FORM.spousalMaintenanceIntention,
    ),
    customSpousalMaintenance: text(saved.customSpousalMaintenance),

    criticalIllnessSafeguard: choice(
      saved.criticalIllnessSafeguard,
      DEFAULT_FORM.criticalIllnessSafeguard,
    ),
    customHealthSafeguards: text(saved.customHealthSafeguards),

    deathWillsAlignment: choice(saved.deathWillsAlignment, DEFAULT_FORM.deathWillsAlignment),

    reviewTriggerType: choice(saved.reviewTriggerType, DEFAULT_FORM.reviewTriggerType),
    standardMilestones: Array.isArray(milestones)
      ? milestones.map((item) => text(item))
      : DEFAULT_FORM.standardMilestones,
    customReviewTriggers: text(saved.customReviewTriggers),

    specialCircumstances: {
      pregnancyOrAdoption: yesOrNo(flags.pregnancyOrAdoption),
      sharedBusiness: yesOrNo(flags.sharedBusiness),
      financialReliance: yesOrNo(flags.financialReliance),
      coOwnedRealEstate: yesOrNo(flags.coOwnedRealEstate),
      highValueAssets: yesOrNo(flags.highValueAssets),
      priorDependents: yesOrNo(flags.priorDependents),
    },
    specialCircumstancesOverview: text(saved.specialCircumstancesOverview),
  };
}

/**
 * The form values -> the body posted to the questionnaire endpoint. Answers to
 * the questions that are no longer on screen are dropped, so they cannot
 * contradict the saved choice.
 */
function toPayload(values: MatrimonialForm) {
  return {
    ...values,
    // A GBP inheritance amount is its own estimated pound value.
    inheritanceEntries: values.inheritanceEntries.map((row) =>
      row.originalCurrency === "GBP" ? { ...row, gbpEquivalent: row.originalAmount } : row,
    ),
    customFutureAssets:
      values.futureAssetsTreatment === "Custom" ? values.customFutureAssets : "",
    customFutureGifts:
      values.futureGiftsTreatment === "Custom" ? values.customFutureGifts : "",
    customSpousalMaintenance:
      values.spousalMaintenanceIntention === "Custom" ? values.customSpousalMaintenance : "",
    customHealthSafeguards:
      values.criticalIllnessSafeguard === "Custom" ? values.customHealthSafeguards : "",
    standardMilestones:
      values.reviewTriggerType === "Standard" ? values.standardMilestones : [],
    customReviewTriggers:
      values.reviewTriggerType === "Custom" ? values.customReviewTriggers : "",
    specialCircumstancesOverview: values.specialCircumstancesOverview,
  };
}

/* -------------------------------------------------------------------------- */
/*  Reading the form                                                           */
/* -------------------------------------------------------------------------- */

type Form = UseFormReturn<MatrimonialForm>;
type Path = FieldPath<MatrimonialForm>;

/** Every answer that has a message, as the dotted paths of the payload. */
function errorPaths(errors: unknown, prefix = ""): string[] {
  const paths: string[] = [];
  for (const [key, value] of Object.entries((errors ?? {}) as Record<string, unknown>)) {
    if (!value || typeof value !== "object") continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if ("message" in value && (value as { message?: string }).message) {
      paths.push(path);
      continue;
    }
    paths.push(...errorPaths(value, path));
  }
  return paths;
}

/** The message on one field, found by its dotted path. */
function errorAt(errors: unknown, path: string): string | undefined {
  let node: unknown = errors;
  for (const part of path.split(".")) {
    if (!node || typeof node !== "object") return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  const leaf = node as { message?: string } | undefined;
  return typeof leaf?.message === "string" ? leaf.message : undefined;
}

/** The message the inheritance register itself carries. */
function listError(errors: unknown): string | undefined {
  const node = (errors as Record<string, unknown> | undefined)?.inheritanceEntries as
    | { message?: string; root?: { message?: string } }
    | undefined;
  return node?.root?.message ?? (typeof node?.message === "string" ? node.message : undefined);
}

/**
 * Everything one inheritance row is missing, as `field -> message`. The row's
 * boxes are written out one by one, so the list sits once at its foot.
 */
function rowIssues(errors: unknown, index: number): Record<string, string> {
  const list = (errors as Record<string, unknown> | undefined)?.inheritanceEntries;
  const row = Array.isArray(list) ? list[index] : undefined;
  if (!row) return {};
  const issues: Record<string, string> = {};
  for (const path of errorPaths(row)) {
    const message = errorAt(row, path);
    if (message) issues[path] = message;
  }
  return issues;
}

/* -------------------------------------------------------------------------- */
/*  Small UI building blocks                                                   */
/* -------------------------------------------------------------------------- */

const groupClasses =
  "rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_24px_rgba(99,102,241,0.06)] transition-all duration-300";
const labelClasses =
  "mb-3 block text-[14px] sm:text-[14.5px] font-bold text-slate-900 tracking-tight leading-relaxed";
const helpClasses = "mb-3 text-[13px] text-slate-500 leading-relaxed";
const captionClasses = "mt-2 text-xs text-slate-500 leading-relaxed";
const noSpinnerClass =
  "[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

/** The card badge colours, cycling green, orange, blue. */
const SECTION_BADGES = [
  "from-emerald-400 via-emerald-500 to-teal-600 shadow-[0_8px_20px_rgba(16,185,129,0.30)]",
  "from-amber-400 via-orange-500 to-amber-600 shadow-[0_8px_20px_rgba(245,158,11,0.30)]",
  "from-blue-400 via-blue-500 to-indigo-600 shadow-[0_8px_20px_rgba(37,99,235,0.30)]",
];

/** One message, under the answer it is about. */
function FieldError({
  path,
  error,
  className = "",
}: {
  path: string;
  error?: string;
  className?: string;
}) {
  if (!error) return null;
  return (
    <p
      role="alert"
      data-error-path={path}
      className={`mt-1.5 text-[11.5px] font-medium leading-snug text-rose-600 ${className}`}
    >
      {error}
    </p>
  );
}

/** The heading above a run of questions. */
function TrackHeader({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-6 flex items-center gap-3 border-b-2 border-indigo-100/80 pb-3">
      <span className="h-5 w-1.5 rounded-full bg-indigo-600" />
      <h2 className="text-base font-extrabold uppercase tracking-wider text-indigo-950">
        {children}
      </h2>
    </div>
  );
}

/** The box a follow-up answer opens in, under the choice that asked for it. */
function NestedBlock({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-4 rounded-xl border border-slate-200/90 border-l-4 border-l-indigo-600 bg-slate-50/70 p-5 shadow-xs">
      {children}
    </div>
  );
}

/** One numbered question, on its own card with its icon and guidance note. */
function Question({
  index,
  icon,
  title,
  info,
  children,
}: {
  index: number;
  icon: React.ReactNode;
  title: React.ReactNode;
  info: string;
  children: React.ReactNode;
}) {
  return (
    <div className={groupClasses}>
      <div className="flex items-center gap-3.5 mb-3.5">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${
            SECTION_BADGES[index % SECTION_BADGES.length]
          } text-white shadow-md ring-1 ring-white/20 ring-inset [&>svg]:h-5.5 [&>svg]:w-5.5 [&>svg]:stroke-[2.2] [&>svg]:text-white [&>svg]:drop-shadow-xs`}
        >
          {icon}
        </div>
        <div className="flex items-center gap-2">
          <h2 className="text-base sm:text-[17px] font-bold text-slate-900 tracking-tight">
            {title}
          </h2>
          <Tooltip text={info} />
        </div>
      </div>
      {children}
    </div>
  );
}

/**
 * A stack of answers, each on its own card with a short explanation. The radio
 * is kept visually hidden inside the label, so the whole card is clickable and
 * the control can still take focus.
 */
function ChoiceCards({
  name,
  value,
  options,
  registration,
}: {
  name: string;
  value: string;
  options: Choice[];
  registration: UseFormRegisterReturn;
}) {
  return (
    <div className="mt-4 space-y-3">
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <label
            key={option.value}
            htmlFor={`${name}_${option.value}`}
            className={`flex cursor-pointer items-start gap-3.5 rounded-xl border p-4 transition-all duration-200 ${
              selected
                ? "border-indigo-600 bg-indigo-50/30 ring-2 ring-indigo-500/20 shadow-sm"
                : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
            }`}
          >
            <span
              className={`relative mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                selected ? "border-indigo-600 bg-white" : "border-slate-300 bg-white"
              }`}
            >
              {selected && <span className="h-2 w-2 rounded-full bg-indigo-600" />}
            </span>
            <input
              type="radio"
              id={`${name}_${option.value}`}
              value={option.value}
              className="sr-only"
              {...registration}
            />
            <div>
              <div className="text-[14px] font-bold text-slate-900">{option.title}</div>
              <div className="mt-0.5 text-[12.5px] text-slate-500 leading-relaxed">
                {option.desc}
              </div>
            </div>
          </label>
        );
      })}
    </div>
  );
}

/** A Yes / No answer, as a pair of cards. */
function YesNoCards({
  name,
  value,
  registration,
}: {
  name: string;
  value: string;
  registration: UseFormRegisterReturn;
}) {
  return (
    <div className="mt-3 grid grid-cols-2 gap-3 sm:gap-4">
      {(["Yes", "No"] as const).map((option) => {
        const selected = value === option;
        return (
          <label
            key={option}
            htmlFor={`${name}_${option}`}
            className={`relative flex min-h-[46px] cursor-pointer items-center justify-start gap-3 rounded-xl border px-4 py-3 text-sm transition-all duration-200 select-none ${
              selected
                ? "border-indigo-600 bg-indigo-50/30 text-indigo-950 ring-2 ring-indigo-500/20 shadow-sm font-bold"
                : "border-slate-200 bg-white text-slate-900 hover:border-slate-300 hover:bg-slate-50/60 font-semibold"
            }`}
          >
            <input
              type="radio"
              id={`${name}_${option}`}
              value={option}
              className="sr-only"
              {...registration}
            />
            <span
              className={`relative flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                selected ? "border-indigo-600 bg-white" : "border-slate-300 bg-white"
              }`}
            >
              {selected && <span className="h-2 w-2 rounded-full bg-indigo-600" />}
            </span>
            <span>{option}</span>
          </label>
        );
      })}
    </div>
  );
}

/** The decorative 3D graphic beside the page heading. */
function HeaderIllustration() {
  return (
    <div className="relative hidden md:flex items-center justify-center shrink-0 select-none">
      <div className="absolute -inset-2 bg-gradient-to-tr from-indigo-200/40 via-purple-200/30 to-pink-200/20 rounded-3xl blur-xl" />
      <svg
        width="136"
        height="98"
        viewBox="0 0 136 98"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 drop-shadow-[0_8px_20px_rgba(99,102,241,0.16)]"
        aria-hidden="true"
      >
        <path d="M10 22L11.5 17L16.5 15.5L11.5 14L10 9L8.5 14L3.5 15.5L8.5 17L10 22Z" fill="#818CF8" opacity="0.9" />
        <path d="M128 28L129 24L133 23L129 22L128 18L127 22L123 23L127 24L128 28Z" fill="#A78BFA" opacity="0.85" />
        <rect x="24" y="6" width="68" height="84" rx="12" fill="#FFFFFF" stroke="#E0E7FF" strokeWidth="1.5" />
        <rect x="32" y="16" width="24" height="4" rx="2" fill="#E2E8F0" />
        <rect x="32" y="24" width="30" height="3" rx="1.5" fill="#EEF2F6" />
        <rect x="32" y="30" width="24" height="3" rx="1.5" fill="#EEF2F6" />
        <line x1="32" y1="40" x2="84" y2="40" stroke="#EEF2F6" strokeWidth="1.5" strokeDasharray="2 2" />
        <rect x="32" y="47" width="40" height="3" rx="1.5" fill="#EEF2F6" />
        <rect x="32" y="54" width="46" height="3" rx="1.5" fill="#F1F5F9" />
        <rect x="32" y="61" width="30" height="3" rx="1.5" fill="#F1F5F9" />
        <circle cx="74" cy="24" r="13" fill="#6366F1" />
        <path d="M70 24L73 27L79 21" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="98" cy="78" rx="15" ry="5.5" fill="#6366F1" />
        <rect x="83" y="74" width="30" height="4" fill="#4F46E5" />
        <ellipse cx="98" cy="74" rx="15" ry="5.5" fill="#818CF8" />
        <rect x="83" y="67" width="30" height="4" fill="#6366F1" />
        <ellipse cx="98" cy="67" rx="15" ry="5.5" fill="#818CF8" />
        <ellipse cx="98" cy="65" rx="15" ry="5.5" fill="#A5B4FC" />
      </svg>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Helpers for a refused submit                                               */
/* -------------------------------------------------------------------------- */

/** The line beside the button: how many answers are still outstanding. */
function errorSummary(errors: unknown) {
  const count = errorPaths(errors).length;
  if (count === 0) return null;
  return count === 1
    ? "One field still needs your attention before you can continue."
    : `${count} fields still need your attention before you can continue.`;
}

/**
 * Brings the first answer that failed into view and puts the cursor in it. A
 * generated row field has no id of its own, so the row's list of what it is
 * missing is found instead.
 */
function focusFirstError(errors: unknown) {
  const path = errorPaths(errors)[0];
  if (!path) return;
  const escaped = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(path) : path;
  const target =
    document.querySelector<HTMLElement>(`[name="${escaped}"]`) ??
    document.getElementById(path) ??
    document.querySelector<HTMLElement>(`[data-error-path="${escaped}"]`) ??
    document.querySelector<HTMLElement>(
      `[data-error-path="${escaped.split(".").slice(0, 2).join(".")}"]`,
    );
  if (!target) return;
  target.scrollIntoView({ behavior: "smooth", block: "center" });
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement
  ) {
    target.focus({ preventScroll: true });
  }
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function MatrimonialAgreementPage() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);
  const cases = useSelector((state: RootState) => state.cases);
  const caseId = cases.caseId || user?.inviteCaseId;

  // Inheritance rows are stored against "Partner 1" (case owner) and
  // "Partner 2" (invited partner) -- the backend only accepts those -- but
  // the dropdown shows just each partner's name.
  const recipientOptions = [
    { value: "Partner 1", label: partyName(cases, "P1") },
    { value: "Partner 2", label: partyName(cases, "P2") },
  ];

  // The joint section is read-only while the partner holds the pen or once
  // both partners have approved.
  const { canEdit } = useJointSectionStatus();

  const [isLoading, setIsLoading] = useState(Boolean(caseId));
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<MatrimonialForm>({
    resolver: zodResolver(matrimonialAgreementSchema),
    defaultValues: DEFAULT_FORM,
    mode: "onSubmit",
    reValidateMode: "onChange",
    shouldFocusError: false,
  });

  const { control, register, handleSubmit, reset, getValues, setValue, formState } = form;
  const { errors } = formState;

  const inheritances = useFieldArray({ control, name: "inheritanceEntries" });

  // A form always opens at its first question, not wherever the last page was.
  useEffect(() => {
    const mainEl = document.querySelector("main");
    if (mainEl) mainEl.scrollTop = 0;
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, []);

  /* 1. LOAD ---------------------------------------------------------------- */
  const storedSection = (cases.jointInformation as Record<string, unknown> | undefined)
    ?.matrimonialAgreement as Record<string, unknown> | undefined;

  useEffect(() => {
    if (!caseId) return;

    let cancelled = false;

    Axios.get(`/cases/${caseId}/section/jointInformation`)
      .then(({ data }) => {
        const saved = data?.data?.matrimonialAgreement ?? storedSection;
        if (!cancelled && saved) reset(fromApi(saved));
      })
      .catch(() => {
        // Fall back to whatever the case already holds in the store.
        if (!cancelled && storedSection) reset(fromApi(storedSection));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // `reset` is stable, so this runs when the case or the stored section changes.
  }, [caseId, storedSection, reset]);

  /* 3. VALIDATE -> 4. EXTRACT -> 5. SAVE -> 6. NAVIGATE -------------------- */
  const onSubmit = handleSubmit(
    async (values) => {
      if (!caseId) {
        toast.error("Case ID not found. Please refresh.");
        return;
      }

      setIsSubmitting(true);
      try {
        await Axios.post(
          `/cases/${caseId}/questionnaire/matrimonial-agreement`,
          toPayload(values),
        );
        await dispatch(getCasesDetails(caseId));
        // Submitting stays on until the toast closes and the next page opens,
        // so the same answers cannot be posted twice during the countdown.
        showSavedToast({
          title: "Matrimonial agreement saved.",
          description: "Moving to Final Review & Confirmation...",
          onClose: () => router.push(NEXT_STEP),
        });
      } catch (error) {
        toast.error(getErrorMessage(error, "Failed to save matrimonial agreement intentions."));
        setIsSubmitting(false);
      }
    },
    (fieldErrors) => focusFirstError(fieldErrors),
  );

  /**
   * Every answer, watched: each choice decides which follow-up box is asked,
   * and the complexity gates decide whether the overview is asked.
   */
  const values = useWatch({ control, defaultValue: DEFAULT_FORM }) as MatrimonialForm;

  /** Recording inheritance details opens the register with one row ready. */
  const inheritanceSelection = register("inheritanceSelection", {
    onChange: (event) => {
      if (event.target.value === "LogDetails") {
        if (getValues("inheritanceEntries").length === 0) {
          setValue("inheritanceEntries", [blankInheritance()]);
        }
      } else {
        setValue("inheritanceEntries", []);
      }
    },
  });

  const hasSpecialCircumstances = Object.values(values.specialCircumstances ?? {}).some(
    (value) => value === "Yes",
  );
  const summary = errorSummary(errors);
  const livePayload = SHOW_PAYLOAD_PREVIEW ? toPayload(getValues()) : null;

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-sm font-medium text-slate-500">Loading your information...</p>
      </div>
    );
  }

  /* ---------------------------------------------------------------------- */
  /*  The form body, shown whether or not it can be edited                   */
  /* ---------------------------------------------------------------------- */

  const formBody = (
    <div className="space-y-8">
      {/* ===================== Our matrimonial agreement ==================== */}
      <div>
        <TrackHeader>Our Matrimonial Agreement</TrackHeader>

        <div className="space-y-8">
          {/* 1. Future acquired assets & debts */}
          <Question
            index={0}
            icon={<PackagePlus />}
            title={<>Future Acquired Assets &amp; Debts</>}
            info={TIPS.futureAssets}
          >
            <label className={labelClasses}>
              1. How should future assets or debts acquired in either of your sole names after the
              marriage ceremony be treated if you separate?
            </label>
            <ChoiceCards
              name="futureAssetsTreatment"
              value={values.futureAssetsTreatment}
              options={FUTURE_ASSETS_OPTIONS}
              registration={register("futureAssetsTreatment")}
            />
            {values.futureAssetsTreatment === "Custom" && (
              <NestedBlock>
                <BoxedField
                  label="Custom Future Asset Allocation Rules"
                  htmlFor="customFutureAssets"
                  required
                  hasError={!!errors.customFutureAssets}
                >
                  <textarea
                    id="customFutureAssets"
                    rows={3}
                    required
                    placeholder="Describe alternative asset routing configurations..."
                    className={boxedTextareaClasses}
                    {...register("customFutureAssets")}
                  />
                </BoxedField>
                <FieldError
                  path="customFutureAssets"
                  error={errors.customFutureAssets?.message}
                />
                <div className={captionClasses}>
                  Describe how future assets should be managed (e.g., keeping individual
                  investments separate but sharing any assets bought for family use).
                </div>
              </NestedBlock>
            )}
          </Question>

          {/* 2. Future gifts */}
          <Question
            index={1}
            icon={<Gift />}
            title="Future Gifts Treatment"
            info={TIPS.futureGifts}
          >
            <label className={labelClasses}>
              2. If one of you is specifically gifted a significant item or sum of money by a third
              party during the marriage, how should it be treated?
            </label>
            <ChoiceCards
              name="futureGiftsTreatment"
              value={values.futureGiftsTreatment}
              options={FUTURE_GIFTS_OPTIONS}
              registration={register("futureGiftsTreatment")}
            />
            {values.futureGiftsTreatment === "Custom" && (
              <NestedBlock>
                <BoxedField
                  label="Custom Rules for Personal Gifts"
                  htmlFor="customFutureGifts"
                  required
                  hasError={!!errors.customFutureGifts}
                >
                  <textarea
                    id="customFutureGifts"
                    rows={3}
                    required
                    placeholder="Define exactly how third-party gifts should be treated if you separate..."
                    className={boxedTextareaClasses}
                    {...register("customFutureGifts")}
                  />
                </BoxedField>
                <FieldError
                  path="customFutureGifts"
                  error={errors.customFutureGifts?.message}
                />
              </NestedBlock>
            )}
          </Question>

          {/* 3. Future inheritances */}
          <Question
            index={2}
            icon={<Landmark />}
            title="Future Inheritances"
            info={TIPS.inheritances}
          >
            <label className={labelClasses}>
              3. Do either of you expect to receive a family inheritance, or do you have a pending
              inheritance currently in probate?
            </label>
            <ChoiceCards
              name="inheritanceSelection"
              value={values.inheritanceSelection}
              options={INHERITANCE_OPTIONS}
              registration={inheritanceSelection}
            />

            {values.inheritanceSelection === "LogDetails" && (
              <div className="mt-4 rounded-xl border border-[#E7E7F2] bg-white/70 p-4">
                <div className="mb-3 text-xs font-bold uppercase tracking-wider text-[#9494AA]">
                  Expected &amp; Pending Inheritance Register
                </div>

                <FieldError
                  path="inheritanceEntries"
                  error={listError(errors)}
                  className="mb-3"
                />

                {inheritances.fields.map((row, index) => {
                  const current = values.inheritanceEntries?.[index];
                  const rowPath = `inheritanceEntries.${index}`;
                  const issues = rowIssues(errors, index);
                  const issueList = Object.entries(issues);

                  return (
                    <div
                      key={row.id}
                      className={`relative mb-3 rounded-lg border bg-white p-4 ${
                        issueList.length > 0
                          ? "border-rose-300 ring-1 ring-rose-200"
                          : "border-[#E7E7F2]"
                      }`}
                    >
                      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#EEF2FF] text-[11px] font-bold text-[#4F46E5]">
                            {index + 1}
                          </span>
                          <span className="truncate text-[13.5px] font-bold text-slate-900">
                            {current?.composition?.trim() || "Inheritance Entry"}
                          </span>
                        </div>
                        <button
                          type="button"
                          aria-label="Remove inheritance entry"
                          onClick={() => inheritances.remove(index)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-sm text-slate-400 transition hover:bg-red-50 hover:text-red-500 cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>

                      <SectionSubHeading first>RECIPIENT &amp; STATUS</SectionSubHeading>
                      <div className="mb-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        <DownwardSelect
                          name={`${rowPath}.recipientPartner`}
                          label="Recipient Partner"
                          required
                          value={current?.recipientPartner ?? ""}
                          onChange={(next) =>
                            setValue(`${rowPath}.recipientPartner` as Path, next, {
                              shouldDirty: true,
                              shouldTouch: true,
                              shouldValidate: form.formState.submitCount > 0,
                            })
                          }
                          options={recipientOptions}
                          placeholder="Select Recipient"
                        />

                        <DownwardSelect
                          name={`${rowPath}.inheritanceStatus`}
                          label="Inheritance Status"
                          required
                          value={current?.inheritanceStatus ?? ""}
                          onChange={(next) =>
                            setValue(`${rowPath}.inheritanceStatus` as Path, next, {
                              shouldDirty: true,
                              shouldTouch: true,
                              shouldValidate: form.formState.submitCount > 0,
                            })
                          }
                          options={[
                            { value: "FutureExpectation", label: "Expected" },
                            {
                              value: "PendingProbate",
                              label: "Pending (in probate or settlement)",
                            },
                            { value: "Received", label: "Received" },
                          ]}
                          placeholder="Select Status"
                        />
                      </div>

                      <div className="mb-3.5">
                        <BoxedField label="Inheritance Composition" required>
                          <WrappedInput
                            type="text"
                            required
                            placeholder="e.g., Family estate, cash, property or real estate portfolio"
                            {...register(`${rowPath}.composition` as Path)}
                          />
                        </BoxedField>
                      </div>

                      {current?.inheritanceStatus === "FutureExpectation" && (
                        <div className="mb-3.5 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-[12px] leading-relaxed text-amber-900">
                          As this inheritance is only expected, any amount and value you enter
                          are estimates.
                        </div>
                      )}
                      {current?.inheritanceStatus === "Received" && (
                        <div className="mb-3.5 rounded-lg border border-indigo-100 bg-indigo-50/60 px-3.5 py-2.5 text-[12px] leading-relaxed text-indigo-900">
                          As this inheritance has been received, you can enter the actual amount
                          or its current estimated value.
                        </div>
                      )}

                      <SectionSubHeading>VALUATION &amp; ESTIMATE</SectionSubHeading>
                      <div
                        className={`mb-3.5 grid grid-cols-1 gap-3.5 ${
                          current?.originalCurrency === "GBP" ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"
                        }`}
                      >
                        <BoxedField
                          label="Inheritance Amount (optional)"
                          info={INHERITANCE_AMOUNT_TOOLTIP}
                        >
                          <WrappedInput
                            type="number"
                            min={0}
                            placeholder={
                              current?.inheritanceStatus === "FutureExpectation"
                                ? "Estimated amount"
                                : "Amount"
                            }
                            className={noSpinnerClass}
                            {...register(`${rowPath}.originalAmount` as Path, {
                              // In GBP the amount is its own estimated pound value.
                              onChange: (e) => {
                                if (getValues(`${rowPath}.originalCurrency` as Path) === "GBP") {
                                  setValue(`${rowPath}.gbpEquivalent` as Path, e.target.value);
                                }
                              },
                            })}
                          />
                        </BoxedField>
                        <DownwardSelect
                          name={`${rowPath}.originalCurrency`}
                          label="Currency"
                          value={current?.originalCurrency ?? "GBP"}
                          onChange={(next) => {
                            setValue(`${rowPath}.originalCurrency` as Path, next, {
                              shouldDirty: true,
                              shouldTouch: true,
                            });
                            setValue(
                              `${rowPath}.gbpEquivalent` as Path,
                              next === "GBP"
                                ? getValues(`${rowPath}.originalAmount` as Path)
                                : "",
                            );
                          }}
                          options={CURRENCIES}
                          placeholder="Select currency"
                        />
                        {current?.originalCurrency !== "GBP" && (
                          <BoxedField label="Estimated Value (£) (recommended)">
                            <WrappedInput
                              type="number"
                              min={0}
                              placeholder="Approximate £ equivalent"
                              className={noSpinnerClass}
                              {...register(`${rowPath}.gbpEquivalent` as Path)}
                            />
                          </BoxedField>
                        )}
                      </div>
                      {current?.originalCurrency !== "GBP" && (
                        <p className="-mt-2 mb-3.5 text-[11.5px] leading-relaxed text-slate-500">
                          Please enter an approximate GBP equivalent yourself. We do not convert
                          amounts using a live exchange rate.
                        </p>
                      )}

                      <div className="mb-3.5">
                        <BoxedField
                          label="Basis of Estimate (optional)"
                          info={INHERITANCE_BASIS_TOOLTIP}
                        >
                          <textarea
                            rows={2}
                            placeholder="e.g., estimated valuation, valuation date, exchange rate or supporting information"
                            className={boxedTextareaClasses}
                            {...register(`${rowPath}.basisOfEstimate` as Path)}
                          />
                        </BoxedField>
                      </div>

                      <div>
                        <SectionSubHeading>AGREEMENT PREFERENCE</SectionSubHeading>
                        <FieldQuestionLabel required info={TIPS.treatment}>
                          How should this inheritance be treated?
                        </FieldQuestionLabel>
                        <DownwardSelect
                          name={`${rowPath}.treatment`}
                          value={current?.treatment ?? ""}
                          onChange={(next) =>
                            setValue(`${rowPath}.treatment` as Path, next, {
                              shouldDirty: true,
                              shouldTouch: true,
                              shouldValidate: form.formState.submitCount > 0,
                            })
                          }
                          options={INHERITANCE_TREATMENTS}
                          placeholder="Select an option..."
                          title={TIPS.treatment}
                          className="bg-white min-h-[42px] h-[42px] py-2 text-[13px]"
                        />

                        {current?.treatment === "Contribution" && (
                          <NestedBlock>
                            <BoxedField label="Contribution Formula" required>
                              <WrappedInput
                                type="text"
                                required
                                placeholder="Explain contribution arrangement"
                                {...register(`${rowPath}.contributionText` as Path)}
                              />
                            </BoxedField>
                          </NestedBlock>
                        )}

                        {current?.treatment === "Percentage" && (
                          <NestedBlock>
                            <BoxedField label="Percentage Split" required>
                              <WrappedInput
                                type="number"
                                min={0}
                                max={100}
                                required
                                placeholder="Percentage (%)"
                                className={noSpinnerClass}
                                {...register(`${rowPath}.percentageValue` as Path)}
                              />
                            </BoxedField>
                          </NestedBlock>
                        )}

                        {current?.treatment === "Custom" && (
                          <NestedBlock>
                            <BoxedField
                              label="Custom Arrangement"
                              required
                              info={TIPS.customTreatment}
                            >
                              <textarea
                                rows={2}
                                required
                                placeholder="Describe your custom inheritance arrangement."
                                className={boxedTextareaClasses}
                                {...register(`${rowPath}.customText` as Path)}
                              />
                            </BoxedField>
                          </NestedBlock>
                        )}
                      </div>

                      {/* The row's boxes are written out one by one here, so
                          what it is still missing is listed once, at its foot. */}
                      {issueList.length > 0 && (
                        <div
                          role="alert"
                          data-error-path={rowPath}
                          className="mt-3 rounded-lg border border-rose-200 bg-rose-50/70 px-3.5 py-2.5"
                        >
                          <ul className="space-y-1 text-[11.5px] font-medium leading-snug text-rose-700">
                            {issueList.map(([field, message]) => (
                              <li key={field}>{message}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() => inheritances.append(blankInheritance())}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[#6D28D9] bg-white px-4 py-2.5 text-sm font-semibold text-[#6D28D9] transition hover:border-solid hover:bg-[#EDE9FE]/40"
                >
                  + Add Inheritance Entry
                </button>
              </div>
            )}
          </Question>

          {/* 4. Spousal maintenance */}
          <Question
            index={3}
            icon={<Scale />}
            title="Spousal Maintenance Waiver"
            info={TIPS.spousal}
          >
            <label className={labelClasses}>
              4. If the marriage dissolves, what is your intention regarding ongoing spousal
              maintenance (financial support paid from one ex-partner to the other)?
            </label>
            <ChoiceCards
              name="spousalMaintenanceIntention"
              value={values.spousalMaintenanceIntention}
              options={SPOUSAL_MAINTENANCE_OPTIONS}
              registration={register("spousalMaintenanceIntention")}
            />
            {values.spousalMaintenanceIntention === "Custom" && (
              <NestedBlock>
                <BoxedField
                  label="Custom Spousal Support Maintenance Formula"
                  htmlFor="customSpousalMaintenance"
                  required
                  hasError={!!errors.customSpousalMaintenance}
                >
                  <textarea
                    id="customSpousalMaintenance"
                    rows={3}
                    required
                    placeholder="Describe how potential ongoing structural maintenance should be calculated..."
                    className={boxedTextareaClasses}
                    {...register("customSpousalMaintenance")}
                  />
                </BoxedField>
                <FieldError
                  path="customSpousalMaintenance"
                  error={errors.customSpousalMaintenance?.message}
                />
              </NestedBlock>
            )}
          </Question>

          {/* 5. Critical illness safeguards */}
          <Question
            index={4}
            icon={<HeartPulse />}
            title="Critical Illness Safeguards"
            info={TIPS.illness}
          >
            <label className={labelClasses}>
              5. If one partner suffers a permanent, career-ending illness or disability during the
              marriage, should the terms of this separation agreement be modified?
            </label>
            <ChoiceCards
              name="criticalIllnessSafeguard"
              value={values.criticalIllnessSafeguard}
              options={CRITICAL_ILLNESS_OPTIONS}
              registration={register("criticalIllnessSafeguard")}
            />
            {values.criticalIllnessSafeguard === "Custom" && (
              <NestedBlock>
                <BoxedField
                  label="Specific Safe-Guard / Adjustment Exception Parameters"
                  htmlFor="customHealthSafeguards"
                  required
                  hasError={!!errors.customHealthSafeguards}
                >
                  <textarea
                    id="customHealthSafeguards"
                    rows={3}
                    required
                    placeholder="Outline structural exceptions or asset readjustments if severe medical conditions arise..."
                    className={boxedTextareaClasses}
                    {...register("customHealthSafeguards")}
                  />
                </BoxedField>
                <FieldError
                  path="customHealthSafeguards"
                  error={errors.customHealthSafeguards?.message}
                />
              </NestedBlock>
            )}
          </Question>

          {/* 6. Death & Wills alignment */}
          <Question
            index={5}
            icon={<FileSignature />}
            title={<>Death &amp; Wills Alignment</>}
            info={TIPS.wills}
          >
            <label className={labelClasses}>
              6. Do you expect what you leave each other in your Wills to match how your assets are
              split in this agreement?
            </label>
            <p className={helpClasses}>
              This agreement primarily governs what happens in the event of a separation or
              divorce, not death. However, it is strongly advisable that you create or update your
              Wills once married.
            </p>
            <ChoiceCards
              name="deathWillsAlignment"
              value={values.deathWillsAlignment}
              options={DEATH_WILLS_OPTIONS}
              registration={register("deathWillsAlignment")}
            />
          </Question>

          {/* 7. Review triggers */}
          <Question
            index={6}
            icon={<CalendarClock />}
            title="Agreement Review Triggers"
            info={TIPS.review}
          >
            <label className={labelClasses}>
              7. When should this agreement be automatically reviewed or updated?
            </label>
            <p className={helpClasses}>
              A nuptial agreement is legally stronger if reviewed during major life changes.
            </p>
            <ChoiceCards
              name="reviewTriggerType"
              value={values.reviewTriggerType}
              options={REVIEW_TRIGGER_OPTIONS}
              registration={register("reviewTriggerType")}
            />

            {values.reviewTriggerType === "Standard" && (
              <NestedBlock>
                <p className="mb-3 text-xs font-semibold text-[#1E1B3C]">
                  Specify which milestones apply:
                </p>
                <div className="space-y-2">
                  {MILESTONE_OPTIONS.map((milestone) => (
                    <label
                      key={milestone.value}
                      htmlFor={`standardMilestones_${milestone.value}`}
                      className="flex cursor-pointer items-center gap-2.5 text-sm text-[#1E1B3C]"
                    >
                      <input
                        type="checkbox"
                        id={`standardMilestones_${milestone.value}`}
                        value={milestone.value}
                        className="rounded text-[#6D28D9] focus:ring-[#6D28D9]"
                        {...register("standardMilestones")}
                      />
                      <span>{milestone.label}</span>
                    </label>
                  ))}
                </div>
                <FieldError
                  path="standardMilestones"
                  error={errorAt(errors, "standardMilestones")}
                  className="mt-2"
                />
              </NestedBlock>
            )}

            {values.reviewTriggerType === "Custom" && (
              <NestedBlock>
                <BoxedField
                  label="Our review milestones"
                  htmlFor="customReviewTriggers"
                  required
                  hasError={!!errors.customReviewTriggers}
                >
                  <textarea
                    id="customReviewTriggers"
                    rows={3}
                    required
                    placeholder="e.g., Every 3 years, or if we relocate outside the UK permanently..."
                    className={boxedTextareaClasses}
                    {...register("customReviewTriggers")}
                  />
                </BoxedField>
                <FieldError
                  path="customReviewTriggers"
                  error={errors.customReviewTriggers?.message}
                />
              </NestedBlock>
            )}
          </Question>
        </div>
      </div>

      {/* ============ Special circumstances & case complexity =============== */}
      <div className="border-t border-[#EDEDF5] pt-8">
        <TrackHeader>Special Circumstances &amp; Case Complexity</TrackHeader>

        <div className="mb-6 rounded-lg border border-[#C7D2FE] bg-[#EEF2FF] p-4 text-sm font-medium leading-relaxed text-[#4338CA]">
          <strong>⚠️ Enforceability Assessment Notice:</strong> To guarantee the strict compliance
          standards of UK family courts, our legal review parameters must scan for special
          operational complexities. Please answer the system indicators below.
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {COMPLEXITY_GATES.map((gate, index) => {
            const Icon = gate.icon;
            return (
              <div key={gate.key} className={groupClasses}>
                <div className="flex items-center gap-3.5 mb-3.5">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${
                      SECTION_BADGES[index % SECTION_BADGES.length]
                    } text-white shadow-md ring-1 ring-white/20 ring-inset [&>svg]:h-5.5 [&>svg]:w-5.5 [&>svg]:stroke-[2.2] [&>svg]:text-white [&>svg]:drop-shadow-xs`}
                  >
                    <Icon />
                  </div>
                  <h3 className="text-base sm:text-[17px] font-bold text-slate-900 tracking-tight">
                    {gate.tag}
                  </h3>
                </div>
                <label className="mb-3 block text-[13.5px] sm:text-[14px] font-bold text-slate-900 leading-relaxed">
                  {gate.question}
                </label>
                <YesNoCards
                  name={gate.key}
                  value={values.specialCircumstances?.[gate.key] ?? "No"}
                  registration={register(`specialCircumstances.${gate.key}` as Path)}
                />
              </div>
            );
          })}
        </div>

        <div
          className={`mt-6 rounded-r-xl border border-l-4 p-5 md:p-6 ${
            hasSpecialCircumstances
              ? "border-[#FBD5D5] border-l-red-500 bg-red-50/40"
              : "border-[#E7E7F2] border-l-indigo-500 bg-slate-50/60"
          }`}
        >
          <span
            className={`mb-3 inline-block rounded-full px-3 py-1 text-[0.7rem] font-bold uppercase tracking-wider ${
              hasSpecialCircumstances ? "bg-red-100 text-red-700" : "bg-indigo-100 text-indigo-700"
            }`}
          >
            Additional context
          </span>
          <div className="flex items-center gap-2">
            <label
              htmlFor="specialCircumstancesOverview"
              className={`block text-sm font-bold ${
                hasSpecialCircumstances ? "text-red-700" : "text-slate-900"
              }`}
            >
              Additional Information for Your Legal Team
              {!hasSpecialCircumstances && (
                <span className="ml-1 font-normal text-slate-500">(optional)</span>
              )}
            </label>
            <Tooltip text={TIPS.overview} />
          </div>
          <p className="mt-1 text-[12.5px] leading-relaxed text-slate-600">
            Please provide any additional information about the circumstances you have identified
            above. This will help your legal team understand your situation and determine whether
            further information or legal consideration is required.
          </p>
          <div className="mt-3">
            <BoxedField
              label={
                hasSpecialCircumstances
                  ? "Additional Information for Your Legal Team"
                  : "Additional Information for Your Legal Team (optional)"
              }
              htmlFor="specialCircumstancesOverview"
              hasError={!!errors.specialCircumstancesOverview}
            >
              <textarea
                id="specialCircumstancesOverview"
                rows={4}
                placeholder="Please provide any relevant details about your circumstances..."
                className={boxedTextareaClasses}
                {...register("specialCircumstancesOverview")}
              />
            </BoxedField>
          </div>
          <FieldError
            path="specialCircumstancesOverview"
            error={errors.specialCircumstancesOverview?.message}
          />
        </div>
      </div>
    </div>
  );

  /** The same Back button on both the editable and the read-only footer. */
  const backButton = (
    <button
      type="button"
      onClick={() => router.push(PREVIOUS_STEP)}
      className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 hover:text-slate-900"
    >
      ← Back
    </button>
  );

  return (
    <>
    {/* Testing aid: loads sample answers into the form, as a saved section would. */}
    <FillDummyDataButton
      onFill={() => reset(fromApi(dummyMatrimonialAgreement()))}
      disabled={!canEdit}
    />
    <div className="min-h-full bg-[#F8FAFC] px-3 py-5 sm:px-8 sm:py-8 lg:px-12">
      <div className="mx-auto max-w-5xl">
        {/* ------------------------------ Header ------------------------------ */}
        <header className="mb-7 flex items-start justify-between gap-6">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-50 to-purple-50 px-3 py-1 text-[11.5px] font-semibold text-indigo-700 border border-indigo-100/90 shadow-2xs">
                {STEP_LABEL}
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F89AA8] via-[#E28691] to-[#C0374F] text-white shadow-md shadow-slate-900/10 ring-1 ring-white/30 ring-inset">
                <HeartHandshake className="h-5.5 w-5.5 text-white stroke-[2.2] drop-shadow-xs" />
              </div>
              <h1 className="text-2xl sm:text-[27px] font-bold tracking-tight text-slate-900">
                Matrimonial Agreement &amp; Intentions
              </h1>
            </div>

            <p className="mt-2 sm:pl-[58px] max-w-2xl text-[13.5px] leading-relaxed text-[#64748B]">
              Please define your joint intentions and agreed approach regarding future assets,
              gifts and inheritances, ongoing maintenance, and regular agreement review under
              English law.
            </p>
          </div>

          <HeaderIllustration />
        </header>

        <JointStatusBanner isReviewPage={false} />

        {canEdit ? (
          <form onSubmit={onSubmit} className="mt-6 space-y-6">
            {formBody}

            {/* ---------------------------- Footer --------------------------- */}
            <footer className="mt-8 flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between border-t border-slate-200/80">
              <button
                type="button"
                onClick={() => router.push(DASHBOARD)}
                className="text-[13.5px] font-semibold text-[#5B4DF5] transition hover:text-[#4338CA] text-left cursor-pointer"
              >
                Save and exit
              </button>

              <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
                {summary && (
                  <p
                    role="alert"
                    className="flex items-center gap-2 text-[12.5px] font-semibold text-rose-600 sm:mr-1"
                  >
                    <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {summary}
                  </p>
                )}
                {backButton}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex h-[42px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-[#5B4DF5] hover:from-indigo-700 hover:to-[#4E3EEA] px-7 text-[13.5px] font-semibold text-white shadow-md shadow-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/30 transition-all focus:outline-none focus:ring-2 focus:ring-[#5B4DF5]/30 disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting ? "Saving..." : "Save & Continue to Final Review →"}
                </button>
              </div>
            </footer>
          </form>
        ) : (
          <div className="mt-6 space-y-6">
            <fieldset disabled className="m-0 border-0 p-0 space-y-6">
              {formBody}
            </fieldset>

            <div className="mt-8 flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between border-t border-slate-200/80">
              <button
                type="button"
                onClick={() => router.push(DASHBOARD)}
                className="text-[13.5px] font-semibold text-[#5B4DF5] transition hover:text-[#4338CA] text-left cursor-pointer"
              >
                Save and exit
              </button>

              <div className="flex items-center gap-3">
                {backButton}
                <button
                  type="button"
                  onClick={() => router.push(NEXT_STEP)}
                  className="inline-flex h-[42px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-[#5B4DF5] hover:from-indigo-700 hover:to-[#4E3EEA] px-7 text-[13.5px] font-semibold text-white shadow-md shadow-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/30 transition-all focus:outline-none focus:ring-2 focus:ring-[#5B4DF5]/30 cursor-pointer"
                >
                  Continue to Final Review →
                </button>
              </div>
            </div>
          </div>
        )}

        {livePayload && (
          <pre className="mt-8 overflow-auto rounded-xl bg-slate-900 p-4 text-xs text-emerald-300">
            {JSON.stringify(livePayload, null, 2)}
          </pre>
        )}
      </div>
    </div>
    </>
  );
}