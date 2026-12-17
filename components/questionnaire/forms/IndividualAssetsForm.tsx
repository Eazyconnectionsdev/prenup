"use client";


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
  ChartColumnIncreasing,
  ChevronDown,
  FileText,
  Gem,
  Home,
  Landmark,
  Loader2,
  Trash2,
  TriangleAlert,
  Umbrella,
} from "lucide-react";
import { Tooltip } from "@/components/questionnaire/QuestionnaireUI";
import {
  pageInnerClass,
  pageShellClass,
  useSectionFormSync,
  type SectionFormProps,
} from "./sectionForm";

/* -------------------------------------------------------------------------- */
/*  Config                                                                     */
/* -------------------------------------------------------------------------- */

const PREVIOUS_STEP = "/dashboard/family";

/** Set to true while developing to see the extracted payload under the form. */
const SHOW_PAYLOAD_PREVIEW = false;

type Option = { value: string; label: string };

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

const YES_NO_OPTIONS: Option[] = [
  { value: "No", label: "No" },
  { value: "Yes", label: "Yes" },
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
  { value: "Vehicles", label: "Motor Vehicles (Cars, Motorcycles, Boats)" },
  { value: "Luxury", label: "Luxury Items (Jewellery, Watches, Designer Goods)" },
  { value: "Art", label: "Fine Art, Antiques & Collectibles" },
  { value: "Digital", label: "Digital Assets (Cryptocurrency, NFTs)" },
  { value: "Other", label: "Other High-Value Physical Property" },
];

/** How an asset can be treated. Businesses offer a shorter list. */
const ALL_TREATMENTS: Option[] = [
  { value: "KeepSeparate", label: "Keep it Separate" },
  { value: "ShareEqually", label: "Share Equally (50/50)" },
  { value: "Contribution", label: "Split by Contribution" },
  { value: "Percentage", label: "Share by Percentage" },
  { value: "Custom", label: "Custom Arrangement" },
];

const BUSINESS_TREATMENTS: Option[] = [
  { value: "KeepSeparate", label: "Keep it Separate" },
  { value: "ShareEqually", label: "Share Equally (50/50)" },
  { value: "Custom", label: "Custom Arrangement" },
];

type TreatmentTips = {
  select: string;
  contribution: string;
  percentage: string;
  custom: string;
};

/** The guidance notes on a "how should this be shared?" block. */
const SHARED_TIPS: TreatmentTips = {
  select:
    "This records your current intentions. Your independent solicitors will review whether the proposed arrangements are appropriate and legally workable.",
  contribution:
    "Explain how ownership or future proceeds should be divided based on financial contributions made by each party.",
  percentage:
    "Specify the percentage allocation you would like applied to this asset (e.g., 60% / 40%).",
  custom:
    "Describe any bespoke arrangement you would like your solicitors to consider when preparing the draft agreement.",
};

/** The same block when the question is "how should this be treated?". */
const TREATED_TIPS: TreatmentTips = {
  select:
    "This helps us understand your intentions. Your independent solicitor will discuss whether these arrangements are appropriate and legally workable.",
  contribution:
    "Explain how ownership or entitlement should be determined, for example, based on deposits paid, income contributions, or other financial inputs.",
  percentage:
    "Please specify the percentage allocation you would like applied to this asset (e.g., 70% / 30%).",
  custom:
    "Describe any bespoke arrangements you would like your solicitor to consider when preparing your agreement.",
};

const TIPS = {
  unsureValue:
    "An estimate is sufficient at this stage. Your solicitor may request supporting documentation or updated valuations later in the process.",
  ownershipShare:
    "Please provide your approximate ownership percentage if the asset is not wholly owned by you.",
  ownershipMode:
    'If another person has a legal or beneficial interest in the asset, please select "Jointly Owned" and provide further details.',
  thirdParty:
    "Third-party interests may include family loans, trust arrangements, or any person with a financial claim over the asset.",
  justification:
    "Please explain how you estimated the value (e.g., latest statement, market estimate, accountant valuation, or book value).",
};

/* -------------------------------------------------------------------------- */
/*  Validation schema                                                          */
/* -------------------------------------------------------------------------- */

const requiredText = (label: string, max: number) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);

const optionalText = (max: number) =>
  z.string().trim().max(max, "This answer is too long");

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

/**
 * A value box paired with an "I am unsure" checkbox: the amount is required
 * unless the person has said they do not know it.
 */
const checkValueOrUnsure =
  (label: string, field: "value" | "valueOfStake") =>
  (row: Record<string, unknown>, ctx: z.RefinementCtx) => {
    if (row.valueUnknown === true) return;
    const raw = String(row[field] ?? "").trim();
    if (!raw) {
      ctx.addIssue({
        code: "custom",
        path: [field],
        message: `${label}, or tick "I am unsure"`,
      });
      return;
    }
    if (!Number.isFinite(amount(raw)) || amount(raw) < 0) {
      ctx.addIssue({ code: "custom", path: [field], message: `${label} must be a number` });
    }
  };

/** Rows carry the id the server stores them under. */
const rowShape = <T extends z.ZodRawShape>(shape: T) =>
  z.object({ id: z.string().optional(), ...shape });

const yesNo = z.enum(["Yes", "No"], { message: "Choose Yes or No" });

const realEstateRow = rowShape({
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
  ownershipShare: optionalAmount("Ownership share"),
  ownershipMode: requiredChoice("who owns this property"),
  ownershipModeOther: optionalText(200),
  coOwnerDetails: optionalText(500),
  thirdPartyInterest: optionalText(60),
  thirdPartyDetail: optionalText(500),
  ...treatmentShape,
})
  .superRefine(checkTreatment)
  .superRefine(checkValueOrUnsure("Enter the property value", "value"))
  .superRefine((row, ctx) => {
    // Choosing "Other" asks the person to say what they mean.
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

const savingsRow = rowShape({
  institution: requiredText("The bank or institution", 120),
  accountType: requiredChoice("the account type"),
  balance: requiredAmount("Balance"),
  ...treatmentShape,
}).superRefine(checkTreatment);

const pensionRow = rowShape({
  provider: requiredText("The pension provider", 120),
  value: optionalText(20),
  valueUnknown: z.boolean(),
  ...treatmentShape,
})
  .superRefine(checkTreatment)
  .superRefine(checkValueOrUnsure("Enter the pension value", "value"));

const businessRow = rowShape({
  name: requiredText("The business name", 160),
  entityType: requiredChoice("the entity type"),
  turnover: optionalAmount("Turnover"),
  netProfit: optionalAmount("Net profit"),
  ownershipPercent: requiredAmount("Your ownership percentage"),
  valueOfStake: optionalText(20),
  valueUnknown: z.boolean(),
  justification: optionalText(1000),
  ...treatmentShape,
})
  .superRefine(checkTreatment)
  .superRefine(checkValueOrUnsure("Enter the value of your stake", "valueOfStake"));

const ipRow = rowShape({
  name: requiredText("The asset name", 160),
  ipType: requiredChoice("the type of intellectual property"),
  value: optionalText(20),
  valueUnknown: z.boolean(),
  registrationNumber: optionalText(80),
  description: optionalText(1000),
  ...treatmentShape,
})
  .superRefine(checkTreatment)
  .superRefine(checkValueOrUnsure("Enter the value", "value"));

const chattelRow = rowShape({
  description: requiredText("A description", 300),
  category: requiredChoice("the category"),
  value: optionalText(20),
  valueUnknown: z.boolean(),
  ...treatmentShape,
})
  .superRefine(checkTreatment)
  .superRefine(checkValueOrUnsure("Enter the value", "value"));

const otherAssetRow = rowShape({
  description: requiredText("A description", 300),
  value: optionalText(20),
  valueUnknown: z.boolean(),
  ...treatmentShape,
})
  .superRefine(checkTreatment)
  .superRefine(checkValueOrUnsure("Enter the value", "value"));

export const individualAssetsSchema = z
  .object({
    hasRealEstate: yesNo,
    realEstate: z.array(realEstateRow),
    hasSavings: yesNo,
    savings: z.array(savingsRow),
    hasPensions: yesNo,
    pensions: z.array(pensionRow),
    hasBusinesses: yesNo,
    businesses: z.array(businessRow),
    hasIP: yesNo,
    ipAssets: z.array(ipRow),
    hasChattels: yesNo,
    chattels: z.array(chattelRow),
    hasOtherAssets: yesNo,
    otherAssets: z.array(otherAssetRow),
  })
  .superRefine((values, ctx) => {
    // Answering "yes" and then adding nothing leaves the question unanswered.
    const needsOne = (flag: string, rows: unknown[], path: string, message: string) => {
      if (flag === "Yes" && rows.length === 0) {
        ctx.addIssue({ code: "custom", path: [path], message });
      }
    };

    needsOne(values.hasRealEstate, values.realEstate, "realEstate", "Add at least one property");
    needsOne(values.hasSavings, values.savings, "savings", "Add at least one account");
    needsOne(values.hasPensions, values.pensions, "pensions", "Add at least one pension");
    needsOne(values.hasBusinesses, values.businesses, "businesses", "Add at least one business");
    needsOne(values.hasIP, values.ipAssets, "ipAssets", "Add at least one asset");
    needsOne(values.hasChattels, values.chattels, "chattels", "Add at least one item");
    needsOne(
      values.hasOtherAssets,
      values.otherAssets,
      "otherAssets",
      "Add at least one asset",
    );
  });

export type AssetsForm = z.infer<typeof individualAssetsSchema>;
type ListKey = "realEstate" | "savings" | "pensions" | "businesses" | "ipAssets" | "chattels" | "otherAssets";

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
  id: makeId("re"),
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
  ownershipShare: "",
  ownershipMode: "",
  ownershipModeOther: "",
  coOwnerDetails: "",
  thirdPartyInterest: "",
  thirdPartyDetail: "",
  ...blankTreatment,
});

const blankSavings = () => ({
  id: makeId("sav"),
  institution: "",
  accountType: "",
  balance: "",
  ...blankTreatment,
});

const blankPension = () => ({
  id: makeId("pen"),
  provider: "",
  value: "",
  valueUnknown: false,
  ...blankTreatment,
});

const blankBusiness = () => ({
  id: makeId("biz"),
  name: "",
  entityType: "",
  turnover: "",
  netProfit: "",
  ownershipPercent: "",
  valueOfStake: "",
  valueUnknown: false,
  justification: "",
  ...blankTreatment,
});

const blankIp = () => ({
  id: makeId("ip"),
  name: "",
  ipType: "",
  value: "",
  valueUnknown: false,
  registrationNumber: "",
  description: "",
  ...blankTreatment,
});

const blankChattel = () => ({
  id: makeId("chat"),
  description: "",
  category: "",
  value: "",
  valueUnknown: false,
  ...blankTreatment,
});

const blankOtherAsset = () => ({
  id: makeId("other"),
  description: "",
  value: "",
  valueUnknown: false,
  ...blankTreatment,
});

const EMPTY_FORM: AssetsForm = {
  hasRealEstate: "No",
  realEstate: [],
  hasSavings: "No",
  savings: [],
  hasPensions: "No",
  pensions: [],
  hasBusinesses: "No",
  businesses: [],
  hasIP: "No",
  ipAssets: [],
  hasChattels: "No",
  chattels: [],
  hasOtherAssets: "No",
  otherAssets: [],
};

/* -------------------------------------------------------------------------- */
/*  Data extraction: API section  <->  form values                             */
/* -------------------------------------------------------------------------- */

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
const flag = (value: unknown) => value === true;
const choice = (value: unknown): "Yes" | "No" => (value === "Yes" ? "Yes" : "No");
const rows = (value: unknown) =>
  (Array.isArray(value) ? value : []) as Record<string, unknown>[];

/** Every row keeps whatever treatment it was saved with. */
const treatmentFrom = (row: Record<string, unknown>) => ({
  treatment: text(row.treatment),
  contributionText: text(row.contributionText),
  percentageValue: text(row.percentageValue),
  customText: text(row.customText),
});

/** `myInformation.individualAssets` -> the form values. */
export function fromApi(saved: Record<string, unknown> | undefined): AssetsForm {
  if (!saved) return EMPTY_FORM;

  return {
    hasRealEstate: choice(saved.hasRealEstate),
    realEstate: rows(saved.realEstate).map((row) => ({
      id: text(row.id) || makeId("re"),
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
      ownershipShare: text(row.ownershipShare),
      ownershipMode: text(row.ownershipMode),
      ownershipModeOther: text(row.ownershipModeOther),
      coOwnerDetails: text(row.coOwnerDetails),
      thirdPartyInterest: text(row.thirdPartyInterest),
      thirdPartyDetail: text(row.thirdPartyDetail),
      ...treatmentFrom(row),
    })),

    hasSavings: choice(saved.hasSavings),
    savings: rows(saved.savings).map((row) => ({
      id: text(row.id) || makeId("sav"),
      institution: text(row.institution),
      accountType: text(row.accountType),
      balance: text(row.balance),
      ...treatmentFrom(row),
    })),

    hasPensions: choice(saved.hasPensions),
    pensions: rows(saved.pensions).map((row) => ({
      id: text(row.id) || makeId("pen"),
      provider: text(row.provider),
      value: text(row.value),
      valueUnknown: flag(row.valueUnknown),
      ...treatmentFrom(row),
    })),

    hasBusinesses: choice(saved.hasBusinesses),
    businesses: rows(saved.businesses).map((row) => ({
      id: text(row.id) || makeId("biz"),
      name: text(row.name),
      entityType: text(row.entityType),
      turnover: text(row.turnover),
      netProfit: text(row.netProfit),
      ownershipPercent: text(row.ownershipPercent),
      valueOfStake: text(row.valueOfStake),
      valueUnknown: flag(row.valueUnknown),
      justification: text(row.justification),
      ...treatmentFrom(row),
    })),

    hasIP: choice(saved.hasIP),
    ipAssets: rows(saved.ipAssets).map((row) => ({
      id: text(row.id) || makeId("ip"),
      name: text(row.name),
      ipType: text(row.ipType),
      value: text(row.value),
      valueUnknown: flag(row.valueUnknown),
      registrationNumber: text(row.registrationNumber),
      description: text(row.description),
      ...treatmentFrom(row),
    })),

    hasChattels: choice(saved.hasChattels),
    chattels: rows(saved.chattels).map((row) => ({
      id: text(row.id) || makeId("chat"),
      description: text(row.description),
      category: text(row.category),
      value: text(row.value),
      valueUnknown: flag(row.valueUnknown),
      ...treatmentFrom(row),
    })),

    hasOtherAssets: choice(saved.hasOtherAssets),
    otherAssets: rows(saved.otherAssets).map((row) => ({
      id: text(row.id) || makeId("other"),
      description: text(row.description),
      value: text(row.value),
      valueUnknown: flag(row.valueUnknown),
      ...treatmentFrom(row),
    })),
  };
}

/**
 * The form values -> the body posted to the questionnaire endpoint. The shape
 * is already what the API stores, so this only names the keys that are sent.
 */
export function toPayload(values: AssetsForm) {
  return {
    hasRealEstate: values.hasRealEstate,
    realEstate: values.realEstate,
    hasSavings: values.hasSavings,
    savings: values.savings,
    hasPensions: values.hasPensions,
    pensions: values.pensions,
    hasBusinesses: values.hasBusinesses,
    businesses: values.businesses,
    hasIP: values.hasIP,
    ipAssets: values.ipAssets,
    hasChattels: values.hasChattels,
    chattels: values.chattels,
    hasOtherAssets: values.hasOtherAssets,
    otherAssets: values.otherAssets,
  };
}

/* -------------------------------------------------------------------------- */
/*  Reading the form                                                           */
/* -------------------------------------------------------------------------- */

type Form = UseFormReturn<AssetsForm>;
type Path = FieldPath<AssetsForm>;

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

/** Whether anything in this row was refused, so the row can be outlined. */
function rowHasError(errors: unknown, key: ListKey, index: number): boolean {
  const list = (errors as Record<string, unknown> | undefined)?.[key];
  return Boolean(Array.isArray(list) ? list[index] : undefined);
}

/* -------------------------------------------------------------------------- */
/*  Small UI building blocks                                                   */
/* -------------------------------------------------------------------------- */

/** Every control looks the same, and turns rose when its answer was refused. */
const inputClass = (hasError: boolean, extra = "") =>
  [
    "w-full rounded-xl border px-4 py-3 text-[13.5px] font-medium text-slate-900 transition-all duration-200",
    "placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:ring-4 outline-none",
    "disabled:cursor-not-allowed disabled:opacity-70 min-h-[46px] h-[46px]",
    hasError
      ? "border-rose-300 bg-rose-50/40 focus:border-rose-400 focus:ring-rose-500/10"
      : "border-slate-200 bg-[#FBFBFE] focus:border-[#6366F1] focus:ring-[#6366F1]/10",
    extra,
  ].join(" ");

const textareaClass =
  "w-full rounded-xl border border-slate-200 bg-[#FBFBFE] px-4 py-3 text-[13.5px] font-medium text-slate-900 transition-all duration-200 placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:border-[#6366F1] focus:ring-4 focus:ring-[#6366F1]/10 outline-none disabled:cursor-not-allowed disabled:opacity-70 min-h-[90px] resize-y";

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

/** The question above a group of answers. */
function QuestionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-3 block text-[14px] sm:text-[14.5px] font-bold tracking-tight text-slate-900 leading-relaxed">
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
  label,
  checked,
  registration,
}: {
  id: string;
  label: string;
  checked: boolean;
  registration: UseFormRegisterReturn;
}) {
  return (
    <label
      htmlFor={id}
      className={`group relative flex items-center gap-3.5 rounded-xl border p-4 text-left transition-all duration-200 cursor-pointer ${
        checked
          ? "border-[#6366F1] bg-[#6366F1]/5 ring-2 ring-[#6366F1]/20 shadow-xs"
          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
      }`}
    >
      <input type="radio" id={id} value={label} className="sr-only" {...registration} />
      <span
        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200 ${
          checked
            ? "border-[#6366F1] bg-[#6366F1]"
            : "border-slate-300 bg-white group-hover:border-slate-400"
        }`}
      >
        {checked && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
      </span>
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

/** The Yes / No pair above a list. */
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
          label={option}
          checked={value === option}
          registration={registration}
        />
      ))}
    </div>
  );
}

/** The box a list of rows sits in, with the button that adds another. */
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

/** One row of a list, with the button that removes it. */
function RowItem({
  hasError,
  onDelete,
  children,
}: {
  hasError: boolean;
  onDelete: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`relative rounded-xl border bg-white p-5 shadow-xs transition-all ${
        hasError ? "border-rose-300 ring-1 ring-rose-200" : "border-slate-200/90"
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
    </div>
  );
}

/** A row of fields inside one list row. */
function RowGrid({ columns, children }: { columns: string; children: React.ReactNode }) {
  return (
    <div className={`mb-3.5 grid grid-cols-1 gap-3.5 items-start ${columns}`}>{children}</div>
  );
}

/** One text or number box inside a row. */
function RowText({
  form,
  path,
  placeholder,
  info,
  ...input
}: {
  form: Form;
  path: Path;
  placeholder: string;
  info?: string;
  // `form` is also a native input attribute, so it is kept out of the way.
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "form">) {
  const error = errorAt(form.formState.errors, path);
  return (
    <div className="w-full">
      <div className="relative w-full">
        <input
          type="text"
          placeholder={placeholder}
          title={info}
          className={inputClass(!!error, info ? "pr-9" : "")}
          {...input}
          {...form.register(path)}
        />
        {info && (
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
            <Tooltip text={info} />
          </div>
        )}
      </div>
      <FieldError path={path} error={error} />
    </div>
  );
}

/** One dropdown inside a row. */
function RowSelect({
  form,
  path,
  placeholder,
  options,
  info,
  value,
}: {
  form: Form;
  path: Path;
  placeholder: string;
  options: Option[];
  info?: string;
  value: string;
}) {
  const error = errorAt(form.formState.errors, path);
  return (
    <div className="w-full">
      <div className="relative w-full">
        <select
          title={info}
          className={inputClass(
            !!error,
            `appearance-none ${info ? "pr-16" : "pr-10"} cursor-pointer ${
              value ? "text-slate-900 font-medium" : "text-slate-400"
            }`,
          )}
          {...form.register(path)}
        >
          <option value="" disabled className="text-slate-400">
            {placeholder}
          </option>
          {options.map((option) => (
            <option key={option.value} value={option.value} className="text-slate-900 font-medium">
              {option.label}
            </option>
          ))}
        </select>
        <div
          className={`pointer-events-none absolute ${
            info ? "right-9" : "right-3.5"
          } top-1/2 -translate-y-1/2 text-slate-400`}
        >
          <ChevronDown className="h-4 w-4" />
        </div>
        {info && (
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
            <Tooltip text={info} />
          </div>
        )}
      </div>
      <FieldError path={path} error={error} />
    </div>
  );
}

/**
 * A value box with the "I am unsure" tick beside it. Ticking it empties the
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
  const path = `${rowPath}.${field}` as Path;
  const unknownPath = `${rowPath}.valueUnknown` as Path;
  const error = errorAt(form.formState.errors, path);

  return (
    <div>
      <input
        type="number"
        id={`val_${rowPath.replace(/\./g, "_")}`}
        required={!unknown}
        disabled={unknown}
        placeholder={unknown ? "Value unknown" : placeholder}
        className={inputClass(!!error)}
        {...form.register(path)}
        value={unknown ? "" : value}
      />
      <FieldError path={path} error={error} />
      <div className="mt-2 flex items-center justify-between gap-2">
        <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-slate-600">
          <input
            type="checkbox"
            className="h-4 w-4 rounded-md border-slate-300 text-indigo-600 focus:ring-indigo-500 accent-indigo-600 cursor-pointer"
            {...form.register(unknownPath)}
          />
          I am unsure of the current value.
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
 * How one asset should be treated. Three of the five answers ask a follow-up
 * question, which appears underneath once that answer is chosen.
 */
function RowTreatment({
  form,
  rowPath,
  treatment,
  label = "How should this be shared?",
  options = ALL_TREATMENTS,
  tips = SHARED_TIPS,
}: {
  form: Form;
  rowPath: string;
  treatment: string;
  label?: string;
  options?: Option[];
  tips?: TreatmentTips;
}) {
  const errors = form.formState.errors;
  const path = (field: string) => `${rowPath}.${field}` as Path;
  const error = (field: string) => errorAt(errors, path(field));

  return (
    <div className="mt-3.5">
      <div className="relative">
        <select
          id={`treatment_${rowPath.replace(/\./g, "_")}`}
          required
          title={tips.select}
          className={[
            "w-full appearance-none rounded-xl border bg-white px-4 py-3 text-[13.5px] font-medium text-slate-900 shadow-2xs transition-all",
            "hover:border-slate-300 focus:ring-4 outline-none cursor-pointer pr-16",
            error("treatment")
              ? "border-rose-300 bg-rose-50/40 focus:border-rose-400 focus:ring-rose-500/10"
              : "border-slate-200 focus:border-[#6366F1] focus:ring-[#6366F1]/10",
          ].join(" ")}
          {...form.register(path("treatment"))}
        >
          <option value="">{label}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <div className="pointer-events-none absolute right-9 top-1/2 -translate-y-1/2 text-slate-400">
          <ChevronDown className="h-4.5 w-4.5" />
        </div>
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
          <Tooltip text={tips.select} />
        </div>
      </div>
      <FieldError path={path("treatment")} error={error("treatment")} />

      {treatment === "Contribution" && (
        <div className="mt-3.5 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-4 shadow-xs">
          <label className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-slate-800">
            <span>Define contribution (e.g., salary, initial deposit):</span>
            <Tooltip text={tips.contribution} />
          </label>
          <input
            type="text"
            placeholder="Explain your contribution logic"
            className={inputClass(!!error("contributionText"))}
            {...form.register(path("contributionText"))}
          />
          <FieldError path={path("contributionText")} error={error("contributionText")} />
        </div>
      )}

      {treatment === "Percentage" && (
        <div className="mt-3.5 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-4 shadow-xs">
          <label className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-slate-800">
            <span>Specify percentage (e.g., 60/40):</span>
            <Tooltip text={tips.percentage} />
          </label>
          <input
            type="number"
            min={0}
            max={100}
            placeholder="Percentage (%)"
            className={inputClass(!!error("percentageValue"))}
            {...form.register(path("percentageValue"))}
          />
          <FieldError path={path("percentageValue")} error={error("percentageValue")} />
        </div>
      )}

      {treatment === "Custom" && (
        <div className="mt-3.5 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-4 shadow-xs">
          <label className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-slate-800">
            <span>Custom arrangement details:</span>
            <Tooltip text={tips.custom} />
          </label>
          <textarea
            placeholder="Create your own arrangement..."
            className={textareaClass}
            {...form.register(path("customText"))}
          />
          <FieldError path={path("customText")} error={error("customText")} />
        </div>
      )}
    </div>
  );
}

/**
 * One asset category: its own card, a yes/no question, and the list of rows
 * that opens when the answer is yes.
 */
function Category({
  index,
  icon,
  title,
  info,
  question,
  flagName,
  flagValue,
  registration,
  matrixTitle,
  addLabel,
  listPath,
  listError: message,
  onAdd,
  children,
}: {
  index: number;
  icon: React.ReactNode;
  title: string;
  info: string;
  question: string;
  flagName: string;
  flagValue: string;
  registration: UseFormRegisterReturn;
  matrixTitle: string;
  addLabel: string;
  listPath: string;
  listError?: string;
  onAdd: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_24px_rgba(99,102,241,0.06)] hover:border-slate-300/90 transition-all duration-300">
      <div className="mb-5 flex items-center gap-3.5">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${
            SECTION_BADGES[index % SECTION_BADGES.length]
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

      <div className="[&>*:last-child]:mb-0">
        <QuestionLabel>{question}</QuestionLabel>
        <YesNoCards name={flagName} value={flagValue} registration={registration} />

        {flagValue === "Yes" && (
          <MatrixBox
            title={matrixTitle}
            path={listPath}
            error={message}
            addLabel={addLabel}
            onAdd={onAdd}
          >
            {children}
          </MatrixBox>
        )}
      </div>
    </section>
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
 * generated row field has no id of its own, so its message is found instead.
 */
function focusFirstError(errors: unknown) {
  const path = errorPaths(errors)[0];
  if (!path) return;
  const escaped = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(path) : path;
  const target =
    document.querySelector<HTMLElement>(`[name="${escaped}"]`) ??
    document.getElementById(path) ??
    document.querySelector<HTMLElement>(`[data-error-path="${escaped}"]`);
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

export type IndividualAssetsPayload = ReturnType<typeof toPayload>;

export default function IndividualAssetsForm({
  initialValues,
  onSubmit,
  onValuesChange,
  readOnly = false,
  embedded = false,
  isSaving = false,
  submitDisabled = false,
  stepInfo,
  exitHref,
  title,
  description,
  submitLabel,
  status,
  onEdit,
}: SectionFormProps<IndividualAssetsPayload>) {
  const ask = (you: string, they: string) => (readOnly ? they : you);
  const form = useForm<AssetsForm>({
    resolver: zodResolver(individualAssetsSchema),
    defaultValues: fromApi(initialValues),
    mode: "onSubmit",
    reValidateMode: "onChange",
    shouldFocusError: false,
  });

  const { control, register, handleSubmit, getValues, formState } = form;
  const { errors } = formState;

  const realEstate = useFieldArray({ control, name: "realEstate" });
  const savings = useFieldArray({ control, name: "savings" });
  const pensions = useFieldArray({ control, name: "pensions" });
  const businesses = useFieldArray({ control, name: "businesses" });
  const ipAssets = useFieldArray({ control, name: "ipAssets" });
  const chattels = useFieldArray({ control, name: "chattels" });
  const otherAssets = useFieldArray({ control, name: "otherAssets" });

  // Nothing can be saved while the partner is reviewing or editing.
  const iAmWaitingForReview = submitDisabled;

  // LOAD: shows the answers handed in; edits are reported back to the caller.
  useSectionFormSync(form, { initialValues, fromApi, toPayload, onValuesChange, onEdit });

  /* 3. VALIDATE -> 4. EXTRACT -> 5. SAVE ----------------------------------- */
  const onContinue = handleSubmit(
    (values) => onSubmit?.(toPayload(values)),
    (fieldErrors) => focusFirstError(fieldErrors),
  );

  /**
   * Every answer, watched: the yes/no toggles decide which lists are open, and
   * each row's treatment and "I am unsure" tick decide what it shows.
   */
  const values = useWatch({ control, defaultValue: EMPTY_FORM }) as AssetsForm;

  /** Answering "yes" opens the list with one row ready to fill, "no" closes it. */
  const toggleList = (key: ListKey, blank: () => unknown) =>
    register(`has${key[0].toUpperCase()}${key.slice(1)}` as Path, {
      onChange: (event) => {
        if (event.target.value === "Yes") {
          if (getValues(key).length === 0) form.setValue(key, [blank()] as never);
        } else {
          form.setValue(key, [] as never);
        }
      },
    });

  const summary = errorSummary(errors);
  const livePayload = SHOW_PAYLOAD_PREVIEW ? toPayload(getValues()) : null;

  return (
    <div className={pageShellClass(embedded)}>
      <div className={pageInnerClass(embedded)}>
        {/* ------------------------------ Header ------------------------------ */}
        <header className="mb-7 flex items-start justify-between gap-6">
          <div>
            {stepInfo && (
              <div className="mb-2 flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-50 to-purple-50 px-3 py-1 text-[11.5px] font-semibold text-indigo-700 border border-indigo-100/90 shadow-2xs">
                  Step {stepInfo.number} of {stepInfo.total}
                </span>
              </div>
            )}

            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F89AA8] via-[#E28691] to-[#C0374F] text-white shadow-md shadow-slate-900/10 ring-1 ring-white/30 ring-inset [&>svg]:h-5.5 [&>svg]:w-5.5 [&>svg]:stroke-[2.2] [&>svg]:text-white [&>svg]:drop-shadow-xs">
                <Landmark className="h-5 w-5" />
              </div>
              <h1 className="text-2xl sm:text-[27px] font-bold tracking-tight text-slate-900">
                {title ?? <>Your Individual Assets</>}
              </h1>
            </div>

            <p className="mt-2 pl-[58px] max-w-2xl text-[13.5px] leading-relaxed text-[#64748B]">
              {description ?? (
                <>
                  Please tell us about the assets you personally own or partly own, including any
                  owned with another person such as a parent, family member, business partner or
                  trust.
                </>
              )}
            </p>
          </div>

          <HeaderIllustration />
        </header>

        <form onSubmit={onContinue} noValidate className="space-y-6">
          {/* A disabled fieldset disables every control inside it, for read-only views. */}
          {/* Read-only while the partner reviews or edits (submitDisabled). */}
          <fieldset disabled={readOnly || submitDisabled} className="m-0 min-w-0 space-y-6 border-0 p-0">
          {/* -------------------- 1. Property & real estate -------------------- */}
          <Category
            index={0}
            icon={<Home className="h-5 w-5" />}
            title="Property & Real Estate"
            info="Include any property you own entirely or partly, including overseas properties and interests held with family members, trusts, or business partners."
            question={ask("Do you own, partly own, or have a financial interest in any real estate / properties?", "Do they own, partly own, or have a financial interest in any real estate / properties?")}
            flagName="has_realEstate"
            flagValue={values.hasRealEstate}
            registration={toggleList("realEstate", blankRealEstate)}
            matrixTitle="Properties"
            addLabel="Add property"
            listPath="realEstate"
            listError={listError(errors, "realEstate")}
            onAdd={() => realEstate.append(blankRealEstate())}
          >
            {realEstate.fields.map((row, index) => {
              const current = values.realEstate?.[index];
              const rowPath = `realEstate.${index}`;
              return (
                <RowItem
                  key={row.id}
                  hasError={rowHasError(errors, "realEstate", index)}
                  onDelete={() => realEstate.remove(index)}
                >
                  <RowGrid columns="sm:grid-cols-2">
                    <RowText
                      form={form}
                      path={`${rowPath}.addressLine1` as Path}
                      placeholder="Address line 1"
                    />
                    <RowText
                      form={form}
                      path={`${rowPath}.addressLine2` as Path}
                      placeholder="Address line 2 (optional)"
                    />
                  </RowGrid>

                  <RowGrid columns="sm:grid-cols-2">
                    <RowText
                      form={form}
                      path={`${rowPath}.city` as Path}
                      placeholder="Town / City"
                    />
                    <RowText
                      form={form}
                      path={`${rowPath}.region` as Path}
                      placeholder="State / Region (optional)"
                    />
                  </RowGrid>

                  <RowGrid columns="sm:grid-cols-2">
                    <RowText
                      form={form}
                      path={`${rowPath}.postcode` as Path}
                      placeholder="Postcode / ZIP code"
                    />
                    <RowText
                      form={form}
                      path={`${rowPath}.country` as Path}
                      placeholder="Country"
                    />
                  </RowGrid>

                  <RowGrid columns="sm:grid-cols-2">
                    <div className="w-full space-y-3.5">
                      <RowSelect
                        form={form}
                        path={`${rowPath}.propertyType` as Path}
                        placeholder="Property type"
                        options={PROPERTY_TYPES}
                        value={current?.propertyType ?? ""}
                      />
                      {current?.propertyType === "Other" && (
                        <RowText
                          form={form}
                          path={`${rowPath}.propertyTypeOther` as Path}
                          placeholder="Please specify the property type"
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

                  <RowGrid columns="sm:grid-cols-3">
                    <RowText
                      form={form}
                      path={`${rowPath}.mortgageBalance` as Path}
                      placeholder="Mortgage balance (£)"
                      type="number"
                    />
                    <RowText
                      form={form}
                      path={`${rowPath}.earlyPenalty` as Path}
                      placeholder="Early penalty charges (£)"
                      type="number"
                    />
                    <RowText
                      form={form}
                      path={`${rowPath}.ownershipShare` as Path}
                      placeholder="Ownership share %"
                      type="number"
                      min={0}
                      max={100}
                      info={TIPS.ownershipShare}
                    />
                  </RowGrid>

                  <RowGrid columns="sm:grid-cols-2">
                    <div className="w-full space-y-3.5">
                      <RowSelect
                        form={form}
                        path={`${rowPath}.ownershipMode` as Path}
                        placeholder="Who owns this property?"
                        options={OWNERSHIP_MODES}
                        info={TIPS.ownershipMode}
                        value={current?.ownershipMode ?? ""}
                      />
                      {current?.ownershipMode === "Other" && (
                        <RowText
                          form={form}
                          path={`${rowPath}.ownershipModeOther` as Path}
                          placeholder="Please specify, e.g. held in trust, company-owned"
                        />
                      )}
                    </div>
                    <RowSelect
                      form={form}
                      path={`${rowPath}.thirdPartyInterest` as Path}
                      placeholder="Third-party interest?"
                      options={YES_NO_OPTIONS}
                      info={TIPS.thirdParty}
                      value={current?.thirdPartyInterest ?? ""}
                    />
                  </RowGrid>

                  {current?.ownershipMode === "Jointly" && (
                    <textarea
                      placeholder="Specify co-owner names, shares, and relationship."
                      className={`${textareaClass} mb-3.5`}
                      {...register(`${rowPath}.coOwnerDetails` as Path)}
                    />
                  )}

                  {current?.thirdPartyInterest === "Yes" && (
                    <textarea
                      placeholder="Specify who holds the interest (e.g. parent loan) and if a written agreement exists."
                      className={`${textareaClass} mb-3.5`}
                      {...register(`${rowPath}.thirdPartyDetail` as Path)}
                    />
                  )}

                  <RowTreatment
                    form={form}
                    rowPath={rowPath}
                    treatment={current?.treatment ?? ""}
                  />
                </RowItem>
              );
            })}
          </Category>

          {/* ------------------- 2. Savings & investments ---------------------- */}
          <Category
            index={1}
            icon={<ChartColumnIncreasing className="h-5 w-5" />}
            title="Savings & Investments"
            info="Include bank accounts, ISAs, investment portfolios, premium bonds, cryptocurrency holdings, and cash savings held in your sole name."
            question={ask("Do you currently hold any personal bank accounts, cash savings, premium bonds, or investment portfolios?", "Do they currently hold any personal bank accounts, cash savings, premium bonds, or investment portfolios?")}
            flagName="has_savings"
            flagValue={values.hasSavings}
            registration={toggleList("savings", blankSavings)}
            matrixTitle="Savings & investment accounts"
            addLabel="Add savings / portfolio account"
            listPath="savings"
            listError={listError(errors, "savings")}
            onAdd={() => savings.append(blankSavings())}
          >
            {savings.fields.map((row, index) => {
              const current = values.savings?.[index];
              const rowPath = `savings.${index}`;
              return (
                <RowItem
                  key={row.id}
                  hasError={rowHasError(errors, "savings", index)}
                  onDelete={() => savings.remove(index)}
                >
                  <RowGrid columns="sm:grid-cols-3">
                    <RowText
                      form={form}
                      path={`${rowPath}.institution` as Path}
                      placeholder="Institution / bank name"
                    />
                    <RowSelect
                      form={form}
                      path={`${rowPath}.accountType` as Path}
                      placeholder="Account type"
                      options={ACCOUNT_TYPES}
                      value={current?.accountType ?? ""}
                    />
                    <RowText
                      form={form}
                      path={`${rowPath}.balance` as Path}
                      placeholder="Balance (GBP)"
                      type="number"
                    />
                  </RowGrid>

                  <RowTreatment
                    form={form}
                    rowPath={rowPath}
                    treatment={current?.treatment ?? ""}
                  />
                </RowItem>
              );
            })}
          </Category>

          {/* --------------- 3. Pensions & retirement funds -------------------- */}
          <Category
            index={2}
            icon={<Umbrella className="h-5 w-5" />}
            title="Pensions & Retirement Funds"
            info="Pension values may be relevant during relationship breakdowns. Please provide your most recent valuation where available."
            question={ask("Do you hold any private, corporate, or state pension pots or retirement annuities?", "Do they hold any private, corporate, or state pension pots or retirement annuities?")}
            flagName="has_pensions"
            flagValue={values.hasPensions}
            registration={toggleList("pensions", blankPension)}
            matrixTitle="Pensions"
            addLabel="Add pension pot"
            listPath="pensions"
            listError={listError(errors, "pensions")}
            onAdd={() => pensions.append(blankPension())}
          >
            {pensions.fields.map((row, index) => {
              const current = values.pensions?.[index];
              const rowPath = `pensions.${index}`;
              return (
                <RowItem
                  key={row.id}
                  hasError={rowHasError(errors, "pensions", index)}
                  onDelete={() => pensions.remove(index)}
                >
                  <RowGrid columns="sm:grid-cols-2">
                    <RowText
                      form={form}
                      path={`${rowPath}.provider` as Path}
                      placeholder="Pension provider name"
                    />
                    <RowValue
                      form={form}
                      rowPath={rowPath}
                      field="value"
                      placeholder="Current CETV valuation (£)"
                      value={current?.value ?? ""}
                      unknown={current?.valueUnknown ?? false}
                    />
                  </RowGrid>

                  <RowTreatment
                    form={form}
                    rowPath={rowPath}
                    treatment={current?.treatment ?? ""}
                  />
                </RowItem>
              );
            })}
          </Category>

          {/* -------------------- 4. Business interests ------------------------ */}
          <Category
            index={3}
            icon={<Briefcase className="h-5 w-5" />}
            title="Business Interests"
            info="Include any companies, partnerships, sole trader businesses, or shareholdings, whether active, dormant, or awaiting sale."
            question={ask("Are you a director, shareholder, partner, or sole trader in any active or dormant business?", "Are they a director, shareholder, partner, or sole trader in any active or dormant business?")}
            flagName="has_businesses"
            flagValue={values.hasBusinesses}
            registration={toggleList("businesses", blankBusiness)}
            matrixTitle="Businesses"
            addLabel="Add business"
            listPath="businesses"
            listError={listError(errors, "businesses")}
            onAdd={() => businesses.append(blankBusiness())}
          >
            {businesses.fields.map((row, index) => {
              const current = values.businesses?.[index];
              const rowPath = `businesses.${index}`;
              const unknown = current?.valueUnknown ?? false;
              return (
                <RowItem
                  key={row.id}
                  hasError={rowHasError(errors, "businesses", index)}
                  onDelete={() => businesses.remove(index)}
                >
                  <RowGrid columns="sm:grid-cols-[2fr_1fr]">
                    <RowText
                      form={form}
                      path={`${rowPath}.name` as Path}
                      placeholder="Registered business name"
                    />
                    <RowSelect
                      form={form}
                      path={`${rowPath}.entityType` as Path}
                      placeholder="Entity structure"
                      options={ENTITY_TYPES}
                      value={current?.entityType ?? ""}
                    />
                  </RowGrid>

                  <RowGrid columns="sm:grid-cols-3">
                    <RowText
                      form={form}
                      path={`${rowPath}.turnover` as Path}
                      placeholder="Turnover (£) (optional)"
                      type="number"
                    />
                    <RowText
                      form={form}
                      path={`${rowPath}.netProfit` as Path}
                      placeholder="Net profit (£) (optional)"
                      type="number"
                    />
                    <RowText
                      form={form}
                      path={`${rowPath}.ownershipPercent` as Path}
                      placeholder="Ownership %"
                      type="number"
                      min={0}
                      max={100}
                      info={TIPS.ownershipShare}
                    />
                  </RowGrid>

                  <RowGrid columns="sm:grid-cols-2">
                    <RowValue
                      form={form}
                      rowPath={rowPath}
                      field="valueOfStake"
                      placeholder="Value of stake (£)"
                      value={current?.valueOfStake ?? ""}
                      unknown={unknown}
                    />
                    <div className="relative w-full">
                      <input
                        type="text"
                        placeholder={
                          unknown
                            ? "Not required (value unknown)"
                            : "Valuation justification (e.g. book value)"
                        }
                        title={TIPS.justification}
                        disabled={unknown}
                        className={inputClass(false, "pr-9")}
                        {...register(`${rowPath}.justification` as Path)}
                        value={unknown ? "" : (current?.justification ?? "")}
                      />
                      <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                        <Tooltip text={TIPS.justification} />
                      </div>
                    </div>
                  </RowGrid>

                  <RowTreatment
                    form={form}
                    rowPath={rowPath}
                    treatment={current?.treatment ?? ""}
                    options={BUSINESS_TREATMENTS}
                  />
                </RowItem>
              );
            })}
          </Category>

          {/* -------------------- 5. Intellectual property -------------------- */}
          <Category
            index={4}
            icon={<FileText className="h-5 w-5" />}
            title="Intellectual Property"
            info="Intellectual property may include patents, trademarks, copyrights, websites, software, domain names, and royalty arrangements with financial value."
            question={ask("Do you personally own any intellectual property or licensing rights that have financial value?", "Do they personally own any intellectual property or licensing rights that have financial value?")}
            flagName="has_ipAssets"
            flagValue={values.hasIP}
            registration={register("hasIP", {
              onChange: (event) => {
                if (event.target.value === "Yes") {
                  if (getValues("ipAssets").length === 0) {
                    form.setValue("ipAssets", [blankIp()]);
                  }
                } else {
                  form.setValue("ipAssets", []);
                }
              },
            })}
            matrixTitle="Intellectual property"
            addLabel="Add intellectual property"
            listPath="ipAssets"
            listError={listError(errors, "ipAssets")}
            onAdd={() => ipAssets.append(blankIp())}
          >
            {ipAssets.fields.map((row, index) => {
              const current = values.ipAssets?.[index];
              const rowPath = `ipAssets.${index}`;
              return (
                <RowItem
                  key={row.id}
                  hasError={rowHasError(errors, "ipAssets", index)}
                  onDelete={() => ipAssets.remove(index)}
                >
                  <RowGrid columns="sm:grid-cols-[1.5fr_1fr]">
                    <RowText
                      form={form}
                      path={`${rowPath}.name` as Path}
                      placeholder="Intellectual property name"
                    />
                    <RowSelect
                      form={form}
                      path={`${rowPath}.ipType` as Path}
                      placeholder="IP type"
                      options={IP_TYPES}
                      value={current?.ipType ?? ""}
                    />
                  </RowGrid>

                  <RowGrid columns="sm:grid-cols-2">
                    <RowValue
                      form={form}
                      rowPath={rowPath}
                      field="value"
                      placeholder="Estimated value (£)"
                      value={current?.value ?? ""}
                      unknown={current?.valueUnknown ?? false}
                    />
                    <RowText
                      form={form}
                      path={`${rowPath}.registrationNumber` as Path}
                      placeholder="Registration / reference number (optional)"
                    />
                  </RowGrid>

                  <textarea
                    placeholder="Brief description (optional)"
                    className={`${textareaClass} mb-3.5`}
                    {...register(`${rowPath}.description` as Path)}
                  />

                  <RowTreatment
                    form={form}
                    rowPath={rowPath}
                    treatment={current?.treatment ?? ""}
                    label="How should this be treated?"
                    tips={TREATED_TIPS}
                  />
                </RowItem>
              );
            })}
          </Category>

          {/* ------------- 6. High-value personal belongings ------------------- */}
          <Category
            index={5}
            icon={<Gem className="h-5 w-5" />}
            title="High-Value Personal Belongings"
            info="Include items valued individually at more than £5,000, such as vehicles, jewellery, artwork, watches, or digital assets."
            question={ask("Do you own any personal belongings valued individually over \u00a35,000 (such as vehicles, jewellery, artwork, or cryptocurrency)?", "Do they own any personal belongings valued individually over \u00a35,000 (such as vehicles, jewellery, artwork, or cryptocurrency)?")}
            flagName="has_chattels"
            flagValue={values.hasChattels}
            registration={toggleList("chattels", blankChattel)}
            matrixTitle="High-value items"
            addLabel="Add item"
            listPath="chattels"
            listError={listError(errors, "chattels")}
            onAdd={() => chattels.append(blankChattel())}
          >
            {chattels.fields.map((row, index) => {
              const current = values.chattels?.[index];
              const rowPath = `chattels.${index}`;
              return (
                <RowItem
                  key={row.id}
                  hasError={rowHasError(errors, "chattels", index)}
                  onDelete={() => chattels.remove(index)}
                >
                  <RowGrid columns="sm:grid-cols-[2fr_1.5fr_1fr]">
                    <RowText
                      form={form}
                      path={`${rowPath}.description` as Path}
                      placeholder="Item description / name"
                    />
                    <RowSelect
                      form={form}
                      path={`${rowPath}.category` as Path}
                      placeholder="Category"
                      options={CHATTEL_CATEGORIES}
                      value={current?.category ?? ""}
                    />
                    <RowValue
                      form={form}
                      rowPath={rowPath}
                      field="value"
                      placeholder="Value (GBP)"
                      value={current?.value ?? ""}
                      unknown={current?.valueUnknown ?? false}
                    />
                  </RowGrid>

                  <RowTreatment
                    form={form}
                    rowPath={rowPath}
                    treatment={current?.treatment ?? ""}
                  />
                </RowItem>
              );
            })}
          </Category>

          {/* ------------------- 7. Other personal assets --------------------- */}
          <Category
            index={6}
            icon={<Boxes className="h-5 w-5" />}
            title="Other Personal Assets"
            info="Include any inheritances, trust interests, offshore accounts, future entitlements, or assets not captured elsewhere in this questionnaire."
            question={ask("Have we missed anything? Do you own or expect to receive any other assets, financial interests, inheritances, or property not listed above?", "Do they own or expect to receive any other assets, financial interests, inheritances, or property not listed above?")}
            flagName="has_otherAssets"
            flagValue={values.hasOtherAssets}
            registration={toggleList("otherAssets", blankOtherAsset)}
            matrixTitle="Other assets"
            addLabel="Add other asset"
            listPath="otherAssets"
            listError={listError(errors, "otherAssets")}
            onAdd={() => otherAssets.append(blankOtherAsset())}
          >
            {otherAssets.fields.map((row, index) => {
              const current = values.otherAssets?.[index];
              const rowPath = `otherAssets.${index}`;
              return (
                <RowItem
                  key={row.id}
                  hasError={rowHasError(errors, "otherAssets", index)}
                  onDelete={() => otherAssets.remove(index)}
                >
                  <RowGrid columns="sm:grid-cols-[2fr_1fr]">
                    <RowText
                      form={form}
                      path={`${rowPath}.description` as Path}
                      placeholder="Asset name / description (e.g. trust interest, offshore account)"
                    />
                    <RowValue
                      form={form}
                      rowPath={rowPath}
                      field="value"
                      placeholder="Estimated value (GBP)"
                      value={current?.value ?? ""}
                      unknown={current?.valueUnknown ?? false}
                    />
                  </RowGrid>

                  <RowTreatment
                    form={form}
                    rowPath={rowPath}
                    treatment={current?.treatment ?? ""}
                    label="How should this be treated?"
                    tips={TREATED_TIPS}
                  />
                </RowItem>
              );
            })}
          </Category>

          </fieldset>

          {/* ------------------------------ Footer ----------------------------- */}
          {/* Only when the form saves itself; an embedded form uses its parent's save. */}
          {onSubmit && (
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

              {!summary && status && (
                <p
                  role={status.tone === "error" ? "alert" : "status"}
                  className={`text-[12.5px] font-semibold sm:mr-1 ${status.tone === "error" ? "text-rose-600" : "text-emerald-700"}`}
                >
                  {status.text}
                </p>
              )}

              <div className="flex items-center gap-3">
                {stepInfo && (
                  <Link
                    href={stepInfo.prevPath || PREVIOUS_STEP}
                    className="inline-flex h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 text-[13.5px] font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:border-slate-300"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </Link>
                )}

                <button
                  type="submit"
                  disabled={isSaving || iAmWaitingForReview}
                  title={
                    iAmWaitingForReview
                      ? "Your partner is reviewing or editing. Editing is locked."
                      : undefined
                  }
                  className="inline-flex h-[42px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-[#5B4DF5] hover:from-indigo-700 hover:to-[#4E3EEA] px-7 text-[13.5px] font-semibold text-white shadow-md shadow-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/30 transition-all focus:outline-none focus:ring-2 focus:ring-[#5B4DF5]/30 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                >
                  {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isSaving ? "Saving..." : (submitLabel ?? "Save & continue →")}
                </button>
              </div>
            </div>
          </footer>
          )}
        </form>

        {livePayload && (
          <pre className="mt-8 overflow-auto rounded-xl bg-slate-900 p-4 text-xs text-emerald-300">
            {JSON.stringify(livePayload, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}
