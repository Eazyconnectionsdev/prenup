/**
 * lib/dummyData/joint.ts
 *
 * Sample answers for the joint forms, each in the shape the API returns that
 * part of `jointInformation`. Testing only. Joint rows cannot be kept
 * separate, so they use the shared treatments.
 */

const rowId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

const shareEqually = { treatment: "ShareEqually", contributionText: "", percentageValue: "", customText: "" };

/** `jointInformation.jointAssets` */
export function dummyJointAssets(): Record<string, unknown> {
  return {
    livingArrangement: "Rent",
    rentDuration: "2 years",
    monthlyRent: "2200",
    thirdPartyDescription: "",
    otherDescription: "",
    hasSharedRealEstate: "Yes",
    sharedRealEstate: [
      {
        id: rowId("sre"),
        addressLine1: "8 Harbour View",
        addressLine2: "Kemptown",
        postcode: "BN1 2FG",
        propertyType: "House",
        value: "480000",
        valueUnknown: false,
        mortgageBalance: "260000",
        earlyPenalty: "3500",
        ownershipPercentage: "50",
        thirdPartyInterest: "Yes",
        thirdPartyDetail: "Parents contributed £30,000 towards the deposit as a loan.",
        treatment: "Contribution",
        contributionText: "Split according to the deposit each party paid.",
        percentageValue: "",
        customText: "",
      },
    ],
    hasSharedSavings: "Yes",
    sharedSavings: [
      {
        id: rowId("ssav"),
        accountHolder: "Joint",
        institution: "Nationwide",
        accountType: "Current",
        balance: "8500",
        ...shareEqually,
      },
    ],
    hasSharedBusinesses: "Yes",
    sharedBusinesses: [
      {
        id: rowId("sbiz"),
        name: "Harbour Coffee LLP",
        entityType: "LLP",
        turnover: "120000",
        netProfit: "30000",
        ownershipPercent: "100",
        valueOfStake: "90000",
        valueUnknown: false,
        justification: "Reasonable market estimate.",
        directorLoanBalance: "5000",
        treatment: "Percentage",
        contributionText: "",
        percentageValue: "60",
        customText: "",
      },
    ],
    hasSharedIP: "Yes",
    sharedIP: [
      {
        id: rowId("sip"),
        name: "harbourcoffee.co.uk",
        ipType: "Domain",
        value: "1500",
        valueUnknown: false,
        registrationNumber: "NOM-4471902",
        description: "The business website domain.",
        ...shareEqually,
      },
    ],
    hasSharedChattels: "Yes",
    sharedChattels: [
      {
        id: rowId("schat"),
        description: "Original oil painting",
        category: "Art",
        value: "7500",
        valueUnknown: false,
        ...shareEqually,
      },
    ],
    hasSharedOtherAssets: "Yes",
    sharedOtherAssets: [
      {
        id: rowId("sother"),
        description: "Joint premium bonds",
        value: "10000",
        valueUnknown: false,
        treatment: "Custom",
        contributionText: "",
        percentageValue: "",
        customText: "Each party keeps the bonds bought in their own name.",
      },
    ],
  };
}

/** `jointInformation.jointIncomeAndRevenue` */
export function dummyJointIncome(): Record<string, unknown> {
  return {
    hasSharedIncome: "Yes",
    sharedIncomeRows: [
      {
        id: rowId("sinc"),
        description: "Rental income",
        source: "8 Harbour View lodger",
        annualIncome: "9600",
        ...shareEqually,
      },
      {
        id: rowId("sinc"),
        description: "Business profits",
        source: "Harbour Coffee LLP",
        annualIncome: "30000",
        treatment: "Percentage",
        contributionText: "",
        percentageValue: "60",
        customText: "",
      },
    ],
  };
}

/** `jointInformation.jointLiabilitiesAndDebts` */
export function dummyJointLiabilities(): Record<string, unknown> {
  return {
    hasSharedDebts: "Yes",
    sharedDebts: [
      {
        id: rowId("sdebt"),
        lenderName: "Nationwide",
        liabilityType: "Mortgage",
        outstandingBalance: "260000",
        ...shareEqually,
      },
      {
        id: rowId("sdebt"),
        lenderName: "Santander",
        liabilityType: "Car Finance",
        outstandingBalance: "9500",
        treatment: "Contribution",
        contributionText: "Split according to who uses the car most.",
        percentageValue: "",
        customText: "",
      },
    ],
  };
}

/** `jointInformation.matrimonialAgreement` */
export function dummyMatrimonialAgreement(): Record<string, unknown> {
  return {
    futureAssetsTreatment: "FamilyUseJoint",
    customFutureAssets: "",
    futureGiftsTreatment: "SeparateToRecipient",
    customFutureGifts: "",
    inheritanceSelection: "LogDetails",
    inheritanceEntries: [
      {
        id: rowId("inh"),
        recipientPartner: "Partner 1",
        inheritanceStatus: "FutureExpectation",
        composition: "Family home and savings",
        originalAmount: "350000",
        originalCurrency: "GBP",
        gbpEquivalent: "350000",
        basisOfEstimate: "Recent estate agent valuation of the family home.",
        treatment: "KeepSeparate",
        contributionText: "",
        percentageValue: "",
        customText: "",
      },
    ],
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
      sharedBusiness: "Yes",
      financialReliance: "No",
      coOwnedRealEstate: "Yes",
      highValueAssets: "No",
      priorDependents: "Yes",
    },
    specialCircumstancesOverview:
      "The couple co-own a house in Brighton and run a coffee business together. Partner 1 has a child from a previous relationship.",
  };
}
