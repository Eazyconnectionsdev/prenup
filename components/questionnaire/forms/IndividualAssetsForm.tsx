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
  FileText,
  Gem,
  Home,
  Landmark,
  Loader2,
  Trash2,
  TriangleAlert,
  Umbrella,
} from "lucide-react";
import {
  BoxedField,
  DownwardSelect,
  FieldQuestionLabel,
  SectionSubHeading,
  Tooltip,
  UnsureValueCheckbox,
  WrappedInput,
  boxedInputClasses,
  boxedTextareaClasses,
} from "@/components/questionnaire/QuestionnaireUI";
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
  { value: "Cash ISA", label: "Cash ISA" },
  { value: "Stocks & Shares ISA", label: "Stocks & Shares ISA" },
  { value: "Lifetime ISA", label: "Lifetime ISA" },
  { value: "Innovative Finance ISA", label: "Innovative Finance ISA" },
  { value: "Premium Bonds", label: "Premium Bonds" },
  { value: "Investment", label: "Investment Portfolio" },
  { value: "Other", label: "Other" },
];

const ENTITY_TYPES: Option[] = [
  { value: "Ltd", label: "Limited Company (Ltd)" },
  { value: "LLP", label: "Limited Liability Partnership (LLP)" },
  { value: "Partnership", label: "Partnership" },
  { value: "Sole", label: "Sole Trader" },
  { value: "Other", label: "Other (please specify)" },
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
  { value: "Other", label: "Other High-Value Property" },
];

/** How an asset can be treated. */
const ALL_TREATMENTS: Option[] = [
  { value: "KeepSeparate", label: "Keep it Separate" },
  { value: "ShareEqually", label: "Share Equally (50/50)" },
  { value: "Contribution", label: "Split by Contribution" },
  { value: "Percentage", label: "Share by Percentage" },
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
    "Tell us how you would like this to be shared or divided under this agreement. Your independent solicitor will review whether your preference is appropriate and legally workable.",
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
    "Tell us how you would like this to be shared or divided under this agreement. Your independent solicitor will review whether your preference is appropriate and legally workable.",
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
    "Enter your approximate ownership percentage if you do not own the entire asset.",
  ownershipMode:
    'If another person shares legal or beneficial ownership, select "Jointly Owned" and provide further details.',
  thirdParty:
    "This includes any other person's financial or beneficial interest in the asset, such as loans, trust arrangements or other financial claims",
  pensionValue:
    "Enter the latest available pension value from your statement or provider. For defined-benefit pensions, use the Cash Equivalent Transfer Value (CETV), where available.",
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

/** An optional percentage between 0 and 100. */
const optionalPercent = (label: string) =>
  optionalAmount(label).refine(
    (v) => v === "" || amount(v) <= 100,
    `${label} cannot be more than 100%`,
  );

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

const yesNo = z
  .enum(["Yes", "No", ""])
  .refine((value): boolean => value !== "", { message: "Choose Yes or No" });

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

/** Choosing "Other" in a dropdown means its follow-up text box is required. */
const checkOtherChoice =
  (choiceField: string, textField: string, message: string) =>
    (row: Record<string, unknown>, ctx: z.RefinementCtx) => {
      if (row[choiceField] === "Other" && !String(row[textField] ?? "").trim()) {
        ctx.addIssue({ code: "custom", path: [textField], message });
      }
    };

const savingsRow = rowShape({
  institution: requiredText("The bank or institution", 120),
  accountType: requiredChoice("the account type"),
  otherAccountType: optionalText(200),
  balance: requiredAmount("Balance"),
  ownershipShare: optionalPercent("Ownership share"),
  ...treatmentShape,
})
  .superRefine(checkTreatment)
  .superRefine(checkOtherChoice("accountType", "otherAccountType", "Specify the account type"));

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
  entityType: requiredChoice("the business structure"),
  otherEntityType: optionalText(200),
  turnover: optionalAmount("Turnover"),
  netProfit: optionalAmount("Net profit"),
  ownershipPercent: requiredAmount("Your ownership percentage"),
  valueOfStake: optionalText(20),
  valueUnknown: z.boolean(),
  justification: optionalText(1000),
  ...treatmentShape,
})
  .superRefine(checkTreatment)
  .superRefine(checkOtherChoice("entityType", "otherEntityType", "Specify the business structure"))
  .superRefine(checkValueOrUnsure("Enter the value of your stake", "valueOfStake"));

const ipRow = rowShape({
  name: requiredText("The asset name", 160),
  ipType: requiredChoice("the type of intellectual property"),
  otherIpType: optionalText(200),
  value: optionalText(20),
  valueUnknown: z.boolean(),
  ownershipShare: optionalPercent("Ownership share"),
  registrationNumber: optionalText(80),
  description: optionalText(1000),
  ...treatmentShape,
})
  .superRefine(checkTreatment)
  .superRefine(checkOtherChoice("ipType", "otherIpType", "Specify the intellectual property type"))
  .superRefine(checkValueOrUnsure("Enter the value", "value"));

const chattelRow = rowShape({
  description: requiredText("A description", 300),
  category: requiredChoice("the category"),
  otherCategory: optionalText(200),
  value: optionalText(20),
  valueUnknown: z.boolean(),
  ownershipShare: optionalPercent("Ownership share"),
  ...treatmentShape,
})
  .superRefine(checkTreatment)
  .superRefine(checkOtherChoice("category", "otherCategory", "Specify the asset category"))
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
  otherAccountType: "",
  balance: "",
  ownershipShare: "",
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
  otherEntityType: "",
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
  otherIpType: "",
  value: "",
  valueUnknown: false,
  ownershipShare: "",
  registrationNumber: "",
  description: "",
  ...blankTreatment,
});

const blankChattel = () => ({
  id: makeId("chat"),
  description: "",
  category: "",
  otherCategory: "",
  value: "",
  valueUnknown: false,
  ownershipShare: "",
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
  hasRealEstate: "",
  realEstate: [],
  hasSavings: "",
  savings: [],
  hasPensions: "",
  pensions: [],
  hasBusinesses: "",
  businesses: [],
  hasIP: "",
  ipAssets: [],
  hasChattels: "",
  chattels: [],
  hasOtherAssets: "",
  otherAssets: [],
};

/* -------------------------------------------------------------------------- */
/*  Data extraction: API section  <->  form values                             */
/* -------------------------------------------------------------------------- */

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
const flag = (value: unknown) => value === true;
const choice = (value: unknown): "Yes" | "No" | "" =>
  value === "Yes" || value === "No" ? value : "";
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
      otherAccountType: text(row.otherAccountType),
      balance: text(row.balance),
      ownershipShare: text(row.ownershipShare),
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
      otherEntityType: text(row.otherEntityType),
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
      otherIpType: text(row.otherIpType),
      value: text(row.value),
      valueUnknown: flag(row.valueUnknown),
      ownershipShare: text(row.ownershipShare),
      registrationNumber: text(row.registrationNumber),
      description: text(row.description),
      ...treatmentFrom(row),
    })),

    hasChattels: choice(saved.hasChattels),
    chattels: rows(saved.chattels).map((row) => ({
      id: text(row.id) || makeId("chat"),
      description: text(row.description),
      category: text(row.category),
      otherCategory: text(row.otherCategory),
      value: text(row.value),
      valueUnknown: flag(row.valueUnknown),
      ownershipShare: text(row.ownershipShare),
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
    savings: values.savings.map((row) => ({
      ...row,
      otherAccountType: row.accountType === "Other" ? row.otherAccountType : "",
    })),
    hasPensions: values.hasPensions,
    pensions: values.pensions,
    hasBusinesses: values.hasBusinesses,
    businesses: values.businesses.map((row) => ({
      ...row,
      otherEntityType: row.entityType === "Other" ? row.otherEntityType : "",
    })),
    hasIP: values.hasIP,
    ipAssets: values.ipAssets.map((row) => ({
      ...row,
      otherIpType: row.ipType === "Other" ? row.otherIpType : "",
    })),
    hasChattels: values.hasChattels,
    chattels: values.chattels.map((row) => ({
      ...row,
      otherCategory: row.category === "Other" ? row.otherCategory : "",
    })),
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
      className={`group relative flex items-center gap-3.5 rounded-xl border p-4 text-left transition-all duration-200 cursor-pointer ${checked
        ? "border-[#6366F1] bg-[#6366F1]/5 ring-2 ring-[#6366F1]/20 shadow-xs"
        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
        }`}
    >
      <input type="radio" id={id} value={label} className="sr-only" {...registration} />
      <span
        className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200 ${checked
          ? "border-[#6366F1] bg-[#6366F1]"
          : "border-slate-300 bg-white group-hover:border-slate-400"
          }`}
      >
        {checked && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
      </span>
      <span
        className={`text-[13.5px] transition-colors ${checked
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
    <div className="mb-4 grid grid-cols-2 gap-3 sm:gap-4">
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
      className={`mt-5 mb-5 rounded-2xl border p-4 sm:p-6 ${error ? "border-rose-300 bg-rose-50/40" : "border-slate-200/80 bg-slate-50/70"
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

/** One row of a list, with an optional numbered heading and the button that removes it. */
function RowItem({
  index,
  title,
  hasError,
  onDelete,
  children,
}: {
  index?: number;
  title?: string;
  hasError: boolean;
  onDelete: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`relative rounded-xl border bg-white p-4 sm:p-5 shadow-xs transition-all ${hasError ? "border-rose-300 ring-1 ring-rose-200" : "border-slate-200/90"
        }`}
    >
      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
        {title ? (
          <div className="flex items-center gap-2.5">
            {index !== undefined && (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-[12px] font-bold text-[#6366F1]">
                {index + 1}
              </span>
            )}
            <span className="text-[13.5px] font-bold text-slate-900">{title}</span>
          </div>
        ) : (
          <span />
        )}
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
    <div className={`mb-3.5 grid grid-cols-1 gap-3 items-start ${columns}`}>{children}</div>
  );
}

/** One text or number box inside a row. */
function RowText({
  form,
  path,
  label,
  required,
  placeholder,
  info,
  ...input
}: {
  form: Form;
  path: Path;
  label?: string;
  required?: boolean;
  placeholder: string;
  info?: string;
  // `form` is also a native input attribute, so it is kept out of the way.
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "form">) {
  const error = errorAt(form.formState.errors, path);
  const inputId = path.replace(/\./g, "_");
  return (
    <div className="w-full">
      {label ? (
        <BoxedField label={label} htmlFor={inputId} required={required} info={info} hasError={!!error}>
          <WrappedInput
            id={inputId}
            type="text"
            placeholder={placeholder}
            title={info}
            {...input}
            {...form.register(path)}
          />
        </BoxedField>
      ) : (
        <input
          id={inputId}
          type="text"
          placeholder={placeholder}
          title={info}
          className={inputClass(!!error)}
          {...input}
          {...form.register(path)}
        />
      )}
      <FieldError path={path} error={error} />
    </div>
  );
}

/** One multi-line text box inside a row (wraps long placeholders and values). */
function RowTextarea({
  form,
  path,
  label,
  required,
  placeholder,
  rows = 2,
}: {
  form: Form;
  path: Path;
  label?: string;
  required?: boolean;
  placeholder: string;
  rows?: number;
}) {
  const error = errorAt(form.formState.errors, path);
  const inputId = path.replace(/\./g, "_");
  return (
    <div className="w-full">
      {label ? (
        <BoxedField label={label} htmlFor={inputId} required={required} hasError={!!error}>
          <textarea
            id={inputId}
            rows={rows}
            placeholder={placeholder}
            className={boxedTextareaClasses}
            {...form.register(path)}
          />
        </BoxedField>
      ) : (
        <textarea
          id={inputId}
          rows={rows}
          placeholder={placeholder}
          className={`w-full rounded-xl border px-4 py-3 text-[13.5px] font-medium leading-snug text-slate-900 transition-all duration-200 placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:ring-4 outline-none disabled:cursor-not-allowed disabled:opacity-70 min-h-[96px] resize-y ${error
            ? "border-rose-300 bg-rose-50/40 focus:border-rose-400 focus:ring-rose-500/10"
            : "border-slate-200 bg-[#FBFBFE] focus:border-[#6366F1] focus:ring-[#6366F1]/10"
            }`}
          {...form.register(path)}
        />
      )}
      <FieldError path={path} error={error} />
    </div>
  );
}

/** One dropdown inside a row. */
function RowSelect({
  form,
  path,
  label,
  required,
  placeholder,
  options,
  info,
  value = "",
}: {
  form: Form;
  path: Path;
  label?: string;
  required?: boolean;
  placeholder: string;
  options: Option[];
  info?: string;
  value?: string;
}) {
  const error = errorAt(form.formState.errors, path);
  const selectId = path.replace(/\./g, "_");
  return (
    <div className="w-full">
      <DownwardSelect
        id={selectId}
        name={path}
        label={label}
        required={required}
        info={info}
        value={value}
        onChange={(next) =>
          form.setValue(path, next as never, {
            shouldDirty: true,
            shouldTouch: true,
            shouldValidate: form.formState.submitCount > 0,
          })
        }
        options={options}
        placeholder={placeholder}
        hasError={!!error}
        title={info}
      />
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
  label = "Estimated value (GBP)",
  required = true,
  info,
  placeholder,
  value,
  unknown,
}: {
  form: Form;
  rowPath: string;
  field: "value" | "valueOfStake";
  label?: string;
  required?: boolean;
  info?: string;
  placeholder: string;
  value: string;
  unknown: boolean;
  wrapPlaceholder?: boolean;
}) {
  const path = `${rowPath}.${field}` as Path;
  const unknownPath = `${rowPath}.valueUnknown` as Path;
  const error = errorAt(form.formState.errors, path);
  const inputId = `val_${rowPath.replace(/\./g, "_")}`;

  return (
    <div>
      <BoxedField
        label={label}
        htmlFor={inputId}
        required={required && !unknown}
        hasError={!!error}
        disabled={unknown}
        info={info}
      >
        <WrappedInput
          type="number"
          id={inputId}
          required={!unknown}
          disabled={unknown}
          placeholder={unknown ? "Value unknown" : placeholder}
          {...form.register(path)}
          value={unknown ? "" : value}
        />
      </BoxedField>
      <FieldError path={path} error={error} />
      <UnsureValueCheckbox
        label="I am unsure of the current value."
        tooltip={TIPS.unsureValue}
        checkboxProps={form.register(unknownPath)}
      />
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
  const selectId = `treatment_${rowPath.replace(/\./g, "_")}`;

  return (
    <div className="mt-1">
      <SectionSubHeading>AGREEMENT PREFERENCE</SectionSubHeading>
      <FieldQuestionLabel htmlFor={selectId} required info={tips.select}>
        {label}
      </FieldQuestionLabel>
      <DownwardSelect
        id={selectId}
        name={path("treatment")}
        value={treatment}
        onChange={(next) =>
          form.setValue(path("treatment"), next as never, {
            shouldDirty: true,
            shouldTouch: true,
            shouldValidate: form.formState.submitCount > 0,
          })
        }
        options={options}
        placeholder="Select an option..."
        hasError={!!error("treatment")}
        title={tips.select}
        className="bg-white min-h-[42px] h-[42px] py-2 text-[13px]"
      />
      <FieldError path={path("treatment")} error={error("treatment")} />

      {treatment === "Contribution" && (
        <div className="mt-3 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-3.5 shadow-xs">
          <BoxedField
            label="Define contribution (e.g., salary, initial deposit)"
            required
            info={tips.contribution}
            hasError={!!error("contributionText")}
            className="bg-white"
          >
            <input
              type="text"
              placeholder="Explain your contribution logic"
              className={boxedInputClasses}
              {...form.register(path("contributionText"))}
            />
          </BoxedField>
          <FieldError path={path("contributionText")} error={error("contributionText")} />
        </div>
      )}

      {treatment === "Percentage" && (
        <div className="mt-3 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-3.5 shadow-xs">
          <BoxedField
            label="Specify percentage (e.g., 60/40)"
            required
            info={tips.percentage}
            hasError={!!error("percentageValue")}
            className="bg-white"
          >
            <input
              type="number"
              min={0}
              max={100}
              placeholder="Percentage (%)"
              className={boxedInputClasses}
              {...form.register(path("percentageValue"))}
            />
          </BoxedField>
          <FieldError path={path("percentageValue")} error={error("percentageValue")} />
        </div>
      )}

      {treatment === "Custom" && (
        <div className="mt-3 rounded-xl border-l-4 border-[#6366F1] bg-[#F8FAFC] p-3.5 shadow-xs">
          <BoxedField
            label="Custom arrangement details"
            required
            info={tips.custom}
            hasError={!!error("customText")}
            className="bg-white"
          >
            <textarea
              placeholder="Create your own arrangement..."
              className={boxedTextareaClasses}
              {...form.register(path("customText"))}
            />
          </BoxedField>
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
  flagError,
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
  flagError?: string;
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
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${SECTION_BADGES[index % SECTION_BADGES.length]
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
        <FieldError path={registration.name} error={flagError} className="mt-2" />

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

            <p className="mt-2 sm:pl-[58px] max-w-2xl text-[13.5px] leading-relaxed text-[#64748B]">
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
              flagError={errors.hasRealEstate?.message}
              registration={toggleList("realEstate", blankRealEstate)}
              matrixTitle="Properties"
              addLabel="Add Another property"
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
                    index={index}
                    title={current?.addressLine1?.trim() || "Property"}
                    hasError={rowHasError(errors, "realEstate", index)}
                    onDelete={() => realEstate.remove(index)}
                  >
                    <SectionSubHeading first>PROPERTY ADDRESS</SectionSubHeading>
                    <RowGrid columns="sm:grid-cols-2">
                      <RowText
                        form={form}
                        path={`${rowPath}.addressLine1` as Path}
                        label="Address line 1"
                        required
                        placeholder="Street address line 1"
                      />
                      <RowText
                        form={form}
                        path={`${rowPath}.addressLine2` as Path}
                        label="Address line 2 (optional)"
                        placeholder="Apartment, suite, unit, etc."
                      />
                    </RowGrid>

                    <RowGrid columns="sm:grid-cols-2">
                      <RowText
                        form={form}
                        path={`${rowPath}.city` as Path}
                        label="Town / City"
                        required
                        placeholder="Enter town or city"
                      />
                      <RowText
                        form={form}
                        path={`${rowPath}.region` as Path}
                        label="State / Region (optional)"
                        placeholder="Enter state or region"
                      />
                    </RowGrid>

                    <RowGrid columns="sm:grid-cols-2">
                      <RowText
                        form={form}
                        path={`${rowPath}.postcode` as Path}
                        label="Postcode / ZIP code"
                        required
                        placeholder="Enter postcode or ZIP code"
                      />
                      <RowText
                        form={form}
                        path={`${rowPath}.country` as Path}
                        label="Country"
                        required
                        placeholder="Enter country"
                      />
                    </RowGrid>

                    <RowGrid columns="sm:grid-cols-2">
                      <div className="w-full space-y-3.5">
                        <RowSelect
                          form={form}
                          path={`${rowPath}.propertyType` as Path}
                          label="Property type"
                          required
                          placeholder="Select property type"
                          options={PROPERTY_TYPES}
                          value={current?.propertyType ?? ""}
                        />
                        {current?.propertyType === "Other" && (
                          <RowText
                            form={form}
                            path={`${rowPath}.propertyTypeOther` as Path}
                            label="Please specify the property type"
                            required
                            placeholder="Enter property type"
                          />
                        )}
                      </div>
                      <RowValue
                        form={form}
                        rowPath={rowPath}
                        field="value"
                        label="Estimated value (GBP)"
                        placeholder="£ Enter amount"
                        value={current?.value ?? ""}
                        unknown={current?.valueUnknown ?? false}
                      />
                    </RowGrid>

                    <SectionSubHeading>PROPERTY DETAILS</SectionSubHeading>
                    <RowGrid columns="sm:grid-cols-2 lg:grid-cols-3">
                      <RowText
                        form={form}
                        path={`${rowPath}.mortgageBalance` as Path}
                        label="Mortgage balance (£)"
                        placeholder="£ Enter amount"
                        type="number"
                      />
                      <RowText
                        form={form}
                        path={`${rowPath}.earlyPenalty` as Path}
                        label="Early penalty charges (£)"
                        placeholder="£ Enter amount"
                        type="number"
                      />
                      <RowText
                        form={form}
                        path={`${rowPath}.ownershipShare` as Path}
                        label="Ownership share %"
                        placeholder="e.g. 50"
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
                          label="Who owns this property?"
                          required
                          placeholder="Select ownership"
                          options={OWNERSHIP_MODES}
                          info={TIPS.ownershipMode}
                          value={current?.ownershipMode ?? ""}
                        />
                        {current?.ownershipMode === "Other" && (
                          <RowText
                            form={form}
                            path={`${rowPath}.ownershipModeOther` as Path}
                            label="Please specify ownership"
                            required
                            placeholder="e.g. held in trust, company-owned"
                          />
                        )}
                      </div>
                      <RowSelect
                        form={form}
                        path={`${rowPath}.thirdPartyInterest` as Path}
                        label="Third-party interest?"
                        placeholder="Select option"
                        options={YES_NO_OPTIONS}
                        info={TIPS.thirdParty}
                        value={current?.thirdPartyInterest ?? ""}
                      />
                    </RowGrid>

                    {current?.ownershipMode === "Jointly" && (
                      <div className="mb-3.5">
                        <BoxedField label="Co-owner details" htmlFor={`${rowPath}.coOwnerDetails`}>
                          <textarea
                            id={`${rowPath}.coOwnerDetails`}
                            placeholder="Specify co-owner names, shares, and relationship."
                            className={boxedTextareaClasses}
                            {...register(`${rowPath}.coOwnerDetails` as Path)}
                          />
                        </BoxedField>
                      </div>
                    )}

                    {current?.thirdPartyInterest === "Yes" && (
                      <div className="mb-3.5">
                        <BoxedField
                          label="Third-party interest details"
                          htmlFor={`${rowPath}.thirdPartyDetail`}
                        >
                          <textarea
                            id={`${rowPath}.thirdPartyDetail`}
                            placeholder="Specify who holds the interest (e.g. parent loan) and if a written agreement exists."
                            className={boxedTextareaClasses}
                            {...register(`${rowPath}.thirdPartyDetail` as Path)}
                          />
                        </BoxedField>
                      </div>
                    )}

                    <RowTreatment
                      form={form}
                      rowPath={rowPath}
                      treatment={current?.treatment ?? ""}
                      label="How should this property be treated?"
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
              flagError={errors.hasSavings?.message}
              registration={toggleList("savings", blankSavings)}
              matrixTitle="Savings & investment accounts"
              addLabel=" Add Another Savings / Investment Account"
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
                    index={index}
                    title={current?.institution?.trim() || "Savings & Investment Account"}
                    hasError={rowHasError(errors, "savings", index)}
                    onDelete={() => savings.remove(index)}
                  >
                    <SectionSubHeading first>ACCOUNT DETAILS</SectionSubHeading>
                    <RowGrid columns="sm:grid-cols-2 lg:grid-cols-3">
                      <RowText
                        form={form}
                        path={`${rowPath}.institution` as Path}
                        label="Institution / bank name"
                        required
                        placeholder="e.g. HSBC, Barclays, Vanguard"
                      />
                      <div className="flex flex-col gap-3.5">
                        <RowSelect
                          form={form}
                          path={`${rowPath}.accountType` as Path}
                          label="Account type"
                          required
                          placeholder="Select account type"
                          options={ACCOUNT_TYPES}
                          value={current?.accountType ?? ""}
                        />
                        {current?.accountType === "Other" && (
                          <RowTextarea
                            form={form}
                            path={`${rowPath}.otherAccountType` as Path}
                            label="Specify account type"
                            required
                            placeholder="e.g. Fixed-term deposit, offshore account, investment product or other financial asset."
                          />
                        )}
                      </div>
                      <RowText
                        form={form}
                        path={`${rowPath}.balance` as Path}
                        label="Balance (GBP)"
                        required
                        placeholder="£ Enter amount"
                        type="number"
                      />
                    </RowGrid>

                    <RowGrid columns="sm:grid-cols-2 lg:grid-cols-3">
                      <RowText
                        form={form}
                        path={`${rowPath}.ownershipShare` as Path}
                        label="Ownership Share (%)"
                        placeholder="e.g. 100"
                        type="number"
                        min={0}
                        max={100}
                        info={TIPS.ownershipShare}
                      />
                    </RowGrid>

                    <RowTreatment
                      form={form}
                      rowPath={rowPath}
                      treatment={current?.treatment ?? ""}
                      label="How should this account or investment be treated?"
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
              flagError={errors.hasPensions?.message}
              registration={toggleList("pensions", blankPension)}
              matrixTitle="Pensions"
              addLabel="Add Another Pension Pot"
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
                    index={index}
                    title={current?.provider?.trim() || "Pension Pot"}
                    hasError={rowHasError(errors, "pensions", index)}
                    onDelete={() => pensions.remove(index)}
                  >
                    <SectionSubHeading first>PENSION DETAILS</SectionSubHeading>
                    <RowGrid columns="sm:grid-cols-2">
                      <RowText
                        form={form}
                        path={`${rowPath}.provider` as Path}
                        label="Pension provider name"
                        required
                        placeholder="e.g. Aviva, Nest, Scottish Widows"
                      />
                      <RowValue
                        form={form}
                        rowPath={rowPath}
                        field="value"
                        label="Current Pension Value (GBP)"
                        info={TIPS.pensionValue}
                        placeholder="£ Enter amount"
                        value={current?.value ?? ""}
                        unknown={current?.valueUnknown ?? false}
                      />
                    </RowGrid>

                    <RowTreatment
                      form={form}
                      rowPath={rowPath}
                      treatment={current?.treatment ?? ""}
                      label="How should this pension be treated?"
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
              flagError={errors.hasBusinesses?.message}
              registration={toggleList("businesses", blankBusiness)}
              matrixTitle="Businesses"
              addLabel="Add Another Business"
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
                    index={index}
                    title={current?.name?.trim() || "Business"}
                    hasError={rowHasError(errors, "businesses", index)}
                    onDelete={() => businesses.remove(index)}
                  >
                    <SectionSubHeading first>BUSINESS DETAILS</SectionSubHeading>
                    <RowGrid columns="sm:grid-cols-[2fr_1fr]">
                      <RowText
                        form={form}
                        path={`${rowPath}.name` as Path}
                        label="Registered business name"
                        required
                        placeholder="Enter business name"
                      />
                      <div className="flex flex-col gap-3.5">
                        <RowSelect
                          form={form}
                          path={`${rowPath}.entityType` as Path}
                          label="Business Structure"
                          required
                          placeholder="Select business structure"
                          options={ENTITY_TYPES}
                          value={current?.entityType ?? ""}
                        />
                        {current?.entityType === "Other" && (
                          <RowText
                            form={form}
                            path={`${rowPath}.otherEntityType` as Path}
                            label="Specify business structure"
                            required
                            placeholder="Enter business structure"
                          />
                        )}
                      </div>
                    </RowGrid>

                    <SectionSubHeading>FINANCIALS &amp; VALUATION</SectionSubHeading>
                    <RowGrid columns="sm:grid-cols-2 lg:grid-cols-3">
                      <RowText
                        form={form}
                        path={`${rowPath}.turnover` as Path}
                        label="Annual Turnover (GBP) (Optional)"
                        placeholder="£ Enter amount"
                        type="number"
                      />
                      <RowText
                        form={form}
                        path={`${rowPath}.netProfit` as Path}
                        label="Annual Net Profit (GBP) (Optional)"
                        placeholder="£ Enter amount"
                        type="number"
                      />
                      <RowText
                        form={form}
                        path={`${rowPath}.ownershipPercent` as Path}
                        label="Ownership %"
                        required
                        placeholder="e.g. 50"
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
                        label="Estimated Value of Your Business Interest (£)"
                        placeholder="£ Enter amount"
                        value={current?.valueOfStake ?? ""}
                        unknown={unknown}
                      />
                      <div className="w-full">
                        <BoxedField
                          label="Valuation Basis"
                          htmlFor={`${rowPath}.justification`}
                          info={TIPS.justification}
                          disabled={unknown}
                        >
                          <input
                            id={`${rowPath}.justification`}
                            type="text"
                            placeholder={
                              unknown
                                ? "Not required (value unknown)"
                                : "e.g. Accountant valuation, market estimate"
                            }
                            title={TIPS.justification}
                            disabled={unknown}
                            className={boxedInputClasses}
                            {...register(`${rowPath}.justification` as Path)}
                            value={unknown ? "" : (current?.justification ?? "")}
                          />
                        </BoxedField>
                      </div>
                    </RowGrid>

                    <RowTreatment
                      form={form}
                      rowPath={rowPath}
                      treatment={current?.treatment ?? ""}
                      label="How should this business interest be treated?"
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
              flagError={errors.hasIP?.message}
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
              addLabel="Add Another Intellectual Property"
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
                    index={index}
                    title={current?.name?.trim() || "Intellectual Property"}
                    hasError={rowHasError(errors, "ipAssets", index)}
                    onDelete={() => ipAssets.remove(index)}
                  >
                    <SectionSubHeading first>INTELLECTUAL PROPERTY DETAILS</SectionSubHeading>
                    <RowGrid columns="sm:grid-cols-[1.5fr_1fr]">
                      <RowText
                        form={form}
                        path={`${rowPath}.name` as Path}
                        label="Intellectual property name"
                        required
                        placeholder="Enter intellectual property name"
                      />
                      <div className="flex flex-col gap-3.5">
                        <RowSelect
                          form={form}
                          path={`${rowPath}.ipType` as Path}
                          label="IP type"
                          required
                          placeholder="Select IP type"
                          options={IP_TYPES}
                          value={current?.ipType ?? ""}
                        />
                        {current?.ipType === "Other" && (
                          <RowText
                            form={form}
                            path={`${rowPath}.otherIpType` as Path}
                            label="Specify IP type"
                            required
                            placeholder="Please specify the type of intellectual property"
                          />
                        )}
                      </div>
                    </RowGrid>

                    <SectionSubHeading>VALUATION &amp; DESCRIPTION</SectionSubHeading>
                    <RowGrid columns="sm:grid-cols-2 lg:grid-cols-3">
                      <RowValue
                        form={form}
                        rowPath={rowPath}
                        field="value"
                        label="Estimated value (£)"
                        placeholder="£ Enter amount"
                        value={current?.value ?? ""}
                        unknown={current?.valueUnknown ?? false}
                      />
                      <RowText
                        form={form}
                        path={`${rowPath}.ownershipShare` as Path}
                        label="Ownership Share (%)"
                        placeholder="e.g. 100"
                        type="number"
                        min={0}
                        max={100}
                        info={TIPS.ownershipShare}
                      />
                      <RowText
                        form={form}
                        path={`${rowPath}.registrationNumber` as Path}
                        label="Registration / reference number (optional)"
                        placeholder="Enter registration / reference number"
                      />
                    </RowGrid>

                    <div className="mb-3.5">
                      <BoxedField
                        label="Brief description (optional)"
                        htmlFor={`${rowPath}.description`}
                      >
                        <textarea
                          id={`${rowPath}.description`}
                          placeholder="Provide a brief description"
                          className={boxedTextareaClasses}
                          {...register(`${rowPath}.description` as Path)}
                        />
                      </BoxedField>
                    </div>

                    <RowTreatment
                      form={form}
                      rowPath={rowPath}
                      treatment={current?.treatment ?? ""}
                      label="How should this intellectual property be treated?"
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
              title="High-Value Items"
              info="Include items valued individually at more than £5,000, such as vehicles, jewellery, artwork, watches, or digital assets."
              question={ask("Do you own any personal belongings valued individually over \u00a35,000 (such as vehicles, jewellery, artwork, or cryptocurrency)?", "Do they own any personal belongings valued individually over \u00a35,000 (such as vehicles, jewellery, artwork, or cryptocurrency)?")}
              flagName="has_chattels"
              flagValue={values.hasChattels}
              flagError={errors.hasChattels?.message}
              registration={toggleList("chattels", blankChattel)}
              matrixTitle="High-value items"
              addLabel="Add Another High-value Item"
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
                    index={index}
                    title={current?.description?.trim() || "High-Value Item"}
                    hasError={rowHasError(errors, "chattels", index)}
                    onDelete={() => chattels.remove(index)}
                  >
                    <SectionSubHeading first>ITEM DETAILS</SectionSubHeading>
                    <RowGrid columns="sm:grid-cols-2 lg:grid-cols-[2fr_1.5fr_1fr]">
                      <RowText
                        form={form}
                        path={`${rowPath}.description` as Path}
                        label="Item description / name"
                        required
                        placeholder="Enter item description or name"
                      />
                      <div className="flex flex-col gap-3">
                        <RowSelect
                          form={form}
                          path={`${rowPath}.category` as Path}
                          label="Category"
                          required
                          placeholder="Select category"
                          options={CHATTEL_CATEGORIES}
                          value={current?.category ?? ""}
                        />
                        {current?.category === "Other" && (
                          <RowText
                            form={form}
                            path={`${rowPath}.otherCategory` as Path}
                            label="Specify category"
                            required
                            placeholder="Please specify the high-value property type."
                          />
                        )}
                      </div>
                      <RowValue
                        form={form}
                        rowPath={rowPath}
                        field="value"
                        label="Value (GBP)"
                        placeholder="£ Enter amount"
                        value={current?.value ?? ""}
                        unknown={current?.valueUnknown ?? false}
                      />
                    </RowGrid>

                    <RowGrid columns="sm:grid-cols-2 lg:grid-cols-3">
                      <RowText
                        form={form}
                        path={`${rowPath}.ownershipShare` as Path}
                        label="Ownership Share (%)"
                        placeholder="e.g. 100"
                        type="number"
                        min={0}
                        max={100}
                        info={TIPS.ownershipShare}
                      />
                    </RowGrid>

                    <RowTreatment
                      form={form}
                      rowPath={rowPath}
                      treatment={current?.treatment ?? ""}
                      label="How should this item be treated?"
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
              flagError={errors.hasOtherAssets?.message}
              registration={toggleList("otherAssets", blankOtherAsset)}
              matrixTitle="Other assets"
              addLabel="Add Another Asset"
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
                    index={index}
                    title={current?.description?.trim() || "Other Asset"}
                    hasError={rowHasError(errors, "otherAssets", index)}
                    onDelete={() => otherAssets.remove(index)}
                  >
                    <SectionSubHeading first>ASSET DETAILS</SectionSubHeading>
                    <RowGrid columns="sm:grid-cols-[2fr_1fr]">
                      <RowText
                        form={form}
                        path={`${rowPath}.description` as Path}
                        label="Asset name / description"
                        required
                        placeholder="e.g. Trust interest, offshore account"
                      />
                      <RowValue
                        form={form}
                        rowPath={rowPath}
                        field="value"
                        label="Estimated value (GBP)"
                        placeholder="£ Enter amount"
                        value={current?.value ?? ""}
                        unknown={current?.valueUnknown ?? false}
                      />
                    </RowGrid>

                    <RowTreatment
                      form={form}
                      rowPath={rowPath}
                      treatment={current?.treatment ?? ""}
                      label="How should this asset be treated?"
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
                  className="inline-flex h-[42px] w-fit items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-[#5B4DF5] hover:from-indigo-700 hover:to-[#4E3EEA] px-6 text-[13.5px] font-semibold text-white shadow-md shadow-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/30 transition-all focus:outline-none focus:ring-2 focus:ring-[#5B4DF5]/30 cursor-pointer"
                >
                  Save &amp; Exit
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

                <div className="flex flex-wrap items-center gap-3">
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
                    {isSaving ? "Saving..." : (submitLabel ?? "Save & Continue →")}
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
