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
    confirmPersonalEffects: true,
    confirmHouseholdDivision: true,
    acknowledgeCourtChildren: true,
    confirmCostSharing: true,
    confirmUndueInfluence: true,
    confirmIla: true,
    confirmPlatformDisclaimer: true,
    confirmAccuracy: true,
  };
}
