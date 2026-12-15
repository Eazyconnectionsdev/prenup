/**
 * lib/dummyData/family.ts
 *
 * Sample answers for the Family & Dependents form, in the shape the API
 * returns the saved `familyAndDependents` section. Testing only. Every
 * question is answered "Yes" so each follow-up field is shown and filled.
 */

const rowId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

export function dummyFamily(): Record<string, unknown> {
  return {
    hasPriorRelationship: "Yes",
    priorRelationships: [
      {
        id: rowId("prior"),
        situation: "Previously divorced",
        details: "Married to Emma Clarke from 2012 to 2018. Decree absolute granted in March 2018.",
        financialObligations: "Yes",
        childrenFromRelationship: "Yes",
      },
    ],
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
    petsDetails:
      "A Labrador called Max, owned by James before the relationship. If we separate, Max stays with James.",
    hasOtherDependants: "Yes",
    dependantsDetails:
      "James supports his widowed mother with £300 a month towards her care home fees.",
  };
}
