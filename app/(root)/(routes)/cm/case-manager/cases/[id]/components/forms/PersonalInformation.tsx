"use client";

import PersonalInformationForm from "@/components/questionnaire/forms/PersonalInformationForm";
import type { Props } from "@/types/case-detail/forms/personal-information";

/**
 * Staff view of a partner's Personal Information on the case detail Forms tab.
 * The same form the couple fills in: read only until CM editing is turned on,
 * and every edit goes to the Forms tab, which saves it with its own button.
 */
export default function PersonalInformation({ data = {}, isEditing, onChange }: Props) {
  return (
    <PersonalInformationForm
      embedded
      initialValues={data}
      readOnly={!isEditing}
      onFieldChange={onChange}
      description="This partner's own personal details, completed independently."
    />
  );
}
