import Axios from "@/lib/ApiConfig";
import type { NotificationPage } from "@/types/notifications";

/**
 * The signed-in user's notifications (the bell in the header).
 * Backend: prenup-backend/src/notifications/notifications.controller.ts
 */

export async function fetchNotifications(
  opts: { limit?: number; skip?: number; unreadOnly?: boolean } = {},
): Promise<NotificationPage> {
  const { data } = await Axios.get<NotificationPage>("/notifications", {
    params: {
      limit: opts.limit,
      skip: opts.skip,
      unread: opts.unreadOnly ? "true" : undefined,
    },
  });
  return data;
}

export async function fetchUnreadCount(): Promise<number> {
  const { data } = await Axios.get<{ count: number }>("/notifications/unread-count");
  return data?.count ?? 0;
}

export async function markNotificationRead(id: string): Promise<void> {
  await Axios.patch(`/notifications/${id}/read`);
}

export async function markAllNotificationsRead(): Promise<void> {
  await Axios.patch("/notifications/read-all");
}
