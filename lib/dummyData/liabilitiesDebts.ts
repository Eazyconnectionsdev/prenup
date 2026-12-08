/**
 * lib/dummyData/liabilitiesDebts.ts
 *
 * Sample answers for the Liabilities & Debts form, in the shape the API
 * returns the saved `liabilitiesAndDebts` section. Testing only.
 */

const rowId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

export function dummyLiabilitiesDebts(): Record<string, unknown> {
  return {
    hasDebts: "Yes",
    debts: [
      {
        id: rowId("debt"),
        lenderName: "HSBC",
        debtType: "Credit Card",
        outstandingBalance: "3200",
        treatment: "KeepSeparate",
        contributionText: "",
        percentageValue: "",
        customText: "",
      },
      {
        id: rowId("debt"),
        lenderName: "Student Loans Company",
        debtType: "Student Loan",
        outstandingBalance: "21000",
        treatment: "KeepSeparate",
        contributionText: "",
        percentageValue: "",
        customText: "",
      },
    ],
    hasMaintenance: "Yes",
    maintenance: [
      {
        id: rowId("maint"),
        dependentLink: "Child Support",
        monthlyPayment: "450",
        projectedEndDate: "Youngest child reaches age 18",
        treatment: "KeepSeparate",
        contributionText: "",
        percentageValue: "",
        customText: "",
      },
    ],
  };
}
