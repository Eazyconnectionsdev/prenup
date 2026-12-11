"use client";

// Google's own "Sign in with Google" button (Google Identity Services). A
// click opens Google's popup; the ID token it returns is handed to
// onCredential and checked by the API (POST /auth/google). Shows nothing
// unless NEXT_PUBLIC_GOOGLE_CLIENT_ID is set.

import { useEffect, useRef, useState } from "react";

type GoogleIdApi = {
  initialize: (config: Record<string, unknown>) => void;
  renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
};

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleIdApi } };
  }
}

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || "";

export const googleSignInEnabled = CLIENT_ID.length > 0;

let gisLoading: Promise<GoogleIdApi> | null = null;

function loadGoogleIdentity(): Promise<GoogleIdApi> {
  const ready = window.google?.accounts?.id;
  if (ready) return Promise.resolve(ready);
  if (!gisLoading) {
    gisLoading = new Promise<GoogleIdApi>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.onload = () => {
        const api = window.google?.accounts?.id;
        if (api) resolve(api);
        else reject(new Error("Google sign-in did not load"));
      };
      script.onerror = () => reject(new Error("Google sign-in did not load"));
      document.head.appendChild(script);
    }).catch((err: unknown) => {
      gisLoading = null; // allow a retry on the next visit
      throw err;
    });
  }
  return gisLoading as Promise<GoogleIdApi>;
}

type Props = {
  /** Google's wording: "Sign in with Google" / "Sign up with Google". */
  text: "signin_with" | "signup_with" | "continue_with";
  onCredential: (credential: string) => void;
  /** Covers the button so a click calls onBlockedClick instead (e.g. Terms not ticked). */
  blocked?: boolean;
  onBlockedClick?: () => void;
  /** While the API is checking the token: further clicks do nothing. */
  busy?: boolean;
};

export default function GoogleAuthButton({ text, onCredential, blocked, onBlockedClick, busy }: Props) {
  const holder = useRef<HTMLDivElement>(null);
  const callback = useRef(onCredential);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    callback.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!googleSignInEnabled) return;
    let cancelled = false;
    loadGoogleIdentity()
      .then((api) => {
        const el = holder.current;
        if (cancelled || !el) return;
        api.initialize({
          client_id: CLIENT_ID,
          ux_mode: "popup",
          auto_select: false,
          callback: (response: { credential?: string }) => {
            if (response?.credential) callback.current(response.credential);
          },
        });
        el.innerHTML = "";
        api.renderButton(el, {
          type: "standard",
          theme: "outline",
          size: "large",
          shape: "rectangular",
          text,
          logo_alignment: "center",
          // Google accepts 200-400px.
          width: Math.max(200, Math.min(400, Math.round(el.getBoundingClientRect().width) || 320)),
        });
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [text]);

  if (!googleSignInEnabled) return null;

  return (
    <div className="w-full">
      <div className="relative w-full">
        <div ref={holder} className="flex min-h-[44px] w-full justify-center" />
        {(blocked || busy) && (
          <button
            type="button"
            aria-label="Continue with Google"
            aria-disabled={busy}
            onClick={busy ? undefined : onBlockedClick}
            className={`absolute inset-0 w-full ${busy ? "cursor-wait bg-white/60" : "cursor-pointer"}`}
          />
        )}
      </div>
      {loadFailed && (
        <p className="mt-1 text-center text-[11px] text-slate-500">
          Google sign-in couldn&apos;t load. Check your connection, or use your email instead.
        </p>
      )}
    </div>
  );
}
