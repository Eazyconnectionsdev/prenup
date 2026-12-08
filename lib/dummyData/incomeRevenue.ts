/**
 * lib/dummyData/incomeRevenue.ts
 *
 * Sample answers for the Income & Revenue form, in the shape the API returns
 * the saved `incomeAndRevenue` section. Testing only.
 */

const rowId = () => `row_${Math.random().toString(36).substring(2, 9)}`;

export function dummyIncomeRevenue(): Record<string, unknown> {
  return {
    grossAnnualIncome: "85000",
    salaryTreatment: { treatment: "KeepSeparate", contributionText: "", percentageValue: "", customText: "" },
    hasPrimaryBonus: "Yes",
    primaryIncomeRows: [
      {
        id: rowId(),
        description: "Annual performance bonus",
        amount: "12000",
        treatment: "ShareEqually",
        contributionText: "",
        percentageValue: "",
        customText: "",
      },
    ],
    hasAlternativeIncome: "Yes",
    altIncomeRows: [
      {
        id: rowId(),
        description: "Rental income from the Notting Hill flat",
        amount: "18000",
        treatment: "Percentage",
        contributionText: "",
        percentageValue: "70",
        customText: "",
      },
    ],
  };
}
