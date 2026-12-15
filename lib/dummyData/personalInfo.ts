/**
 * lib/dummyData/personalInfo.ts
 *
 * Sample answers for the Personal Information form, in the same shape the API
 * returns the saved `personalInformation` section. Testing only.
 */

/** yyyy-mm-dd for a date `years` and `days` from today. */
function dateFromToday({ years = 0, days = 0 }: { years?: number; days?: number }) {
  const date = new Date();
  date.setFullYear(date.getFullYear() + years);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export function dummyPersonalInfo(): Record<string, unknown> {
  return {
    firstName: "James",
    middleName: "Edward",
    lastName: "Thompson",
    // 32 years old, so the age check passes.
    dateOfBirth: dateFromToday({ years: -32 }),
    nationality: "GB",
    // Three months out, beyond the 28-day timeline warning.
    marriageDate: dateFromToday({ days: 90 }),
    // Only needed for a 29-35 day timeline; ticked so it is never left blank.
    ceremonyTimingAcknowledged: true,
    currentProfession: "Software Engineer",
    // `email` is left out on purpose: the form shows the account's own email.
    mobilePhone: "+44 7700 900123",
    languageFluency: "Yes",
    requiredLanguage: "",
    ukDomiciled: "Yes",
    domicileStatus: "",
    street1: "221 Baker Street",
    street2: "Flat 4B",
    city: "London",
    postcode: "NW1 6XE",
    country: "GB",
  };
}
