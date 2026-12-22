import { Globe, Mail, MapPin, Phone } from "lucide-react";
import type { LawyerOption } from "@/types/dashboard/lawyer-selection";

/** A solicitor's public contact details, one line each, as far as they are known. */
export default function LawyerContactList({
  lawyer,
  className = "",
}: {
  lawyer: LawyerOption;
  className?: string;
}) {
  if (!lawyer.publicEmail && !lawyer.publicPhone && !lawyer.address && !lawyer.website) {
    return null;
  }

  return (
    <div className={`space-y-1.5 text-[0.825rem] text-[#5B5B75] ${className}`}>
      {lawyer.publicEmail && (
        <p className="flex items-center gap-2 truncate">
          <Mail className="h-3.5 w-3.5 shrink-0 text-[#6D28D9]" />
          {lawyer.publicEmail}
        </p>
      )}
      {lawyer.publicPhone && (
        <p className="flex items-center gap-2 truncate">
          <Phone className="h-3.5 w-3.5 shrink-0 text-[#6D28D9]" />
          {lawyer.publicPhone}
        </p>
      )}
      {lawyer.address && (
        <p className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6D28D9]" />
          <span>{lawyer.address}</span>
        </p>
      )}
      {lawyer.website && (
        <p className="flex items-center gap-2 truncate">
          <Globe className="h-3.5 w-3.5 shrink-0 text-[#6D28D9]" />
          <a
            href={lawyer.website}
            target="_blank"
            rel="noopener noreferrer"
            className="truncate text-indigo-600 hover:underline"
          >
            {lawyer.website}
          </a>
        </p>
      )}
    </div>
  );
}
