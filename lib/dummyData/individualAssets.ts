/**
 * lib/dummyData/individualAssets.ts
 *
 * Sample answers for the Individual Assets form, in the shape the API returns
 * the saved `individualAssets` section. Testing only. Every list has one row,
 * and the rows between them use each kind of treatment.
 */

const rowId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

const keepSeparate = { treatment: "KeepSeparate", contributionText: "", percentageValue: "", customText: "" };

export function dummyIndividualAssets(): Record<string, unknown> {
  return {
    hasRealEstate: "Yes",
    realEstate: [
      {
        id: rowId("re"),
        addressLine1: "14 Kensington Gardens",
        addressLine2: "Notting Hill",
        postcode: "W2 4BH",
        propertyType: "Flat",
        value: "650000",
        valueUnknown: false,
        mortgageBalance: "320000",
        earlyPenalty: "4500",
        ownershipShare: "100",
        ownershipMode: "Solely",
        coOwnerDetails: "",
        thirdPartyInterest: "No",
        thirdPartyDetail: "",
        ...keepSeparate,
      },
    ],
    hasSavings: "Yes",
    savings: [
      {
        id: rowId("sav"),
        institution: "Barclays",
        accountType: "Savings",
        balance: "45000",
        treatment: "Percentage",
        contributionText: "",
        percentageValue: "60",
        customText: "",
      },
    ],
    hasPensions: "Yes",
    pensions: [
      {
        id: rowId("pen"),
        provider: "Aviva",
        value: "120000",
        valueUnknown: false,
        ...keepSeparate,
      },
    ],
    hasBusinesses: "Yes",
    businesses: [
      {
        id: rowId("biz"),
        name: "Thompson Digital Ltd",
        entityType: "Ltd",
        turnover: "250000",
        netProfit: "80000",
        ownershipPercent: "100",
        valueOfStake: "400000",
        valueUnknown: false,
        justification: "Accountant valuation from the last financial year.",
        ...keepSeparate,
      },
    ],
    hasIP: "Yes",
    ipAssets: [
      {
        id: rowId("ip"),
        name: "ShopFlow software",
        ipType: "Software",
        value: "75000",
        valueUnknown: false,
        registrationNumber: "GB-SW-2021-00457",
        description: "Proprietary e-commerce software licensed to clients.",
        treatment: "Custom",
        contributionText: "",
        percentageValue: "",
        customText: "Royalties shared equally; the software itself stays separate.",
      },
    ],
    hasChattels: "Yes",
    chattels: [
      {
        id: rowId("chat"),
        description: "2021 Audi A5",
        category: "Vehicles",
        value: "28000",
        valueUnknown: false,
        ...keepSeparate,
      },
    ],
    hasOtherAssets: "Yes",
    otherAssets: [
      {
        id: rowId("other"),
        description: "Share in a family trust",
        value: "25000",
        valueUnknown: false,
        treatment: "Contribution",
        contributionText: "Split according to what each party has contributed.",
        percentageValue: "",
        customText: "",
      },
    ],
  };
}
