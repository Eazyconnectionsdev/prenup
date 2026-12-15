/**
 * lib/dummyData/legalDeclaration.ts
 *
 * Sample answers for the Legal Declaration form, in the shape the API returns
 * the saved `legalDeclaration` section. Testing only. The written answers are
 * in the third person, as the form asks.
 */

export function dummyLegalDeclaration(): Record<string, unknown> {
  return {
    agreementObjectives:
      "James and Sarah wish to clarify their financial arrangements before marriage, protecting assets each party built up beforehand while sharing what they build together.",
    livingSituationFuture:
      "The couple currently rent a flat in London and plan to buy a family home within two years. They hope to have children in the next few years.",
    hasPreviousAgreement: "Yes",
    previousAgreementType: "Separation agreement",
    previousAgreementStatus: "No / superseded",
    previousAgreementSummary:
      "James signed a separation agreement with his former spouse in 2017. It was replaced by the final financial order in the divorce.",
    hasInternationalConnections: "Yes",
    internationalSummary:
      "Sarah holds Irish as well as British citizenship, and the couple may spend a year working in Dublin.",
    confirmPersonalEffects: true,
    confirmHouseholdDivision: true,
    acknowledgeCourtChildren: true,
    confirmCostSharing: true,
    confirmUndueInfluence: true,
    confirmIla: true,
    confirmFinancialDisclosure: true,
    confirmPlatformDisclaimer: true,
    confirmAccuracy: true,
  };
}
