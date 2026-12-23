"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useSelector } from "react-redux";
import { CheckCircle2, Loader2, Mail, Send } from "lucide-react";
import Axios from "@/lib/ApiConfig";
import { apiError } from "@/components/admin/views/AdminFormKit";
import type { RootState } from "@/store/store";

/**
 * Admin -> Email Tests. Every email the platform sends, in its real design
 * with sample data. Pick one to preview it, enter an address and send it to
 * see it in a real inbox; the subject starts with [TEST].
 * API: /admin/email-tests (EmailTestController in the backend).
 */

interface CatalogItem {
  key: string;
  group: string;
  name: string;
  when: string;
}

interface Preview {
  key: string;
  subject: string;
  html: string | null;
  text: string | null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AdminEmailTestsView() {
  const me = useSelector((state: RootState) => state.auth.user) as { email?: string } | null;
  const [items, setItems] = useState<CatalogItem[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [to, setTo] = useState("");
  const [toError, setToError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!to && me?.email) setTo(me.email);
  }, [me?.email]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    Axios.get<CatalogItem[]>("/admin/email-tests")
      .then(({ data }) => {
        setItems(data);
        if (data.length) setSelected(data[0].key);
      })
      .catch((err) => setListError(apiError(err, "Could not load the list of emails.")));
  }, []);

  useEffect(() => {
    if (!selected) return;
    let live = true;
    setPreview(null);
    setPreviewError(null);
    setResult(null);
    Axios.get<Preview>(`/admin/email-tests/${selected}`)
      .then(({ data }) => live && setPreview(data))
      .catch((err) => live && setPreviewError(apiError(err, "Could not load this email.")));
    return () => {
      live = false;
    };
  }, [selected]);

  const groups = useMemo(() => {
    const map = new Map<string, CatalogItem[]>();
    for (const item of items ?? []) map.set(item.group, [...(map.get(item.group) ?? []), item]);
    return [...map.entries()];
  }, [items]);

  const current = items?.find((i) => i.key === selected) ?? null;

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const address = to.trim();
    if (!EMAIL_RE.test(address)) {
      setToError("Enter a valid email address.");
      return;
    }
    setToError(null);
    setResult(null);
    try {
      setSending(true);
      const { data } = await Axios.post<{ to: string; subject: string }>(`/admin/email-tests/${selected}/send`, { to: address });
      setResult({ tone: "ok", text: `Sent "${data.subject}" to ${data.to}. Check the inbox (and the spam folder).` });
    } catch (err) {
      setResult({ tone: "error", text: apiError(err, "The test email could not be sent.") });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="p-8 space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Mail className="h-4 w-4 text-violet-600" /> Email tests
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Every email the platform sends, in its real design with sample data. Choose one to preview it, then send it
          to any address to see how it arrives. Test emails have <strong>[TEST]</strong> at the start of the subject.
        </p>
      </div>

      {listError && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">{listError}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-5 items-start">
        {/* The list of emails */}
        <div className="bg-white border border-slate-200 rounded-xl p-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
          {!items && !listError && (
            <div className="flex items-center gap-2 p-3 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading...
            </div>
          )}
          {groups.map(([group, list]) => (
            <div key={group} className="mb-3 last:mb-0">
              <p className="px-2 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">{group}</p>
              {list.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSelected(item.key)}
                  className={`block w-full rounded-lg px-3 py-2 text-left text-xs transition cursor-pointer ${
                    item.key === selected
                      ? "bg-violet-50 text-violet-800 font-semibold ring-1 ring-violet-200"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {item.name}
                </button>
              ))}
            </div>
          ))}
        </div>

        {/* The chosen email */}
        <div className="space-y-4 min-w-0">
          {current && (
            <form onSubmit={send} noValidate className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{current.name}</h3>
                <p className="mt-0.5 text-xs text-slate-500">{current.when}</p>
                {preview && (
                  <p className="mt-2 text-xs text-slate-700">
                    <span className="font-semibold text-slate-500">Subject:</span> {preview.subject}
                  </p>
                )}
              </div>
              <div className="flex flex-col sm:flex-row sm:items-start gap-2">
                <div className="flex-1">
                  <label htmlFor="email-test-to" className="sr-only">
                    Send to
                  </label>
                  <input
                    id="email-test-to"
                    type="email"
                    value={to}
                    onChange={(e) => {
                      setTo(e.target.value);
                      setToError(null);
                    }}
                    placeholder="Email address to send the test to"
                    aria-invalid={!!toError}
                    className={`block w-full rounded-lg border p-2.5 text-xs text-slate-900 outline-none focus:ring-2 ${
                      toError ? "border-red-500 bg-red-50/40 focus:ring-red-500/20" : "border-slate-200 focus:border-violet-400 focus:ring-violet-500/20"
                    }`}
                  />
                  {toError && <p className="mt-1 text-xs text-red-600">{toError}</p>}
                </div>
                <button
                  type="submit"
                  disabled={sending || !preview}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {sending ? "Sending..." : "Send test email"}
                </button>
              </div>
              {result && (
                <div
                  className={`flex items-start gap-2 rounded-lg border p-3 text-xs ${
                    result.tone === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {result.tone === "ok" && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                  <span>{result.text}</span>
                </div>
              )}
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Preview
            </div>
            {previewError && <div className="p-5 text-xs text-red-700">{previewError}</div>}
            {!preview && !previewError && selected && (
              <div className="flex items-center gap-2 p-5 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading...
              </div>
            )}
            {preview?.html && (
              <iframe
                key={preview.key}
                title={`Preview: ${current?.name ?? preview.subject}`}
                srcDoc={preview.html}
                sandbox="allow-popups allow-popups-to-escape-sandbox"
                className="block h-[900px] w-full bg-[#f6f3ef]"
              />
            )}
            {preview && !preview.html && (
              <pre className="whitespace-pre-wrap p-5 text-xs text-slate-700">{preview.text}</pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
