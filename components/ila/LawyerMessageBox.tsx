"use client";

import { useEffect, useId, useState } from "react";
import { Loader2, Mail, Send } from "lucide-react";
import { toast } from "react-toastify";
import Axios from "@/lib/ApiConfig";
import { getErrorMessage } from "@/lib/api/http-error";

// The API refuses anything longer.
const MAX_LENGTH = 2000;

type Recipient = { name: string | null; role: "lawyer" | "contact"; jobTitle: string | null; email: string };

/** "Karen Weiner (Solicitor)" / "Jane Smith (PA, client contact)" */
function recipientLabel(r: Recipient): string {
  const role = r.role === "contact" ? [r.jobTitle, "client contact"].filter(Boolean).join(", ") : r.jobTitle || "Solicitor";
  return `${r.name || r.email} (${role})`;
}

/**
 * Writes to the lawyer acting for one partner. The API emails the message to
 * the lawyer, whose reply goes to the sender's own address.
 *
 * A partner always writes to their own lawyer, so only staff pass `side`.
 */
export default function LawyerMessageBox({
  caseId,
  lawyerName,
  side,
}: {
  caseId: string;
  lawyerName: string;
  side?: "P1" | "P2";
}) {
  const inputId = useId();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const text = message.trim();
  // Exactly where the server will email it: the lawyer and the firm's client contact.
  const [recipients, setRecipients] = useState<Recipient[] | null>(null);
  useEffect(() => {
    let alive = true;
    Axios.get(`/cases/${caseId}/lawyer-message/recipients`, { params: side ? { side } : undefined })
      .then(({ data }) => alive && setRecipients(Array.isArray(data?.recipients) ? data.recipients : []))
      .catch(() => alive && setRecipients([]));
    return () => {
      alive = false;
    };
  }, [caseId, side]);

  const send = async () => {
    if (!text || sending) return;
    try {
      setSending(true);
      await Axios.post(`/cases/${caseId}/lawyer-message`, {
        message: text,
        ...(side ? { side } : {}),
      });
      const names = (recipients ?? []).map((r) => r.name || r.email);
      toast.success(`Your message has been emailed to ${names.length ? names.join(" and ") : lawyerName}.`);
      setMessage("");
    } catch (error) {
      toast.error(getErrorMessage(error, "Couldn't send your message."));
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <label
        htmlFor={inputId}
        className="mb-1.5 block text-sm font-semibold text-slate-900"
      >
        Send a message to {lawyerName}
      </label>
      <textarea
        id={inputId}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        maxLength={MAX_LENGTH}
        rows={4}
        disabled={sending}
        placeholder="Introduce yourself, ask a question or suggest a time to talk..."
        className="w-full resize-y rounded-[10px] border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-600/10 disabled:opacity-60"
      />
      {recipients && recipients.length > 0 && (
        <div className="mt-2 rounded-[10px] border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <p className="mb-1 flex items-center gap-1.5 font-semibold text-slate-700">
            <Mail className="h-3.5 w-3.5" /> Emailed to
          </p>
          <ul className="space-y-0.5">
            {recipients.map((r) => (
              <li key={r.email}>
                {recipientLabel(r)} · <span className="text-slate-900">{r.email}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Replies come to your email address. {message.length}/
          {MAX_LENGTH}
        </p>
        <button
          type="button"
          onClick={send}
          disabled={!text || sending}
          className="inline-flex items-center gap-2 rounded-[10px] bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {sending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          {sending ? "Sending..." : "Send message"}
        </button>
      </div>
    </div>
  );
}
