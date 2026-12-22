import { Clock, Info, Mail, Phone, Star, UserRound } from "lucide-react";
import type { LawyerOption } from "@/types/dashboard/lawyer-selection";

/**
 * Who at the firm the client should get in touch with, as the admin entered
 * it. Shown once the client has chosen this lawyer.
 */
export default function LawyerClientContact({ lawyer }: { lawyer: LawyerOption }) {
  const name = [lawyer.clientContactFirstName, lawyer.clientContactLastName].filter(Boolean).join(" ");
  if (!name && !lawyer.clientContactEmail && !lawyer.clientContactPhone) return null;
  const prefersPhone = lawyer.clientContactPreferredMethod === "Telephone";

  return (
    <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-white p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Your contact at the firm</p>
      {name && (
        <p className="mt-2 flex items-center gap-2 text-[1rem] font-bold text-slate-900">
          <UserRound className="h-4 w-4 shrink-0 text-emerald-600" />
          {name}
          {lawyer.clientContactJobTitle && (
            <span className="text-sm font-medium text-slate-500">· {lawyer.clientContactJobTitle}</span>
          )}
        </p>
      )}

      <div className="mt-3 grid gap-2 text-[0.875rem] text-slate-700 sm:grid-cols-2">
        {lawyer.clientContactEmail && (
          <a
            href={`mailto:${lawyer.clientContactEmail}`}
            className="flex items-center gap-2 truncate rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200 transition hover:ring-emerald-300"
          >
            <Mail className="h-4 w-4 shrink-0 text-emerald-600" />
            <span className="truncate">{lawyer.clientContactEmail}</span>
            {!prefersPhone && <Star className="ml-auto h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" aria-label="Preferred" />}
          </a>
        )}
        {lawyer.clientContactPhone && (
          <a
            href={`tel:${lawyer.clientContactPhone.replace(/\s+/g, "")}`}
            className="flex items-center gap-2 truncate rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200 transition hover:ring-emerald-300"
          >
            <Phone className="h-4 w-4 shrink-0 text-emerald-600" />
            <span className="truncate">{lawyer.clientContactPhone}</span>
            {prefersPhone && <Star className="ml-auto h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" aria-label="Preferred" />}
          </a>
        )}
      </div>

      {lawyer.clientContactPreferredMethod && (
        <p className="mt-2 text-xs text-slate-500">
          Preferred contact: <span className="font-semibold text-slate-700">{lawyer.clientContactPreferredMethod}</span>
        </p>
      )}
      {lawyer.clientContactAvailability && (
        <p className="mt-2 flex items-center gap-2 text-[0.85rem] text-slate-600">
          <Clock className="h-4 w-4 shrink-0 text-slate-400" />
          {lawyer.clientContactAvailability}
        </p>
      )}
      {lawyer.clientContactInstructions && (
        <p className="mt-2 flex items-start gap-2 whitespace-pre-line text-[0.85rem] text-slate-600">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          {lawyer.clientContactInstructions}
        </p>
      )}
    </div>
  );
}
