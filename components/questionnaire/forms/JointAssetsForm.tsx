"use client";

/**
 * components/questionnaire/forms/JointAssetsForm.tsx
 *
 * Shared by the couple's joint questionnaire, the staff "Update case" pages and
 * the case detail Forms tab. Where the answers come from and what a submit
 * does are props: see ./sectionForm.ts (and JointSectionFormProps below).
 *
 * Step 1 of 4 of the joint information - Shared Assets
 * Stack: Next.js (App Router) + react-hook-form + zod + lucide-react + Tailwind
 *
 * DATA FLOW
 *   1. LOAD     GET /cases/{caseId}/section/jointInformation
 *                               -> fromApi() -> reset(form values)
 *   2. EDIT     react-hook-form holds the answers; each asset list is a useFieldArray
 *   3. VALIDATE jointAssetsSchema (below) through zodResolver, on submit only
 *   4. EXTRACT  toPayload(): the flat object the API expects
 *   5. SAVE     POST /cases/{caseId}/questionnaire/joint-assets
 *   6. NAVIGATE the saved toast's countdown moves on to the joint income form
 *
 * The living arrangements come first, then six asset cards of the same shape:
 * a yes/no question and a register of rows that opens when the answer is yes.
 * A row shows what it is missing as one list at its foot rather than a message
 * under every box. Everything this page needs is in this file.
 */

import React from "react";
import Link from "next/link";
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
import {
  ArrowLeft,
  Boxes,
  Briefcase,
  Building2,
  ChartColumnIncreasing,
  ChevronDown,
  FileText,
  Gem,
  Home,
  Loader2,
  MoreHorizontal,
  Trash2,
  TriangleAlert,
  Users,
} from "lucide-react";
import {
  pageInnerClass,
  pageShellClass,
  useSectionFormSync,
  type SectionFormProps,
} from "./sectionForm";
import { Tooltip } from "@/components/questionnaire/QuestionnaireUI";

/* -------------------------------------------------------------------------- */
/*  Config                                                                     */
/* -------------------------------------------------------------------------- */


/** Set to true while developing to see the extracted payload under the form. */
const SHOW_PAYLOAD_PREVIEW = false;

type Option = { value: string; label: string };

const LIVING_ARRANGEMENTS: { value: string; label: string; icon: React.ElementType }[] = [
  { value: "Separate", label: "We currently live separately", icon: Home },
  { value: "Rent", label: "We rent a home together", icon: Home },
  { value: "OneOwner", label: "We live in a home owned by one of us", icon: Home },
  { value: "Joint", label: "We live in a home we jointly own", icon: Home },
  { value: "ThirdParty", label: "We live with family or third parties", icon: Users },
  { value: "Other", label: "Other (please specify)", icon: MoreHorizontal },
];

const PROPERTY_TYPES: Option[] = [
  { value: "House", label: "House" },
  { value: "Flat", label: "Flat / Apartment" },
  { value: "Commercial", label: "Commercial property" },
  { value: "Land", label: "Land / Building plot" },
  { value: "Agricultural", label: "Agricultural / Farm property" },
  { value: "HolidayHome", label: "Holiday home" },
  { value: "BuyToLet", label: "Buy-to-let / Rental property" },
  { value: "Other", label: "Other" },
];

const OWNERSHIP_MODES: Option[] = [
  { value: "Solely", label: "Solely Owned" },
  { value: "Jointly", label: "Jointly Owned (with family, business partners, etc.)" },
  { value: "Other", label: "Other (please specify)" },
];

const THIRD_PARTY_OPTIONS: Option[] = [
  { value: "No", label: "No" },
  { value: "Yes", label: "Yes" },
];

const ACCOUNT_HOLDERS: Option[] = [
  { value: "Partner1", label: "Partner 1" },
  { value: "Partner2", label: "Partner 2" },
  { value: "Joint", label: "Joint" },
];

const ACCOUNT_TYPES: Option[] = [
  { value: "Current", label: "Current Account" },
  { value: "Savings", label: "Savings Account" },
  { value: "ISA", label: "ISA" },
  { value: "Investment", label: "Investment Portfolio" },
  { value: "Other", label: "Other" },
];

const ENTITY_TYPES: Option[] = [
  { value: "Ltd", label: "Limited Company (Ltd)" },
  { value: "LLP", label: "LLP" },
  { value: "Sole", label: "Sole Trader" },
  { value: "Partnership", label: "Partnership" },
];

const IP_TYPES: Option[] = [
  { value: "Patent", label: "Patent" },
  { value: "Website", label: "Website / Online Platform" },
  { value: "Trademark", label: "Trademark" },
  { value: "Copyright", label: "Copyright" },
  { value: "Software", label: "Software / Source Code" },
  { value: "Domain", label: "Domain Name" },
  { value: "Licence", label: "Licence / Royalty Rights" },
  { value: "Design", label: "Registered Design" },
  { value: "Other", label: "Other" },
];

const CHATTEL_CATEGORIES: Option[] = [
  { value: "Vehicles", label: "Motor Vehicles" },
  { value: "Luxury", label: "Luxury Items" },
  { value: "Art", label: "Fine Art & Collectibles" },
  { value: "Digital", label: "Digital Assets" },
  { value: "Other", label: "Other Physical Property" },
];

/** A joint asset is always shared somehow, so "keep separate" is not offered. */
const SHARED_TREATMENTS: Option[] = [
  { value: "ShareEqually", label: "Share Equally (50/50)" },
  { value: "Contribution", label: "Split by Contribution" },
  { value: "Percentage", label: "Share by Percentage" },
  { value: "Custom", label: "Custom Arrangement" },
];

const TIPS = {
  living:
    "This section helps us understand your current circumstances. Property ownership details are collected separately below.",
  realEstate:
    "Include any property you jointly own or where both parties have a financial interest, regardless of whose name appears on the title deeds.",
  savings:
    "Include all jointly held bank accounts, ISAs, investment portfolios, and other shared financial accounts.",
  businesses:
    "Include any businesses, partnerships, or companies in which both parties have an ownership interest.",
  ip: "Intellectual property includes patents, trademarks, copyrights, software, websites, domain names, and royalty or licensing rights.",
  chattels:
    "Include jointly owned items with an estimated value exceeding £5,000, including vehicles, artwork, jewellery, and digital assets.",
  otherAssets:
    "Include any shared assets not listed elsewhere, including trust interests, foreign assets, inheritances, or future financial entitlements.",
  ownershipSplit:
    "Please provide the current ownership split as recorded in any legal or beneficial ownership arrangements.",
  thirdParty:
    "This includes loans or financial contributions from parents, family members, trusts, or any other third parties with an interest in the property.",
  justification:
    "Examples include a recent valuation, accountant estimate, Companies House filings, or a reasonable market estimate.",
  unsureValue:
    "An estimated value is sufficient. Your solicitor may request supporting information if a formal valuation becomes necessary.",
  treatment:
    "This records your current intentions. Your independent solicitors will review whether the proposed arrangements are appropriate and legally workable.",
  contribution:
    "Explain how ownership or future proceeds should be divided based on financial contributions made by each party.",
  percentage:
    "Specify the percentage allocation you would like applied to this asset (e.g., 60% / 40%).",
  custom:
    "Describe any bespoke arrangement you would like your solicitors to consider when preparing the draft agreement.",
};

const UNSURE_LABEL = "We are unsure of the current value.";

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

/** Every row records how the asset should be treated. */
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

/** The value is required unless the couple have said they do not know it. */
const checkValueOrUnsure =
  (field: "value" | "valueOfStake", message: string) =>
  (row: Record<string, unknown>, ctx: z.RefinementCtx) => {
    if (row.valueUnknown === true) return;
    if (!String(row[field] ?? "").trim()) {
      ctx.addIssue({ code: "custom", path: [field], message });
    }
  };

/** Rows carry the id the server stores them under. */
const rowShape = <T extends z.ZodRawShape>(shape: T) =>
  z.object({ id: z.string().optional(), ...shape });

const yesNo = z.enum(["Yes", "No"], { message: "Choose Yes or No" });

const sharedRealEstateRow = rowShape({
  addressLine1: requiredText("Address line 1", 160),
  addressLine2: optionalText(160),
  city: requiredText("Town / City", 100),
  region: optionalText(100),
  postcode: requiredText("Postcode / ZIP code", 16),
  country: requiredText("Country", 100),
  propertyType: requiredChoice("the property type"),
  propertyTypeOther: optionalText(120),
  value: optionalText(20),
  valueUnknown: z.boolean(),
  mortgageBalance: optionalAmount("Mortgage balance"),
  earlyPenalty: optionalAmount("Early penalty charges"),
  ownershipPercentage: optionalAmount("Ownership percentage"),
  ownershipMode: requiredChoice("who owns this property"),
  ownershipModeOther: optionalText(200),
  coOwnerDetails: optionalText(500),
  thirdPartyInterest: optionalText(60),
  thirdPartyDetail: optionalText(1000),
  ...treatmentShape,
})
  .superRefine(checkTreatment)
  .superRefine(
    checkValueOrUnsure("value", 'Enter the property value, or tick "I am unsure"'),
  )
  .superRefine((row, ctx) => {
    // Choosing "Other" asks the couple to say what they mean.
    if (row.propertyType === "Other" && !row.propertyTypeOther?.trim()) {
      ctx.addIssue({ code: "custom", path: ["propertyTypeOther"], message: "Enter the property type" });
    }
    if (row.ownershipMode === "Other" && !row.ownershipModeOther?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["ownershipModeOther"],
        message: "Describe how this property is owned",
      });
    }
  });

const sharedSavingsRow = rowShape({
  accountHolder: requiredChoice("whose account this is"),
  institution: requiredText("The bank or institution", 120),
  accountType: requiredChoice("the account type"),
  balance: requiredAmount("Balance"),
  ...treatmentShape,
}).superRefine(checkTreatment);

const sharedBusinessRow = rowShape({
  name: requiredText("The business name", 160),
  entityType: requiredChoice("the entity type"),
  turnover: optionalAmount("Turnover"),
  netProfit: optionalAmount("Net profit"),
  ownershipPercent: requiredAmount("The combined ownership percentage"),
  valueOfStake: optionalText(20),
  valueUnknown: z.boolean(),
  justification: optionalText(1000),
  directorLoanBalance: optionalAmount("Director loan balance"),
  ...treatmentShape,
})
  .superRefine(checkTreatment)
  .superRefine(
    checkValueOrUnsure(
      "valueOfStake",
      'Enter the value of the stake, or tick "I am unsure"',
    ),
  );

const sharedIPRow = rowShape({
  name: requiredText("The asset name", 160),
  ipType: requiredChoice("the type of intellectual property"),
  value: optionalText(20),
  valueUnknown: z.boolean(),
  registrationNumber: optionalText(80),
  description: optionalText(1000),
  ...treatmentShape,
}).superRefine(checkTreatment);

const sharedChattelRow = rowShape({
  description: requiredText("A description", 300),
  category: requiredChoice("the category"),
  value: optionalText(20),
  valueUnknown: z.boolean(),
  ...treatmentShape,
}).superRefine(checkTreatment);

const sharedOtherAssetRow = rowShape({
  description: requiredText("A description", 300),
  value: optionalText(20),
  valueUnknown: z.boolean(),
  ...treatmentShape,
}).superRefine(checkTreatment);

export const jointAssetsSchema = z
  .object({
    livingArrangement: requiredChoice("your living arrangement"),
    rentDuration: optionalText(120),
    monthlyRent: optionalAmount("Monthly rent"),
    thirdPartyDescription: optionalText(1000),
    otherDescription: optionalText(1000),

    hasSharedRealEstate: yesNo,
    sharedRealEstate: z.array(sharedRealEstateRow),
    hasSharedSavings: yesNo,
    sharedSavings: z.array(sharedSavingsRow),
    hasSharedBusinesses: yesNo,
    sharedBusinesses: z.array(sharedBusinessRow),
    hasSharedIP: yesNo,
    sharedIP: z.array(sharedIPRow),
    hasSharedChattels: yesNo,
    sharedChattels: z.array(sharedChattelRow),
    hasSharedOtherAssets: yesNo,
    sharedOtherAssets: z.array(sharedOtherAssetRow),
  })
  .superRefine((values, ctx) => {
    // Each living arrangement opens its own follow-up, and choosing it without
    // answering that leaves the question half-answered.
    if (values.livingArrangement === "Rent") {
      if (!values.rentDuration.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["rentDuration"],
          message: "Tell us how long you have been renting",
        });
      }
      if (!values.monthlyRent.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["monthlyRent"],
          message: "Enter the monthly rent",
        });
      }
    }
    if (values.livingArrangement === "ThirdParty" && !values.thirdPartyDescription.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["thirdPartyDescription"],
        message: "Describe the arrangement with the third party",
      });
    }
    if (values.livingArrangement === "Other" && !values.otherDescription.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["otherDescription"],
        message: "Describe your living arrangement",
      });
    }

    // Answering "yes" and then adding nothing leaves the question unanswered.
    const needsOne = (flag: string, list: unknown[], path: string, message: string) => {
      if (flag === "Yes" && list.length === 0) {
        ctx.addIssue({ code: "custom", path: [path], message });
      }
    };

    needsOne(
      values.hasSharedRealEstate,
      values.sharedRealEstate,
      "sharedRealEstate",
      "Add at least one property",
    );
    needsOne(values.hasSharedSavings, values.sharedSavings, "sharedSavings", "Add at least one account");
    needsOne(
      values.hasSharedBusinesses,
      values.sharedBusinesses,
      "sharedBusinesses",
      "Add at least one business",
    );
    needsOne(values.hasSharedIP, values.sharedIP, "sharedIP", "Add at least one asset");
    needsOne(values.hasSharedChattels, values.sharedChattels, "sharedChattels", "Add at least one item");
    needsOne(
      values.hasSharedOtherAssets,
      values.sharedOtherAssets,
      "sharedOtherAssets",
      "Add at least one asset",
    );
  });

export type JointAssetsForm = z.infer<typeof jointAssetsSchema>;
type ListKey =
  | "sharedRealEstate"
  | "sharedSavings"
  | "sharedBusinesses"
  | "sharedIP"
  | "sharedChattels"
  | "sharedOtherAssets";

/* -------------------------------------------------------------------------- */
/*  Blank rows                                                                 */
/* -------------------------------------------------------------------------- */

/** A row id in the shape the rest of the questionnaire uses. */
const makeId = (prefix: string) =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

const blankTreatment = {
  treatment: "",
  contributionText: "",
  percentageValue: "",
  customText: "",
};

const blankRealEstate = () => ({
  id: makeId("sre"),
  addressLine1: "",
  addressLine2: "",
  city: "",
  region: "",
  postcode: "",
  country: "",
  propertyType: "",
  propertyTypeOther: "",
  value: "",
  valueUnknown: false,
  mortgageBalance: "",
  earlyPenalty: "",
  ownershipPercentage: "",
  ownershipMode: "",
  ownershipModeOther: "",
  coOwnerDetails: "",
  thirdPartyInterest: "",
  thirdPartyDetail: "",
  ...blankTreatment,
});

const blankSavings = () => ({
  id: makeId("ssav"),
  accountHolder: "",
  institution: "",
  accountType: "",
  balance: "",
  ...blankTreatment,
});

const blankBusiness = () => ({
  id: makeId("sbiz"),
  name: "",
  entityType: "",
  turnover: "",
  netProfit: "",
  ownershipPercent: "",
  valueOfStake: "",
  valueUnknown: false,
  justification: "",
  directorLoanBalance: "",
  ...blankTreatment,
});

const blankIp = () => ({
  id: makeId("sip"),
  name: "",
  ipType: "",
  value: "",
  valueUnknown: false,
  registrationNumber: "",
  description: "",
  ...blankTreatment,
});

const blankChattel = () => ({
  id: makeId("schat"),
  description: "",
  category: "",
  value: "",
  valueUnknown: false,
  ...blankTreatment,
});

const blankOtherAsset = () => ({
  id: makeId("sother"),
  description: "",
  value: "",
  valueUnknown: false,
  ...blankTreatment,
});

const EMPTY_FORM: JointAssetsForm = {
  livingArrangement: "",
  rentDuration: "",
  monthlyRent: "",
  thirdPartyDescription: "",
  otherDescription: "",
  hasSharedRealEstate: "No",
  sharedRealEstate: [],
  hasSharedSavings: "No",
  sharedSavings: [],
  hasSharedBusinesses: "No",
  sharedBusinesses: [],
  hasSharedIP: "No",
  sharedIP: [],
  hasSharedChattels: "No",
  sharedChattels: [],
  hasSharedOtherAssets: "No",
  sharedOtherAssets: [],
};

/* -------------------------------------------------------------------------- */
/*  Data extraction: API section  <->  form values                             */
/* -------------------------------------------------------------------------- */

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
const flag = (value: unknown) => value === true;
const choice = (value: unknown): "Yes" | "No" => (value === "Yes" ? "Yes" : "No");
const rows = (value: unknown) =>
  (Array.isArray(value) ? value : []) as Record<string, unknown>[];

const treatmentFrom = (row: Record<string, unknown>) => ({
  treatment: text(row.treatment),
  contributionText: text(row.contributionText),
  percentageValue: text(row.percentageValue),
  customText: text(row.customText),
});

/** `jointInformation.jointAssets` -> the form values. */
export function fromApi(saved: Record<string, unknown> | undefined): JointAssetsForm {
  if (!saved) return EMPTY_FORM;

  return {
    livingArrangement: text(saved.livingArrangement),
    rentDuration: text(saved.rentDuration),
    monthlyRent: text(saved.monthlyRent),
    thirdPartyDescription: text(saved.thirdPartyDescription),
    otherDescription: text(saved.otherDescription),

    hasSharedRealEstate: choice(saved.hasSharedRealEstate),
    sharedRealEstate: rows(saved.sharedRealEstate).map((row) => ({
      id: text(row.id) || makeId("sre"),
      addressLine1: text(row.addressLine1),
      addressLine2: text(row.addressLine2),
      city: text(row.city),
      region: text(row.region),
      postcode: text(row.postcode),
      country: text(row.country),
      propertyType: text(row.propertyType),
      propertyTypeOther: text(row.propertyTypeOther),
      value: text(row.value),
      valueUnknown: flag(row.valueUnknown),
      mortgageBalance: text(row.mortgageBalance),
      earlyPenalty: text(row.earlyPenalty),
      ownershipPercentage: text(row.ownershipPercentage),
      ownershipMode: text(row.ownershipMode),
      ownershipModeOther: text(row.ownershipModeOther),
      coOwnerDetails: text(row.coOwnerDetails),
      thirdPartyInterest: text(row.thirdPartyInterest),
      thirdPartyDetail: text(row.thirdPartyDetail),
      ...treatmentFrom(row),
    })),

    hasSharedSavings: choice(saved.hasSharedSavings),
    sharedSavings: rows(saved.sharedSavings).map((row) => ({
      id: text(row.id) || makeId("ssav"),
      accountHolder: text(row.accountHolder),
      institution: text(row.institution),
      accountType: text(row.accountType),
      balance: text(row.balance),
      ...treatmentFrom(row),
    })),

    hasSharedBusinesses: choice(saved.hasSharedBusinesses),
    sharedBusinesses: rows(saved.sharedBusinesses).map((row) => ({
      id: text(row.id) || makeId("sbiz"),
      name: text(row.name),
      entityType: text(row.entityType),
      turnover: text(row.turnover),
      netProfit: text(row.netProfit),
      ownershipPercent: text(row.ownershipPercent),
      valueOfStake: text(row.valueOfStake),
      valueUnknown: flag(row.valueUnknown),
      justification: text(row.justification),
      directorLoanBalance: text(row.directorLoanBalance),
      ...treatmentFrom(row),
    })),

    hasSharedIP: choice(saved.hasSharedIP),
    sharedIP: rows(saved.sharedIP).map((row) => ({
      id: text(row.id) || makeId("sip"),
      name: text(row.name),
      ipType: text(row.ipType),
      value: text(row.value),
      valueUnknown: flag(row.valueUnknown),
      registrationNumber: text(row.registrationNumber),
      description: text(row.description),
      ...treatmentFrom(row),
    })),

    hasSharedChattels: choice(saved.hasSharedChattels),
    sharedChattels: rows(saved.sharedChattels).map((row) => ({
      id: text(row.id) || makeId("schat"),
      description: text(row.description),
      category: text(row.category),
      value: text(row.value),
      valueUnknown: flag(row.valueUnknown),
      ...treatmentFrom(row),
    })),

    hasSharedOtherAssets: choice(saved.hasSharedOtherAssets),
    sharedOtherAssets: rows(saved.sharedOtherAssets).map((row) => ({
      id: text(row.id) || makeId("sother"),
      description: text(row.description),
      value: text(row.value),
      valueUnknown: flag(row.valueUnknown),
      ...treatmentFrom(row),
    })),
  };
}

/** The form values -> the body posted to the questionnaire endpoint. */
export function toPayload(values: JointAssetsForm) {
  return {
    livingArrangement: values.livingArrangement,
    rentDuration: values.rentDuration,
    monthlyRent: values.monthlyRent,
    thirdPartyDescription: values.thirdPartyDescription,
    otherDescription: values.otherDescription,

    hasSharedRealEstate: values.hasSharedRealEstate,
    sharedRealEstate: values.sharedRealEstate,

    hasSharedSavings: values.hasSharedSavings,
    sharedSavings: values.sharedSavings,

    hasSharedBusinesses: values.hasSharedBusinesses,
    sharedBusinesses: values.sharedBusinesses,

    hasSharedIP: values.hasSharedIP,
    sharedIP: values.sharedIP,

    hasSharedChattels: values.hasSharedChattels,
    sharedChattels: values.sharedChattels,

    hasSharedOtherAssets: values.hasSharedOtherAssets,
    sharedOtherAssets: values.sharedOtherAssets,
  };
}

/* -------------------------------------------------------------------------- */
/*  Reading the form                                                           */
/* -------------------------------------------------------------------------- */

type Form = UseFormReturn<JointAssetsForm>;
type Path = FieldPath<JointAssetsForm>;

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

/** The message a list itself carries, e.g. "add at least one property". */
function listError(errors: unknown, key: ListKey): string | undefined {
  const node = (errors as Record<string, unknown> | undefined)?.[key] as
    | { message?: string; root?: { message?: string } }
    | undefined;
  return node?.root?.message ?? (typeof node?.message === "string" ? node.message : undefined);
}

/**
 * Everything one row is missing, as `field -> message`. This form writes its
 * rows out box by box, so a row shows one list at its foot rather than a
 * message under every box.
 */
function rowIssues(errors: unknown, key: ListKey, index: number): Record<string, string> {
  const list = (errors as Record<string, unknown> | undefined)?.[key];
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

/** Every control looks the same. Inside a row, nothing is tinted: the row's
 *  own list of what is missing sits at its foot instead. */
const inputClass = (extra = "") =>
  [
    "w-full rounded-xl border border-slate-200 bg-[#FBFBFE] px-4 py-3 text-[13.5px] font-medium text-slate-900",
    "transition-all duration-200 placeholder:text-slate-400 hover:border-slate-300",
    "focus:bg-white focus:border-[#6366F1] focus:ring-4 focus:ring-[#6366F1]/10 outline-none",
    "disabled:cursor-not-allowed disabled:opacity-70 min-h-[46px] h-[46px]",
    extra,
  ].join(" ");

/** The scalar answers above the registers do show their own message. */
const scalarInputClass = (hasError: boolean) =>
  [
    "w-full rounded-xl border px-4 py-3 text-[13.5px] font-medium text-slate-900 transition-all duration-200",
    "placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:ring-4 outline-none",
    "disabled:cursor-not-allowed disabled:opacity-70 min-h-[46px] h-[46px]",
    hasError
      ? "border-rose-300 bg-rose-50/40 focus:border-rose-400 focus:ring-rose-500/10"
      : "border-slate-200 bg-[#FBFBFE] focus:border-[#6366F1] focus:ring-[#6366F1]/10",
  ].join(" ");

const textareaClass = (hasError: boolean, extra = "") =>
  [
    "w-full rounded-xl border px-4 py-3 text-[13.5px] font-medium text-slate-900 transition-all duration-200",
    "placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:ring-4 outline-none",
    "disabled:cursor-not-allowed disabled:opacity-70 min-h-[90px] resize-y",
    hasError
      ? "border-rose-300 bg-rose-50/40 focus:border-rose-400 focus:ring-rose-500/10"
      : "border-slate-200 bg-[#FBFBFE] focus:border-[#6366F1] focus:ring-[#6366F1]/10",
    extra,
  ].join(" ");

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

/** One section of the form, boxed into its own card. */
function Section({
  icon,
  colorIndex,
  title,
  info,
  children,
}: {
  icon: React.ReactNode;
  colorIndex: number;
  title: string;
  info: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_24px_rgba(99,102,241,0.06)] hover:border-slate-300/90 transition-all duration-300">
      <div className="mb-5 flex items-center gap-3.5">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${
            SECTION_BADGES[colorIndex % SECTION_BADGES.length]
          } text-white shadow-md ring-1 ring-white/20 ring-inset [&>svg]:h-5.5 [&>svg]:w-5.5 [&>svg]:stroke-[2.2] [&>svg]:text-white [&>svg]:drop-shadow-xs`}
        >
          {icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-[17px] font-bold text-slate-900 tracking-tight">
              {title}
            </h2>
            <Tooltip text={info} />
          </div>
        </div>
      </div>
      <div className="[&>*:last-child]:mb-0">{children}</div>
    </section>
  );
}

/** The question above a group of answers. */
function QuestionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-3 block text-[14px] sm:text-[14.5px] font-bold tracking-tight text-slate-900 leading-relaxed">
      {children}
    </div>
  );
}

/** A grey aside explaining what a living arrangement means for the agreement. */
function InfoBanner({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-3 rounded-[10px] border border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
      {children}
    </div>
  );
}

/**
 * One choice, as a card. The radio itself is kept visually hidden inside the
 * label, so the whole card is clickable and the control can still take focus.
 */
function RadioCard({
  id,
  value,
  label,
  checked,
  icon: Icon,
  registration,
}: {
  id: string;
  value: string;
  label: string;
  checked: boolean;
  icon?: React.ElementType;
  registration: UseFormRegisterReturn;
}) {
  return (
    <label
      htmlFor={id}
      className={`group relative flex cursor-pointer items-center gap-3.5 rounded-xl border p-4 transition-all duration-200 ${
        checked
          ? "border-[#6366F1] bg-[#6366F1]/5 ring-2 ring-[#6366F1]/20 shadow-xs"
          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
      }`}
    >
      <input type="radio" id={id} value={value} className="sr-only" {...registration} />
      <span
        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200 ${
          checked
            ? "border-[#6366F1] bg-[#6366F1]"
            : "border-slate-300 bg-white group-hover:border-slate-400"
        }`}
      >
        {checked && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
      </span>
      {Icon && (
        <Icon
          className={`h-4.5 w-4.5 shrink-0 transition-colors ${
            checked ? "text-[#6366F1]" : "text-slate-400 group-hover:text-slate-600"
          }`}
        />
      )}
      <span
        className={`text-[13.5px] transition-colors ${
          checked
            ? "font-bold text-[#4338CA]"
            : "font-semibold text-slate-900 group-hover:text-black"
        }`}
      >
        {label}
      </span>
    </label>
  );
}

/** The Yes / No pair above a register. */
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
    <div className="mb-4 grid grid-cols-2 gap-4">
      {(["Yes", "No"] as const).map((option) => (
        <RadioCard
          key={option}
          id={`${name}_${option}`}
          value={option}
          label={option}
          checked={value === option}
          registration={registration}
        />
      ))}
    </div>
  );
}

/** The box a register of rows sits in, with the button that adds another. */
function MatrixBox({
  title,
  path,
  error,
  addLabel,
  onAdd,
  children,
}: {
  title: string;
  path: string;
  error?: string;
  addLabel: string;
  onAdd: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`mt-5 mb-5 rounded-2xl border p-5 sm:p-6 ${
        error ? "border-rose-300 bg-rose-50/40" : "border-slate-200/80 bg-slate-50/70"
      }`}
    >
      <div className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-500">
        {title}
      </div>
      <div className="space-y-4">{children}</div>
      <FieldError path={path} error={error} className="mt-3" />
      <button
        type="button"
        onClick={onAdd}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-indigo-300 bg-white px-5 py-3 text-[13.5px] font-semibold text-[#4F46E5] transition-all hover:border-indigo-500 hover:bg-indigo-50/60 shadow-2xs cursor-pointer"
      >
        + {addLabel}
      </button>
    </div>
  );
}

/**
 * One row of a register, with the button that removes it and, at its foot, the
 * list of everything the row is still missing.
 */
function RowItem({
  issues,
  path,
  onDelete,
  children,
}: {
  issues: Record<string, string>;
  path: string;
  onDelete: () => void;
  children: React.ReactNode;
}) {
  const issueList = Object.entries(issues);

  return (
    <div
      className={`relative rounded-xl border bg-white p-5 shadow-xs transition-all ${
        issueList.length > 0 ? "border-rose-300 ring-1 ring-rose-200" : "border-slate-200/90"
      }`}
    >
      <div className="mb-3.5 flex items-center justify-end">
        <button
          type="button"
          onClick={onDelete}
          aria-label="Remove item"
          title="Remove item"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-500 cursor-pointer"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      {children}

      {issueList.length > 0 && (
        <div
          role="alert"
          data-error-path={path}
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
}

/** A row of boxes inside one register row. */
function RowGrid({ columns, children }: { columns: string; children: React.ReactNode }) {
  return <div className={`mb-3.5 grid grid-cols-1 gap-3.5 ${columns}`}>{children}</div>;
}

/**
 * A value box with the "we are unsure" tick beside it. Ticking it empties the
 * box and takes the amount out of the question.
 */
function RowValue({
  form,
  rowPath,
  field,
  placeholder,
  value,
  unknown,
}: {
  form: Form;
  rowPath: string;
  field: "value" | "valueOfStake";
  placeholder: string;
  value: string;
  unknown: boolean;
}) {
  return (
    <div>
      <input
        type="number"
        id={`val_${rowPath.replace(/\./g, "_")}`}
        required={!unknown}
        disabled={unknown}
        placeholder={unknown ? "Value unknown" : placeholder}
        className={inputClass()}
        {...form.register(`${rowPath}.${field}` as Path)}
        value={unknown ? "" : value}
      />
      <div className="mt-2 flex items-center justify-between gap-2">
        <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-slate-600">
          <input
            type="checkbox"
            className="h-4 w-4 rounded-md border-slate-300 text-indigo-600 focus:ring-indigo-500 accent-indigo-600 cursor-pointer"
            {...form.register(`${rowPath}.valueUnknown` as Path)}
          />
          {UNSURE_LABEL}
        </label>
        <Tooltip text={TIPS.unsureValue} />
      </div>
      <small className="mt-1 block pl-6 text-[12px] leading-tight text-slate-400">
        Please provide an estimated value where possible. You can update this later.
      </small>
    </div>
  );
}

/**
 * How one shared asset should be treated. Three of the four answers ask a
 * follow-up question, which appears once that answer is chosen.
 */
function TreatmentSelect({
  form,
  rowPath,
  treatment,
  label = "How should this be shared?",
}: {
  form: Form;
  rowPath: string;
  treatment: string;
  label?: string;
}) {
  return (
    <div className="mt-3.5">
      <div className="relative">
        <select
          id={`treatment_${rowPath.replace(/\./g, "_")}`}
          required
          title={TIPS.treatment}
          className={inputClass("appearance-none cursor-pointer pr-16 bg-white shadow-2xs")}
          {...form.register(`${rowPath}.treatment` as Path)}
        >
          <option value="">{label}</option>
          {SHARED_TREATMENTS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <div className="pointer-events-none absolute right-9 top-1/2 -translate-y-1/2 text-slate-400">
          <ChevronDown className="h-4.5 w-4.5" />
        </div>
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
          <Tooltip text={TIPS.treatment} />
        </div>
      </div>

      {treatment === "Contribution" && (
        <div className="mt-3.5 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-4 shadow-xs">
          <label className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-slate-800">
            <span>Define contribution (e.g., salary, initial deposit):</span>
            <Tooltip text={TIPS.contribution} />
          </label>
          <input
            type="text"
            placeholder="Explain your contribution logic"
            className={inputClass()}
            {...form.register(`${rowPath}.contributionText` as Path)}
          />
        </div>
      )}

      {treatment === "Percentage" && (
        <div className="mt-3.5 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-4 shadow-xs">
          <label className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-slate-800">
            <span>Specify percentage (e.g., 60/40):</span>
            <Tooltip text={TIPS.percentage} />
          </label>
          <input
            type="number"
            min={0}
            max={100}
            placeholder="Percentage (%)"
            className={inputClass()}
            {...form.register(`${rowPath}.percentageValue` as Path)}
          />
        </div>
      )}

      {treatment === "Custom" && (
        <div className="mt-3.5 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-4 shadow-xs">
          <label className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-slate-800">
            <span>Custom arrangement details:</span>
            <Tooltip text={TIPS.custom} />
          </label>
          <textarea
            placeholder="Create your own arrangement..."
            className={textareaClass(false)}
            {...form.register(`${rowPath}.customText` as Path)}
          />
        </div>
      )}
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
    // A row field's message lives on the row, so fall back to that.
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

/**
 * The joint forms add the joint questionnaire's own navigation to the shared
 * props: a fixed step label, the turn banner, and Back / Next links.
 */
export type JointSectionFormProps<P> = SectionFormProps<P> & {
  /** The pill above the heading, e.g. "Step 1 of 4". Hidden when not set. */
  stepLabel?: string;
  /** Shown between the heading and the form, e.g. whose turn it is. */
  banner?: React.ReactNode;
  /** Where Back goes. Hidden when not set. */
  prevHref?: string;
  /** Where Next goes while the form is read only. No footer when not set. */
  nextHref?: string;
};

export type JointAssetsPayload = ReturnType<typeof toPayload>;

export default function JointAssetsForm({
  initialValues,
  onSubmit,
  onValuesChange,
  readOnly = false,
  embedded = false,
  isSaving = false,
  submitDisabled = false,
  stepLabel,
  banner,
  exitHref,
  prevHref,
  nextHref,
  title,
  description,
  submitLabel,
  status,
  onEdit,
}: JointSectionFormProps<JointAssetsPayload>) {
  // The joint forms are shared, so only one partner may edit at a time.
  const canEdit = !readOnly;

  const form = useForm<JointAssetsForm>({
    resolver: zodResolver(jointAssetsSchema),
    defaultValues: fromApi(initialValues),
    mode: "onSubmit",
    reValidateMode: "onChange",
    shouldFocusError: false,
  });

  const { control, register, handleSubmit, getValues, setValue, formState } = form;
  const { errors } = formState;

  const realEstate = useFieldArray({ control, name: "sharedRealEstate" });
  const savings = useFieldArray({ control, name: "sharedSavings" });
  const businesses = useFieldArray({ control, name: "sharedBusinesses" });
  const ip = useFieldArray({ control, name: "sharedIP" });
  const chattels = useFieldArray({ control, name: "sharedChattels" });
  const otherAssets = useFieldArray({ control, name: "sharedOtherAssets" });

  /* 1. LOAD: shows the answers handed in; edits are reported back ---------- */
  useSectionFormSync(form, { initialValues, fromApi, toPayload, onValuesChange, onEdit });

  /* 3. VALIDATE -> 4. EXTRACT -> 5. SAVE (by the caller) -------------------- */
  const handleFormSubmit = handleSubmit(
    (values) => onSubmit?.(toPayload(values)),
    (fieldErrors) => focusFirstError(fieldErrors),
  );

  /**
   * Every answer, watched: the living arrangement decides which follow-up is
   * asked, the yes/no toggles decide which registers are open, and each row's
   * treatment and "we are unsure" tick decide what it shows.
   */
  const values = useWatch({ control, defaultValue: EMPTY_FORM }) as JointAssetsForm;

  /** Answering "yes" opens the register with one row ready to fill. */
  const toggleList = (
    flagName: "hasSharedRealEstate" | "hasSharedSavings" | "hasSharedBusinesses" | "hasSharedIP" | "hasSharedChattels" | "hasSharedOtherAssets",
    key: ListKey,
    blank: () => unknown,
  ) =>
    register(flagName, {
      onChange: (event) => {
        if (event.target.value === "Yes") {
          if (getValues(key).length === 0) setValue(key, [blank()] as never);
        } else {
          setValue(key, [] as never);
        }
      },
    });

  const livingArrangement = register("livingArrangement");
  const summary = errorSummary(errors);
  const livePayload = SHOW_PAYLOAD_PREVIEW ? toPayload(getValues()) : null;

  /* ---------------------------------------------------------------------- */
  /*  The form body, shown whether or not it can be edited                   */
  /* ---------------------------------------------------------------------- */

  const formBody = (
    <fieldset disabled={!canEdit} className="m-0 min-w-0 border-0 p-0 space-y-6">
      {/* --------------------- Current living arrangements ------------------ */}
      <Section
        icon={<Home className="h-5 w-5" />}
        colorIndex={0}
        title="Current Living Arrangements"
        info={TIPS.living}
      >
        <div className="mb-4">
          <QuestionLabel>
            Which of the following best describes your current living arrangements?
          </QuestionLabel>

          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {LIVING_ARRANGEMENTS.map((option) => (
              <RadioCard
                key={option.value}
                id={`living_arrangement_${option.value}`}
                value={option.value}
                label={option.label}
                checked={values.livingArrangement === option.value}
                icon={option.icon}
                registration={livingArrangement}
              />
            ))}
          </div>
          <FieldError
            path="livingArrangement"
            error={errors.livingArrangement?.message}
            className="mt-2"
          />

          {values.livingArrangement === "Separate" && (
            <InfoBanner>
              💡 You currently live separately. Any future property arrangements can be outlined
              in your shared asset registers below.
            </InfoBanner>
          )}

          {values.livingArrangement === "Rent" && (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="rentDuration"
                  className="mb-1 block text-[13px] font-bold text-slate-900"
                >
                  How long have you lived here together?
                </label>
                <input
                  type="text"
                  id="rentDuration"
                  required
                  placeholder="e.g. 2 years"
                  className={scalarInputClass(!!errors.rentDuration)}
                  {...register("rentDuration")}
                />
                <FieldError path="rentDuration" error={errors.rentDuration?.message} />
              </div>
              <div>
                <label
                  htmlFor="monthlyRent"
                  className="mb-1 block text-[13px] font-bold text-slate-900"
                >
                  Monthly Rent (£)
                </label>
                <input
                  type="number"
                  id="monthlyRent"
                  min={0}
                  required
                  placeholder="e.g. 1,200"
                  className={scalarInputClass(!!errors.monthlyRent)}
                  {...register("monthlyRent")}
                />
                <FieldError path="monthlyRent" error={errors.monthlyRent?.message} />
              </div>
            </div>
          )}

          {values.livingArrangement === "OneOwner" && (
            <InfoBanner>
              💡 You live in a home owned by one of you. Individual asset parameters are
              configuration details tracked separately inside Section 3.
            </InfoBanner>
          )}

          {values.livingArrangement === "Joint" && (
            <InfoBanner>
              💡 You live in a jointly owned home. Please ensure you document this asset details
              in the register below.
            </InfoBanner>
          )}

          {values.livingArrangement === "ThirdParty" && (
            <>
              <textarea
                id="thirdPartyDescription"
                required
                placeholder="Please briefly describe your current third-party living arrangements (e.g., living with parents, employer-provided accommodation)..."
                className={textareaClass(!!errors.thirdPartyDescription, "mt-3")}
                {...register("thirdPartyDescription")}
              />
              <FieldError
                path="thirdPartyDescription"
                error={errors.thirdPartyDescription?.message}
              />
            </>
          )}

          {values.livingArrangement === "Other" && (
            <>
              <textarea
                id="otherDescription"
                required
                placeholder="Please describe your current living arrangements..."
                className={textareaClass(!!errors.otherDescription, "mt-3")}
                {...register("otherDescription")}
              />
              <FieldError path="otherDescription" error={errors.otherDescription?.message} />
            </>
          )}
        </div>
      </Section>

      {/* ------------------- Shared property & real estate ------------------ */}
      <Section
        icon={<Building2 className="h-5 w-5" />}
        colorIndex={1}
        title="Shared Property & Real Estate"
        info={TIPS.realEstate}
      >
        <div className="mb-4">
          <QuestionLabel>
            Do you and your partner jointly own, partly own, or have a shared financial interest
            in any real estate or property?
          </QuestionLabel>
          <YesNoCards
            name="has_shared_real_estate"
            value={values.hasSharedRealEstate}
            registration={toggleList("hasSharedRealEstate", "sharedRealEstate", blankRealEstate)}
          />
          <FieldError
            path="hasSharedRealEstate"
            error={errors.hasSharedRealEstate?.message}
            className="mt-2"
          />
        </div>

        {values.hasSharedRealEstate === "Yes" && (
          <MatrixBox
            title="Shared Property Register"
            path="sharedRealEstate"
            error={listError(errors, "sharedRealEstate")}
            addLabel="Add Shared Property"
            onAdd={() => realEstate.append(blankRealEstate())}
          >
            {realEstate.fields.map((row, index) => {
              const current = values.sharedRealEstate?.[index];
              const rowPath = `sharedRealEstate.${index}`;
              return (
                <RowItem
                  key={row.id}
                  issues={rowIssues(errors, "sharedRealEstate", index)}
                  path={rowPath}
                  onDelete={() => realEstate.remove(index)}
                >
                  <RowGrid columns="sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      placeholder="Address Line 1"
                      className={inputClass()}
                      {...register(`${rowPath}.addressLine1` as Path)}
                    />
                    <input
                      type="text"
                      placeholder="Address Line 2 (Optional)"
                      className={inputClass()}
                      {...register(`${rowPath}.addressLine2` as Path)}
                    />
                  </RowGrid>

                  <RowGrid columns="sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      placeholder="Town / City"
                      className={inputClass()}
                      {...register(`${rowPath}.city` as Path)}
                    />
                    <input
                      type="text"
                      placeholder="State / Region (Optional)"
                      className={inputClass()}
                      {...register(`${rowPath}.region` as Path)}
                    />
                  </RowGrid>

                  <RowGrid columns="sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      placeholder="Postcode / ZIP Code"
                      className={inputClass()}
                      {...register(`${rowPath}.postcode` as Path)}
                    />
                    <input
                      type="text"
                      required
                      placeholder="Country"
                      className={inputClass()}
                      {...register(`${rowPath}.country` as Path)}
                    />
                  </RowGrid>

                  <RowGrid columns="sm:grid-cols-2 items-start">
                    <div className="w-full space-y-3.5">
                      <select
                        required
                        className={inputClass()}
                        {...register(`${rowPath}.propertyType` as Path)}
                      >
                        <option value="">Property Type</option>
                        {PROPERTY_TYPES.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      {current?.propertyType === "Other" && (
                        <input
                          type="text"
                          required
                          placeholder="Please specify the property type"
                          className={inputClass()}
                          {...register(`${rowPath}.propertyTypeOther` as Path)}
                        />
                      )}
                    </div>
                    <RowValue
                      form={form}
                      rowPath={rowPath}
                      field="value"
                      placeholder="Value (GBP)"
                      value={current?.value ?? ""}
                      unknown={current?.valueUnknown ?? false}
                    />
                  </RowGrid>

                  <RowGrid columns="sm:grid-cols-3 items-start">
                    <input
                      type="number"
                      required
                      placeholder="Mortgage Balance"
                      className={inputClass()}
                      {...register(`${rowPath}.mortgageBalance` as Path)}
                    />
                    <input
                      type="number"
                      required
                      placeholder="Early Penalty Charges (£)"
                      className={inputClass()}
                      {...register(`${rowPath}.earlyPenalty` as Path)}
                    />
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        required
                        placeholder="Ownership Percentage (%)"
                        title={TIPS.ownershipSplit}
                        className={inputClass(
                          "pr-9 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none",
                        )}
                        {...register(`${rowPath}.ownershipPercentage` as Path)}
                      />
                      <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                        <Tooltip text={TIPS.ownershipSplit} />
                      </div>
                    </div>
                  </RowGrid>

                  <RowGrid columns="sm:grid-cols-2 items-start">
                    <div className="w-full space-y-3.5">
                      <div className="relative w-full">
                        <select
                          required
                          className={inputClass(
                            `appearance-none pr-10 cursor-pointer ${
                              current?.ownershipMode
                                ? "text-slate-900 font-medium"
                                : "text-slate-400"
                            }`,
                          )}
                          {...register(`${rowPath}.ownershipMode` as Path)}
                        >
                          <option value="">Who owns this property?</option>
                          {OWNERSHIP_MODES.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      </div>
                      {current?.ownershipMode === "Other" && (
                        <input
                          type="text"
                          required
                          placeholder="Please specify, e.g. held in trust, company-owned"
                          className={inputClass()}
                          {...register(`${rowPath}.ownershipModeOther` as Path)}
                        />
                      )}
                    </div>
                    <div className="relative w-full">
                      <select
                        required
                        title={TIPS.thirdParty}
                        className={inputClass(
                          `appearance-none pr-16 cursor-pointer ${
                            current?.thirdPartyInterest
                              ? "text-slate-900 font-medium"
                              : "text-slate-400"
                          }`,
                        )}
                        {...register(`${rowPath}.thirdPartyInterest` as Path)}
                      >
                        <option value="">Third-Party Interest?</option>
                        {THIRD_PARTY_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-9 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                        <Tooltip text={TIPS.thirdParty} />
                      </div>
                    </div>
                  </RowGrid>

                  {current?.ownershipMode === "Jointly" && (
                    <textarea
                      placeholder="Specify co-owner names, shares, and relationship."
                      className={textareaClass(false, "mb-3.5")}
                      {...register(`${rowPath}.coOwnerDetails` as Path)}
                    />
                  )}

                  {current?.thirdPartyInterest === "Yes" && (
                    <textarea
                      placeholder="Specify who holds the interest (e.g. parent loan) and if a written agreement exists."
                      className={textareaClass(false, "mb-3.5")}
                      {...register(`${rowPath}.thirdPartyDetail` as Path)}
                    />
                  )}

                  <TreatmentSelect
                    form={form}
                    rowPath={rowPath}
                    treatment={current?.treatment ?? ""}
                    label="How should this property be treated?"
                  />
                </RowItem>
              );
            })}
          </MatrixBox>
        )}
      </Section>

      {/* ------------------ Shared savings & investments -------------------- */}
      <Section
        icon={<ChartColumnIncreasing className="h-5 w-5" />}
        colorIndex={2}
        title="Shared Savings & Investments"
        info={TIPS.savings}
      >
        <div className="mb-4">
          <QuestionLabel>
            Do you jointly hold any bank accounts, savings, investments or other financial
            accounts together?
          </QuestionLabel>
          <YesNoCards
            name="has_shared_savings"
            value={values.hasSharedSavings}
            registration={toggleList("hasSharedSavings", "sharedSavings", blankSavings)}
          />
          <FieldError
            path="hasSharedSavings"
            error={errors.hasSharedSavings?.message}
            className="mt-2"
          />
        </div>

        {values.hasSharedSavings === "Yes" && (
          <MatrixBox
            title="Shared Savings & Investments"
            path="sharedSavings"
            error={listError(errors, "sharedSavings")}
            addLabel="Add Savings / Investments"
            onAdd={() => savings.append(blankSavings())}
          >
            {savings.fields.map((row, index) => {
              const current = values.sharedSavings?.[index];
              const rowPath = `sharedSavings.${index}`;
              return (
                <RowItem
                  key={row.id}
                  issues={rowIssues(errors, "sharedSavings", index)}
                  path={rowPath}
                  onDelete={() => savings.remove(index)}
                >
                  <RowGrid columns="sm:grid-cols-[1fr_1.5fr]">
                    <select
                      required
                      className={inputClass()}
                      {...register(`${rowPath}.accountHolder` as Path)}
                    >
                      <option value="">Account Holder</option>
                      {ACCOUNT_HOLDERS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      placeholder="Institution / Bank Name"
                      className={inputClass()}
                      {...register(`${rowPath}.institution` as Path)}
                    />
                  </RowGrid>

                  <RowGrid columns="sm:grid-cols-[1.5fr_1fr]">
                    <select
                      required
                      className={inputClass()}
                      {...register(`${rowPath}.accountType` as Path)}
                    >
                      <option value="">Account Type</option>
                      {ACCOUNT_TYPES.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      required
                      placeholder="Valuation Balance (GBP)"
                      className={inputClass()}
                      {...register(`${rowPath}.balance` as Path)}
                    />
                  </RowGrid>

                  <TreatmentSelect
                    form={form}
                    rowPath={rowPath}
                    treatment={current?.treatment ?? ""}
                  />
                </RowItem>
              );
            })}
          </MatrixBox>
        )}
      </Section>

      {/* -------------------- Shared business interests --------------------- */}
      <Section
        icon={<Briefcase className="h-5 w-5" />}
        colorIndex={3}
        title="Shared Business Interests"
        info={TIPS.businesses}
      >
        <div className="mb-4">
          <QuestionLabel>Do you jointly own or operate a business together?</QuestionLabel>
          <YesNoCards
            name="has_shared_businesses"
            value={values.hasSharedBusinesses}
            registration={toggleList("hasSharedBusinesses", "sharedBusinesses", blankBusiness)}
          />
          <FieldError
            path="hasSharedBusinesses"
            error={errors.hasSharedBusinesses?.message}
            className="mt-2"
          />
        </div>

        {values.hasSharedBusinesses === "Yes" && (
          <MatrixBox
            title="Shared Business Interests"
            path="sharedBusinesses"
            error={listError(errors, "sharedBusinesses")}
            addLabel="Add Business"
            onAdd={() => businesses.append(blankBusiness())}
          >
            {businesses.fields.map((row, index) => {
              const current = values.sharedBusinesses?.[index];
              const rowPath = `sharedBusinesses.${index}`;
              const unknown = current?.valueUnknown ?? false;
              return (
                <RowItem
                  key={row.id}
                  issues={rowIssues(errors, "sharedBusinesses", index)}
                  path={rowPath}
                  onDelete={() => businesses.remove(index)}
                >
                  <RowGrid columns="sm:grid-cols-[2fr_1fr] items-start">
                    <input
                      type="text"
                      required
                      placeholder="Registered Business Name"
                      className={inputClass()}
                      {...register(`${rowPath}.name` as Path)}
                    />
                    <select
                      required
                      className={inputClass()}
                      {...register(`${rowPath}.entityType` as Path)}
                    >
                      <option value="">Entity Structure</option>
                      {ENTITY_TYPES.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </RowGrid>

                  <RowGrid columns="sm:grid-cols-3 items-start">
                    <input
                      type="number"
                      required
                      placeholder="Last Year Turnover (£)"
                      className={inputClass()}
                      {...register(`${rowPath}.turnover` as Path)}
                    />
                    <input
                      type="number"
                      required
                      placeholder="Last Year Net Profit (£)"
                      className={inputClass()}
                      {...register(`${rowPath}.netProfit` as Path)}
                    />
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        required
                        placeholder="Your Ownership %"
                        title={TIPS.ownershipSplit}
                        className={inputClass(
                          "pr-9 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none",
                        )}
                        {...register(`${rowPath}.ownershipPercent` as Path)}
                      />
                      <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                        <Tooltip text={TIPS.ownershipSplit} />
                      </div>
                    </div>
                  </RowGrid>

                  <RowGrid columns="sm:grid-cols-2 items-start">
                    <RowValue
                      form={form}
                      rowPath={rowPath}
                      field="valueOfStake"
                      placeholder="Value of Joint Stake (£)"
                      value={current?.valueOfStake ?? ""}
                      unknown={unknown}
                    />
                    <div className="relative w-full">
                      <input
                        type="text"
                        required={!unknown}
                        disabled={unknown}
                        placeholder={
                          unknown ? "Not required (Value unknown)" : "Valuation Justification"
                        }
                        title={TIPS.justification}
                        className={inputClass(unknown ? "" : "pr-9")}
                        {...register(`${rowPath}.justification` as Path)}
                        value={unknown ? "" : (current?.justification ?? "")}
                      />
                      {!unknown && (
                        <div className="absolute right-2.5 top-[23px] -translate-y-1/2">
                          <Tooltip text={TIPS.justification} />
                        </div>
                      )}
                    </div>
                  </RowGrid>

                  <div className="mb-3.5">
                    <input
                      type="number"
                      placeholder="Director Loan A/C Balance (£)"
                      className={inputClass()}
                      {...register(`${rowPath}.directorLoanBalance` as Path)}
                    />
                  </div>

                  <TreatmentSelect
                    form={form}
                    rowPath={rowPath}
                    treatment={current?.treatment ?? ""}
                  />
                </RowItem>
              );
            })}
          </MatrixBox>
        )}
      </Section>

      {/* ------------------ Shared intellectual property -------------------- */}
      <Section
        icon={<FileText className="h-5 w-5" />}
        colorIndex={4}
        title="Shared Intellectual Property"
        info={TIPS.ip}
      >
        <div className="mb-4">
          <QuestionLabel>
            Do you jointly own any intellectual property or licensing rights with your partner?
          </QuestionLabel>
          <YesNoCards
            name="has_shared_ip"
            value={values.hasSharedIP}
            registration={toggleList("hasSharedIP", "sharedIP", blankIp)}
          />
          <FieldError
            path="hasSharedIP"
            error={errors.hasSharedIP?.message}
            className="mt-2"
          />
        </div>

        {values.hasSharedIP === "Yes" && (
          <MatrixBox
            title="Shared Intellectual Property Register"
            path="sharedIP"
            error={listError(errors, "sharedIP")}
            addLabel="Add Intellectual Property Asset"
            onAdd={() => ip.append(blankIp())}
          >
            {ip.fields.map((row, index) => {
              const current = values.sharedIP?.[index];
              const rowPath = `sharedIP.${index}`;
              return (
                <RowItem
                  key={row.id}
                  issues={rowIssues(errors, "sharedIP", index)}
                  path={rowPath}
                  onDelete={() => ip.remove(index)}
                >
                  <RowGrid columns="sm:grid-cols-[1.5fr_1fr]">
                    <input
                      type="text"
                      required
                      placeholder="Intellectual Property Name"
                      className={inputClass()}
                      {...register(`${rowPath}.name` as Path)}
                    />
                    <select
                      required
                      className={inputClass()}
                      {...register(`${rowPath}.ipType` as Path)}
                    >
                      <option value="">IP Type</option>
                      {IP_TYPES.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </RowGrid>

                  <RowGrid columns="sm:grid-cols-2 items-start">
                    <RowValue
                      form={form}
                      rowPath={rowPath}
                      field="value"
                      placeholder="Estimated Valuation (£)"
                      value={current?.value ?? ""}
                      unknown={current?.valueUnknown ?? false}
                    />
                    <input
                      type="text"
                      placeholder="Registration Number (Optional)"
                      className={inputClass()}
                      {...register(`${rowPath}.registrationNumber` as Path)}
                    />
                  </RowGrid>

                  <textarea
                    placeholder="Brief description (optional)"
                    className={textareaClass(false, "mb-3.5")}
                    {...register(`${rowPath}.description` as Path)}
                  />

                  <TreatmentSelect
                    form={form}
                    rowPath={rowPath}
                    treatment={current?.treatment ?? ""}
                  />
                </RowItem>
              );
            })}
          </MatrixBox>
        )}
      </Section>

      {/* --------------- Shared high-value personal belongings -------------- */}
      <Section
        icon={<Gem className="h-5 w-5" />}
        colorIndex={5}
        title="Shared High-Value Personal Belongings"
        info={TIPS.chattels}
      >
        <div className="mb-4">
          <QuestionLabel>
            Do you jointly own any high-value personal belongings valued at more than £5,000,
            such as vehicles, jewellery, artwork or cryptocurrency?
          </QuestionLabel>
          <YesNoCards
            name="has_shared_chattels"
            value={values.hasSharedChattels}
            registration={toggleList("hasSharedChattels", "sharedChattels", blankChattel)}
          />
          <FieldError
            path="hasSharedChattels"
            error={errors.hasSharedChattels?.message}
            className="mt-2"
          />
        </div>

        {values.hasSharedChattels === "Yes" && (
          <MatrixBox
            title="Shared High-Value Belongings / Chattels"
            path="sharedChattels"
            error={listError(errors, "sharedChattels")}
            addLabel="Add Asset Entry"
            onAdd={() => chattels.append(blankChattel())}
          >
            {chattels.fields.map((row, index) => {
              const current = values.sharedChattels?.[index];
              const rowPath = `sharedChattels.${index}`;
              return (
                <RowItem
                  key={row.id}
                  issues={rowIssues(errors, "sharedChattels", index)}
                  path={rowPath}
                  onDelete={() => chattels.remove(index)}
                >
                  <RowGrid columns="sm:grid-cols-[2fr_1.5fr_1fr] items-start">
                    <input
                      type="text"
                      required
                      placeholder="Asset Description / Name"
                      className={inputClass()}
                      {...register(`${rowPath}.description` as Path)}
                    />
                    <select
                      required
                      className={inputClass()}
                      {...register(`${rowPath}.category` as Path)}
                    >
                      <option value="">Asset Category</option>
                      {CHATTEL_CATEGORIES.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <RowValue
                      form={form}
                      rowPath={rowPath}
                      field="value"
                      placeholder="Value (GBP)"
                      value={current?.value ?? ""}
                      unknown={current?.valueUnknown ?? false}
                    />
                  </RowGrid>

                  <TreatmentSelect
                    form={form}
                    rowPath={rowPath}
                    treatment={current?.treatment ?? ""}
                  />
                </RowItem>
              );
            })}
          </MatrixBox>
        )}
      </Section>

      {/* ------------------------ Other shared assets ----------------------- */}
      <Section
        icon={<Boxes className="h-5 w-5" />}
        colorIndex={6}
        title="Other Shared Assets"
        info={TIPS.otherAssets}
      >
        <div className="mb-4">
          <QuestionLabel>
            Have we missed anything? Do you and your partner jointly own or expect to receive any
            other joint assets, financial interests, or shared property that have not been listed
            above?
          </QuestionLabel>
          <YesNoCards
            name="has_shared_other_assets"
            value={values.hasSharedOtherAssets}
            registration={toggleList(
              "hasSharedOtherAssets",
              "sharedOtherAssets",
              blankOtherAsset,
            )}
          />
          <FieldError
            path="hasSharedOtherAssets"
            error={errors.hasSharedOtherAssets?.message}
            className="mt-2"
          />
        </div>

        {values.hasSharedOtherAssets === "Yes" && (
          <MatrixBox
            title="Other Shared Assets Registry"
            path="sharedOtherAssets"
            error={listError(errors, "sharedOtherAssets")}
            addLabel="Add Other Shared Asset"
            onAdd={() => otherAssets.append(blankOtherAsset())}
          >
            {otherAssets.fields.map((row, index) => {
              const current = values.sharedOtherAssets?.[index];
              const rowPath = `sharedOtherAssets.${index}`;
              return (
                <RowItem
                  key={row.id}
                  issues={rowIssues(errors, "sharedOtherAssets", index)}
                  path={rowPath}
                  onDelete={() => otherAssets.remove(index)}
                >
                  <RowGrid columns="sm:grid-cols-[2fr_1fr] items-start">
                    <input
                      type="text"
                      required
                      placeholder="Shared Asset Description (e.g. Joint Art Collection, Joint Foreign Asset)"
                      className={inputClass()}
                      {...register(`${rowPath}.description` as Path)}
                    />
                    <RowValue
                      form={form}
                      rowPath={rowPath}
                      field="value"
                      placeholder="Estimated Value (GBP)"
                      value={current?.value ?? ""}
                      unknown={current?.valueUnknown ?? false}
                    />
                  </RowGrid>

                  <TreatmentSelect
                    form={form}
                    rowPath={rowPath}
                    treatment={current?.treatment ?? ""}
                    label="How should this shared asset be treated?"
                  />
                </RowItem>
              );
            })}
          </MatrixBox>
        )}
      </Section>
    </fieldset>
  );

  return (
    <div className={pageShellClass(embedded)}>
      <div className={pageInnerClass(embedded)}>
        {/* ------------------------------ Header ------------------------------ */}
        <header className="mb-7 flex items-start justify-between gap-6">
          <div>
            {stepLabel && (
              <div className="mb-2 flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-50 to-purple-50 px-3 py-1 text-[11.5px] font-semibold text-indigo-700 border border-indigo-100/90 shadow-2xs">
                  {stepLabel}
                </span>
              </div>
            )}

            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F89AA8] via-[#E28691] to-[#C0374F] text-white shadow-md shadow-slate-900/10 ring-1 ring-white/30 ring-inset [&>svg]:h-5.5 [&>svg]:w-5.5 [&>svg]:stroke-[2.2] [&>svg]:text-white [&>svg]:drop-shadow-xs">
                <Home className="h-5 w-5" />
              </div>
              <h1 className="text-2xl sm:text-[27px] font-bold tracking-tight text-slate-900">
                {title ?? <>Shared Assets</>}
              </h1>
            </div>

            <p className="mt-2 pl-[58px] max-w-2xl text-[13.5px] leading-relaxed text-[#64748B]">
              {description ?? (
                <>
                  Please tell us about any assets, property, or financial interests that you and your
                  partner currently own or hold together, and how you would like them to be treated
                  under your prenuptial agreement.
                </>
              )}
            </p>
          </div>

          <HeaderIllustration />
        </header>

        {banner}

        <form onSubmit={handleFormSubmit} noValidate>
          {formBody}

          {/* ------------------------------ Footer --------------------------- */}
          {/* Only when the form saves itself; an embedded form uses its parent's save. */}
          {canEdit && onSubmit ? (
            <footer className="mt-8 flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between border-t border-slate-200/80">
              {exitHref ? (
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== "undefined") window.location.href = exitHref;
                  }}
                  className="text-[13.5px] font-semibold text-[#5B4DF5] transition hover:text-[#4338CA] text-left cursor-pointer"
                >
                  Save and exit
                </button>
              ) : (
                <span />
              )}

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

                {!summary && status?.tone === "error" && (
                  <p
                    role={status.tone === "error" ? "alert" : "status"}
                    className={`text-[12.5px] font-semibold sm:mr-1 ${status.tone === "error" ? "text-rose-600" : "text-emerald-700"}`}
                  >
                    {status.text}
                  </p>
                )}

                <div className="flex items-center gap-3">
                  {prevHref && (
                    <Link
                      href={prevHref}
                      className="inline-flex h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 text-[13.5px] font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:border-slate-300"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Back
                    </Link>
                  )}

                  <button
                    type="submit"
                    disabled={isSaving || submitDisabled}
                    className="inline-flex h-[42px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-[#5B4DF5] hover:from-indigo-700 hover:to-[#4E3EEA] px-7 text-[13.5px] font-semibold text-white shadow-md shadow-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/30 transition-all focus:outline-none focus:ring-2 focus:ring-[#5B4DF5]/30 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                  >
                    {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                    {isSaving ? "Saving..." : (submitLabel ?? "Save & continue →")}
                  </button>
                </div>
              </div>
            </footer>
          ) : nextHref ? (
            <footer className="mt-8 flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between border-t border-slate-200/80">
              <Link
                href={exitHref ?? "/dashboard"}
                className="text-[13.5px] font-semibold text-[#5B4DF5] transition hover:text-[#4338CA] text-left cursor-pointer"
              >
                Save and exit
              </Link>

              <div className="flex items-center gap-3">
                <Link
                  href={prevHref ?? "/dashboard"}
                  className="inline-flex h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 text-[13.5px] font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:border-slate-300"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </Link>
                <Link
                  href={nextHref}
                  className="inline-flex h-[42px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-[#5B4DF5] hover:from-indigo-700 hover:to-[#4E3EEA] px-7 text-[13.5px] font-semibold text-white shadow-md shadow-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/30 transition-all focus:outline-none focus:ring-2 focus:ring-[#5B4DF5]/30 cursor-pointer"
                >
                  Next: Shared Income &amp; Revenue →
                </Link>
              </div>
            </footer>
          ) : null}
        </form>

        {status?.tone === "ok" && (
          <div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
            {status.text}
          </div>
        )}

        {livePayload && (
          <pre className="mt-8 overflow-auto rounded-xl bg-slate-900 p-4 text-xs text-emerald-300">
            {JSON.stringify(livePayload, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}
