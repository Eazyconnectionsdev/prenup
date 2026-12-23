/** Mirrors prenup-backend/src/notifications/enum/notification-type.enum.ts */
export type NotificationType =
  | "REVIEW_REQUESTED"
  | "CHANGES_SUBMITTED"
  | "CHANGES_REQUESTED"
  | "AGREEMENT_APPROVED";

export interface AppNotification {
  _id: string;
  type: NotificationType;
  title: string;
  message: string;
  /** The partner's own note sent with the action. */
  note?: string | null;
  actorName?: string | null;
  caseId: string;
  /** A site path to open on click. */
  link?: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPage {
  items: AppNotification[];
  total: number;
  unreadCount: number;
  limit: number;
  skip: number;
}
