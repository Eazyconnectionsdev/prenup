"use client";

import { useEffect, useState } from "react";
import Axios from "@/lib/ApiConfig";
import { lawyerInitials } from "@/lib/ila";
import type { LawyerOption } from "@/types/dashboard/lawyer-selection";

// One download per photo per page visit: the list, the profile and the
// confirm dialog all show the same pictures.
const loaded = new Map<string, Promise<string | null>>();

function loadPhoto(caseId: string, lawyerId: string, photoKey: string): Promise<string | null> {
  const key = `${lawyerId}:${photoKey}`;
  let pending = loaded.get(key);
  if (!pending) {
    pending = // The photo key changes with each upload, so a new photo is never served
    // from the browser's cache of the old one.
    Axios.get(`/cases/${caseId}/lawyers/${lawyerId}/photo?v=${encodeURIComponent(photoKey)}`, { responseType: "blob" })
      .then((res) => URL.createObjectURL(res.data as Blob))
      .catch(() => {
        loaded.delete(key); // try again next time
        return null;
      });
    loaded.set(key, pending);
  }
  return pending;
}

/**
 * A solicitor's profile photo, loaded through the case (only the couple and
 * staff may see it). Initials stand in while it loads or if there is none.
 */
export default function LawyerPhoto({
  caseId,
  lawyer,
  className = "h-14 w-14 rounded-2xl",
  initialsClassName = "text-lg",
}: {
  caseId: string | null | undefined;
  lawyer: LawyerOption;
  className?: string;
  initialsClassName?: string;
}) {
  const [src, setSrc] = useState<string | null>(null);

  const lawyerId = lawyer._id;
  const photoKey = lawyer.photoKey;
  useEffect(() => {
    if (!caseId || !photoKey) return;
    let cancelled = false;
    void loadPhoto(caseId, lawyerId, photoKey).then((url) => {
      if (!cancelled) setSrc(url);
    });
    return () => {
      cancelled = true;
    };
  }, [caseId, lawyerId, photoKey]);

  // An older record may carry a public avatar URL instead.
  const shown =
    (lawyer.photoKey ? src : null) ??
    (lawyer.avatarUrl && /^https?:\/\//i.test(lawyer.avatarUrl) ? lawyer.avatarUrl : null);

  if (shown) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={shown} alt={`Photo of ${lawyer.name}`} className={`${className} shrink-0 object-cover`} />
    );
  }
  return (
    <div
      aria-hidden
      className={`${className} flex shrink-0 items-center justify-center bg-gradient-to-br from-[#E02693] to-[#8B23E3] font-bold text-white ${initialsClassName}`}
    >
      {lawyerInitials(lawyer.name)}
    </div>
  );
}
