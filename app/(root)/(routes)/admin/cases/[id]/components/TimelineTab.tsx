"use client";

import CaseTimeline from "@/components/caseShared/CaseTimeline";
import type { Props } from "@/types/case-detail/tabs/timeline-tab";

export default function TimelineTab({ caseData }: Props) {
  return <CaseTimeline caseData={caseData} timelineUrl={`/case-manager/${caseData?._id}/timeline`} />;
}
