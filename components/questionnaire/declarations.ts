import type {
  DeclarationsFormData,
  RenderedDeclarationKey,
} from "@/types/questionnaire/declarations";

// Legal declaration fields, shared by the editable form and the partner's read-only view
export const initialDeclarations: DeclarationsFormData = {
  agreementObjectives: "",
  livingSituationFuture: "",
  // Asked by the staff views (via `sections/LegalDeclarationFields`) only; the
  // couple's own page does not collect these yet, so they stay blank there.
  hasPreviousAgreement: "",
  previousAgreementType: "",
  previousAgreementStatus: "",
  previousAgreementSummary: "",
  hasInternationalConnections: "",
  internationalSummary: "",
  confirmPersonalEffects: false,
  confirmHouseholdDivision: false,
  acknowledgeCourtChildren: false,
  confirmCostSharing: false,
  confirmUndueInfluence: false,
  confirmIla: false,
  confirmPlatformDisclaimer: false,
  confirmAccuracy: false,
};

export const DECLARATIONS: {
  id: string;
  name: RenderedDeclarationKey;
  title: string;
  description: string;
  tooltip?: string;
  /**
   * What ticking the box confirms, shown under the description. Optional
   * because these entries carry the wording in `tooltip` instead; the shared
   * `CheckCard` renders whichever is given.
   */
  acknowledgement?: string;
}[] = [
  {
    id: "confirm_personal_effects",
    name: "confirmPersonalEffects",
    title: "Personal Possessions",
    description:
      "Do you agree that each person's clothing, jewellery, personal belongings, and other personal possessions should remain their own separate property unless you both agree otherwise?",
    tooltip:
      "Personal possessions typically include clothing, jewellery, watches, mobile phones, and other items acquired for personal use.",
  },
  {
    id: "confirm_household_division",
    name: "confirmHouseholdDivision",
    title: "Division of Household Items",
    description:
      "Do you agree that household items and shared possessions (excluding separately owned property) should be dealt with fairly and reasonably, or otherwise in accordance with the terms of this agreement?",
    tooltip:
      "Household items generally include shared furniture, appliances, electronics, and other jointly used possessions.",
  },
  {
    id: "acknowledge_court_children",
    name: "acknowledgeCourtChildren",
    title: "Children's Welfare",
    description:
      "We understand that no agreement can restrict the power of a court to make decisions that are in the best interests of any children.",
    tooltip:
      "UK courts always retain the power to make decisions in the best interests of a child, regardless of any agreement between the parties.",
  },
  {
    id: "confirm_cost_sharing",
    name: "confirmCostSharing",
    title: "Agreement Costs",
    description:
      "Do you agree that the costs associated with preparing this agreement will normally be shared equally unless otherwise agreed between you?",
    tooltip:
      "Parties may agree to share costs equally or in another manner agreed between them.",
  },
  {
    id: "confirm_undue_influence",
    name: "confirmUndueInfluence",
    title: "Undue Influence",
    description:
      "Do you understand that one person contributing more towards the costs of preparing this agreement does not, by itself, indicate pressure, coercion, or undue influence?",
    tooltip:
      "One party contributing more financially towards the agreement does not automatically mean the agreement was entered into under pressure or coercion.",
  },
  {
    id: "confirm_ila",
    name: "confirmIla",
    title: "Independent Legal Advice",
    description:
      "We understand that each party is strongly encouraged to obtain independent legal advice before signing any agreement and that failure to do so may affect its enforceability.",
    tooltip:
      "Each party is strongly encouraged to obtain independent legal advice before signing, and failure to do so may affect enforceability.",
  },
  {
    id: "confirm_platform_disclaimer",
    name: "confirmPlatformDisclaimer",
    title: "Platform Disclaimer",
    description:
      "We understand that Let's Prenup assists in preparing an initial draft of our agreement and does not provide legal advice. We acknowledge that independent legal advice should be obtained before signing any agreement.",
    tooltip:
      "Let's Prenup assists in preparing an initial draft of your agreement but does not provide legal advice or representation. Independent legal advice should be obtained before signing any agreement.",
  },
  {
    id: "confirm_accuracy",
    name: "confirmAccuracy",
    title: "Final Confirmation",
    description:
      "I confirm that I have read and understood the declarations above and that the information provided throughout this section is true, complete, and accurate to the best of my knowledge.",
    tooltip:
      "By proceeding, you confirm that you have read and understood the declarations above and that the information you have provided throughout this section is true, complete, and accurate to the best of your knowledge.",
  },
];
/* -------------------------------------------------------------------------- */
/*  Wording for the questions the staff views ask                             */
/*                                                                            */
/*  Used by `components/questionnaire/sections/LegalDeclarationFields`. Kept   */
/*  here so the couple's page can adopt the same wording when it takes these   */
/*  questions on.                                                             */
/* -------------------------------------------------------------------------- */


export const BACKGROUND_INTRO =
  "These questions help identify matters that may need to be considered by your solicitor. They are not, by themselves, terms of your agreement.";

export const OBJECTIVES_QUESTION =
  "Please briefly describe what you hope to achieve with this agreement and your main reasons for putting it in place.";

export const OBJECTIVES_TOOLTIP = `What should I include in my answer?

Briefly explain why you want a prenuptial agreement and what you hope it will achieve.

You may wish to mention:
• Whether you want to protect assets or property you owned before the marriage.
• Whether you want to protect a business, investments, inheritance or family wealth.
• How you would like to deal with assets, debts and financial responsibilities during the marriage.
• Whether you want to make arrangements for financial matters if the marriage ends.
• Whether you want to provide financial clarity, avoid misunderstandings or reduce the possibility of future disputes.
• Any particular concerns or circumstances that have led you to consider an agreement.

Example:
"I would like to enter into a prenuptial agreement to protect the property and savings I have accumulated before marriage. I also have an interest in a family business that I would like to keep separate. I want us to be clear about our financial arrangements and responsibilities during the marriage, and to agree in advance how certain assets would be treated if we separated in the future. My main aim is to provide financial clarity and avoid potential disagreements."

There is no need to use legal language. Please answer in your own words and include the reasons that are relevant to your circumstances.`;

export const OBJECTIVES_HINT =
  "You can provide a short summary. Detailed financial information belongs in the Financial Disclosure section.";

export const LIVING_QUESTION =
  "Please provide a summary of your current living arrangements and any significant future plans (e.g., upcoming property purchases, relocating abroad, or major career changes).";

export const LIVING_TOOLTIP = `Describe your current living situation and any important changes you expect in the future.

You may wish to include:
• Where you currently live and whether you live alone, with your partner, or with family.
• Whether you currently own or rent your home.
• Any plans to purchase, sell or jointly own a property.
• Plans to relocate to another city or country.
• Any significant career changes, such as starting a business, changing jobs or retiring.
• Any other major changes that could affect your financial or family circumstances.

Example:
"I currently rent a property and live with my partner. We are planning to purchase a house together within the next two years. I am also considering starting my own business, which may change my financial circumstances. We may consider relocating abroad in the future depending on our work commitments."

Please provide a brief summary in your own words. You can provide detailed information about property ownership, values, income and other finances in the Financial Disclosure section.`;

export const PREVIOUS_AGREEMENT_QUESTION =
  "Have you previously entered into a prenuptial, postnuptial, or separation agreement, or a financial order from a prior relationship?";

export const PREVIOUS_AGREEMENT_TOOLTIP =
  "Include any previous prenuptial or postnuptial agreement, separation agreement, financial consent order or other formal financial arrangement arising from a previous relationship. This helps your solicitor identify existing arrangements or obligations that may need to be considered. If you are unsure of the legal status of an arrangement, say so rather than guessing.";

export const PREVIOUS_AGREEMENT_TYPES = [
  "Prenuptial agreement",
  "Postnuptial agreement",
  "Separation agreement",
  "Financial consent order",
  "Other financial arrangement",
];

export const PREVIOUS_AGREEMENT_STATUSES = [
  "Yes, still applies",
  "No / superseded",
  "Not sure",
];

export const INTERNATIONAL_QUESTION =
  "Do you or your partner have overseas property, foreign business interests or accounts, non-UK citizenship/residency, or plans to relocate internationally?";

export const INTERNATIONAL_TOOLTIP =
  "This may include property or land abroad, business interests or bank accounts in another country, citizenship or residence rights outside the UK, a marriage or legal agreement entered into abroad, or plans to move, live or work abroad. Answer based on what you know; do not guess about your partner's circumstances. Your solicitor can consider whether another country's laws may be relevant. Detailed financial information belongs in Financial Disclosure.";

export const INTERNATIONAL_DETAIL_LABEL =
  "Briefly describe the countries, assets, or relocation plans involved";


export const DECLARATIONS_INTRO =
  "Please read each statement and confirm your understanding. These acknowledgements record your understanding; they do not replace independent legal advice.";
