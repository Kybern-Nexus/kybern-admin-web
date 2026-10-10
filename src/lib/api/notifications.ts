import { apiClient } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
export type AdminNotification = components["schemas"]["AdminNotification"];
export type Category = AdminNotification["category"];
export const notificationQueryKey = ["admin-notifications"] as const;
export function listNotifications(
  params: {
    category?: Category;
    unreadOnly?: boolean;
    limit?: number;
    offset?: number;
  },
  signal?: AbortSignal,
) {
  return apiClient<components["schemas"]["AdminNotificationListSuccess"]>(
    "/v1/admin/notifications",
    { searchParams: params, signal },
  );
}
export function unreadNotificationCount(signal?: AbortSignal) {
  return apiClient<components["schemas"]["NotificationUnreadCountSuccess"]>(
    "/v1/admin/notifications/unread-count",
    { signal },
  );
}
export function markNotificationRead(id: string) {
  return apiClient<components["schemas"]["AdminNotificationSuccess"]>(
    `/v1/admin/notifications/${encodeURIComponent(id)}/read`,
    { method: "POST" },
  );
}
export function markAllNotificationsRead() {
  return apiClient<components["schemas"]["NotificationReadAllSuccess"]>(
    "/v1/admin/notifications/read-all",
    { method: "POST" },
  );
}
