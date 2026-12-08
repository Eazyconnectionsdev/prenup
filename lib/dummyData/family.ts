/**
 * lib/dummyData/family.ts
 *
 * Sample answers for the Family & Dependents form, in the shape the API
 * returns the saved `familyAndDependents` section. Testing only.
 */

const rowId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

export function dummyFamily(): Record<string, unknown> {
  return {
    priorMarriageStatus: "Yes, previously divorced",
    isLegallySeparated: false,
    hasLivingChildren: "Yes",
    children: [
      {
        id: rowId("child"),
        fullName: "Oliver James Thompson",
        dob: "2016-04-12",
        parentalRelationship: "My child from a prior relationship",
      },
    ],
    futureParentalIntentions: "Yes",
    hasFamilyPets: "Yes",
  };
}
