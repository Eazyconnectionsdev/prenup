"use client";

import { useId, useState } from "react";
import { Loader2, Send } from "lucide-react";
import { toast } from "react-toastify";
import Axios from "@/lib/ApiConfig";
import { getErrorMessage } from "@/lib/api/http-error";

// The API refuses anything longer.
const MAX_LENGTH = 2000;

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

  const send = async () => {
    if (!text || sending) return;
    try {
      setSending(true);
      await Axios.post(`/cases/${caseId}/lawyer-message`, {
        message: text,
        ...(side ? { side } : {}),
      });
      toast.success(`Your message has been emailed to ${lawyerName}.`);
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
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Sent by email. Replies come to your email address. {message.length}/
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
