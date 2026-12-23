"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/api/notifications";
import type { AppNotification } from "@/types/notifications";

const PAGE_SIZE = 15;
/** How often the unread count is checked while the tab is open. */
const POLL_MS = 30_000;

/**
 * The header bell's state: the unread count (polled, and re-checked when the
 * tab regains focus) and the list, loaded when the panel opens.
 *
 * `onNewNotification` fires when the unread count goes up, so the page can
 * refresh whatever the notification is about (the case, in the handshake).
 */
export function useNotifications(onNewNotification?: () => void) {
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastCount = useRef<number | null>(null);
  const onNewRef = useRef(onNewNotification);
  useEffect(() => {
    onNewRef.current = onNewNotification;
  }, [onNewNotification]);

  const refreshCount = useCallback(async () => {
    try {
      const count = await fetchUnreadCount();
      if (lastCount.current !== null && count > lastCount.current) {
        onNewRef.current?.();
      }
      lastCount.current = count;
      setUnreadCount(count);
    } catch {
      // Signed out or offline: keep the last count rather than flicker to 0.
    }
  }, []);

  useEffect(() => {
    // The count is server state polled into React; the first check runs now.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshCount();
    const timer = window.setInterval(refreshCount, POLL_MS);
    const onFocus = () => void refreshCount();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [refreshCount]);

  /** Loads the first page (on open), or the next one (Load more). */
  const load = useCallback(
    async (more = false) => {
      setIsLoading(true);
      setError(null);
      try {
        const page = await fetchNotifications({
          limit: PAGE_SIZE,
          skip: more ? items.length : 0,
        });
        setItems((prev) => (more ? [...prev, ...page.items] : page.items));
        setTotal(page.total);
        setUnreadCount(page.unreadCount);
        lastCount.current = page.unreadCount;
      } catch {
        setError("Couldn't load your notifications.");
      } finally {
        setIsLoading(false);
      }
    },
    [items.length],
  );

  const markRead = useCallback(async (id: string) => {
    let wasUnread = false;
    setItems((prev) =>
      prev.map((n) => {
        if (n._id !== id || n.readAt) return n;
        wasUnread = true;
        return { ...n, readAt: new Date().toISOString() };
      }),
    );
    if (wasUnread) {
      setUnreadCount((c) => Math.max(c - 1, 0));
      if (lastCount.current) lastCount.current -= 1;
    }
    try {
      await markNotificationRead(id);
    } catch {
      // Shown as read here; the next poll brings the true count back.
    }
  }, []);

  const markAllRead = useCallback(async () => {
    const now = new Date().toISOString();
    setItems((prev) => prev.map((n) => (n.readAt ? n : { ...n, readAt: now })));
    setUnreadCount(0);
    lastCount.current = 0;
    try {
      await markAllNotificationsRead();
    } catch {
      void refreshCount();
    }
  }, [refreshCount]);

  return {
    unreadCount,
    items,
    hasMore: items.length < total,
    isLoading,
    error,
    load,
    markRead,
    markAllRead,
  };
}
