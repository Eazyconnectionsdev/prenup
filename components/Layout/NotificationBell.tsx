"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import {
  Bell,
  BellOff,
  CheckCheck,
  CircleCheck,
  FilePenLine,
  Loader2,
  PencilLine,
  Send,
} from "lucide-react";
import { AppDispatch, RootState } from "@/store/store";
import { getCasesDetails } from "@/store/asyncThunk/casesThunk";
import { useNotifications } from "@/hooks/useNotifications";
import type { AppNotification, NotificationType } from "@/types/notifications";

/** Icon and colours for each kind of notification. */
const TYPE_STYLE: Record<
  NotificationType,
  { Icon: ComponentType<{ className?: string }>; tile: string }
> = {
  REVIEW_REQUESTED: {
    Icon: Send,
    tile: "bg-[#EDE9FE] text-[#6D28D9]",
  },
  CHANGES_SUBMITTED: {
    Icon: FilePenLine,
    tile: "bg-[#DBEAFE] text-[#1D4ED8]",
  },
  CHANGES_REQUESTED: {
    Icon: PencilLine,
    tile: "bg-[#FFEDD5] text-[#C2410C]",
  },
  AGREEMENT_APPROVED: {
    Icon: CircleCheck,
    tile: "bg-[#DCFCE7] text-[#15803D]",
  },
};

/** "Just now", "5 min ago", "3 h ago", "Yesterday", "18 Dec". */
function timeAgo(iso: string): string {
  const then = new Date(iso);
  const seconds = Math.floor((Date.now() - then.getTime()) / 1000);
  if (Number.isNaN(seconds)) return "";
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  if (hours < 48) return "Yesterday";
  return then.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function NotificationRow({
  item,
  onOpen,
}: {
  item: AppNotification;
  onOpen: (item: AppNotification) => void;
}) {
  const style = TYPE_STYLE[item.type] ?? TYPE_STYLE.REVIEW_REQUESTED;
  const unread = !item.readAt;

  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(item)}
        className={`group relative flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#F7F7FC] focus-visible:bg-[#F7F7FC] focus-visible:outline-none ${
          unread ? "bg-[#FAF9FF]" : ""
        }`}
      >
        <span
          className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl ${style.tile}`}
          aria-hidden="true"
        >
          <style.Icon className="h-[18px] w-[18px]" />
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-2">
            <span
              className={`text-[13px] leading-snug text-[#1E1B3C] ${
                unread ? "font-bold" : "font-semibold"
              }`}
            >
              {item.title}
            </span>
            <span className="flex flex-shrink-0 items-center gap-1.5 pt-0.5">
              <span className="text-[11px] font-medium text-[#9494AA]">
                {timeAgo(item.createdAt)}
              </span>
              {unread && (
                <span className="h-2 w-2 rounded-full bg-[#6D4AFF]" aria-label="Unread" />
              )}
            </span>
          </span>

          <span className="mt-1 block text-[12.5px] leading-relaxed text-[#5B5B75]">
            {item.message}
          </span>

          {item.note && (
            <span className="mt-2 block rounded-lg border-l-[3px] border-[#C4B5FD] bg-[#F5F3FF] px-3 py-2 text-[12px] italic leading-relaxed text-[#4C4C66]">
              &ldquo;{item.note}&rdquo;
            </span>
          )}

          {item.link && (
            <span className="mt-2 inline-block text-[12px] font-semibold text-[#6D4AFF] group-hover:underline">
              {item.type === "REVIEW_REQUESTED" || item.type === "CHANGES_SUBMITTED"
                ? "Review now →"
                : "Go to dashboard →"}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

/**
 * The bell in the header and its panel: what the other partner has done in
 * the handshake (sent for review, made changes, approved, ...).
 */
export default function NotificationBell() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const caseId = useSelector((state: RootState) => state.auth.caseId);

  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const wrapRef = useRef<HTMLDivElement>(null);

  // Something new came in: the case it is about has changed too, so the
  // dashboard and review screens pick up the new state without a reload.
  const { unreadCount, items, hasMore, isLoading, error, load, markRead, markAllRead } =
    useNotifications(() => {
      if (caseId) dispatch(getCasesDetails(caseId));
    });

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) void load();
  };

  const openItem = (item: AppNotification) => {
    void markRead(item._id);
    setOpen(false);
    if (item.link) router.push(item.link);
  };

  const shown = filter === "unread" ? items.filter((n) => !n.readAt) : items;
  const badge = unreadCount > 99 ? "99+" : String(unreadCount);

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
        aria-expanded={open}
        title="Notifications"
        onClick={toggle}
        className={`relative flex h-9 w-9 items-center justify-center rounded-lg transition-colors duration-200 hover:bg-[#EEEDFB] hover:text-[#5B55F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C7C3FF] ${
          open ? "bg-[#EEEDFB] text-[#5B55F6]" : "text-[#3D3D52]"
        }`}
      >
        <Bell className="h-[19px] w-[19px]" strokeWidth={1.8} />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 left-[19px] flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#F0287A] px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-white">
            {badge}
          </span>
        )}
      </button>

      <div
        role="dialog"
        aria-label="Notifications"
        className={`absolute right-0 top-[calc(100%+10px)] z-50 flex max-h-[min(560px,calc(100vh-90px))] w-[400px] max-w-[calc(100vw-24px)] origin-top-right flex-col overflow-hidden rounded-2xl border border-[#EEEEF6] bg-white shadow-[0_20px_50px_-12px_rgba(30,27,60,0.25)] transition-all duration-200 ${
          open
            ? "visible translate-y-0 scale-100 opacity-100"
            : "invisible -translate-y-1 scale-95 opacity-0"
        }`}
      >
        {/* Header */}
        <div className="border-b border-[#F1F1F6] px-4 pb-3 pt-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h3 className="text-[15px] font-bold text-[#1E1B3C]">Notifications</h3>
              {unreadCount > 0 && (
                <span className="rounded-full bg-[#EDE9FE] px-2 py-0.5 text-[11px] font-bold text-[#6D28D9]">
                  {unreadCount} new
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => void markAllRead()}
              disabled={unreadCount === 0}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-semibold text-[#6D4AFF] transition-colors hover:bg-[#F5F3FF] disabled:cursor-default disabled:text-[#B8B8C8] disabled:hover:bg-transparent"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all as read
            </button>
          </div>

          <div className="mt-3 inline-flex rounded-lg bg-[#F4F4FA] p-0.5">
            {(["all", "unread"] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-md px-3 py-1 text-[12px] font-semibold transition-all ${
                  filter === key
                    ? "bg-white text-[#1E1B3C] shadow-sm"
                    : "text-[#8A8AA0] hover:text-[#1E1B3C]"
                }`}
              >
                {key === "all" ? "All" : `Unread${unreadCount ? ` (${unreadCount})` : ""}`}
              </button>
            ))}
          </div>
        </div>

        {/* List */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {isLoading && items.length === 0 ? (
            <ul className="divide-y divide-[#F4F4F8]" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <li key={i} className="flex gap-3 px-4 py-4">
                  <span className="h-9 w-9 animate-pulse rounded-xl bg-[#F1F1F6]" />
                  <span className="flex-1 space-y-2">
                    <span className="block h-3 w-2/5 animate-pulse rounded bg-[#F1F1F6]" />
                    <span className="block h-3 w-full animate-pulse rounded bg-[#F4F4F8]" />
                    <span className="block h-3 w-3/4 animate-pulse rounded bg-[#F4F4F8]" />
                  </span>
                </li>
              ))}
            </ul>
          ) : error && items.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm text-[#6B6B80]">{error}</p>
              <button
                type="button"
                onClick={() => void load()}
                className="mt-3 text-[13px] font-semibold text-[#6D4AFF] hover:underline"
              >
                Try again
              </button>
            </div>
          ) : shown.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F5F3FF] text-[#8B7CF6]">
                <BellOff className="h-6 w-6" />
              </span>
              <p className="mt-3 text-sm font-bold text-[#1E1B3C]">
                {filter === "unread" ? "You're all caught up" : "No notifications yet"}
              </p>
              <p className="mt-1 max-w-[260px] text-[12.5px] leading-relaxed text-[#8A8AA0]">
                We&apos;ll let you know here when your partner sends you something to
                review, makes changes or approves the agreement.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#F4F4F8]">
              {shown.map((item) => (
                <NotificationRow key={item._id} item={item} onOpen={openItem} />
              ))}
            </ul>
          )}
        </div>

        {/* Footer */}
        {hasMore && filter === "all" && (
          <div className="border-t border-[#F1F1F6] p-2">
            <button
              type="button"
              onClick={() => void load(true)}
              disabled={isLoading}
              className="flex w-full items-center justify-center gap-2 rounded-lg py-2 text-[12.5px] font-semibold text-[#6D4AFF] transition-colors hover:bg-[#F5F3FF] disabled:opacity-60"
            >
              {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Load older notifications
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
