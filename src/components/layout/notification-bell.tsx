"use client";
import Link from "next/link";
import { Bell } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  notificationQueryKey,
  unreadNotificationCount,
} from "@/lib/api/notifications";
export function NotificationBell() {
  const { isAuthenticated } = useAuth();
  const query = useQuery({
    queryKey: [...notificationQueryKey, "count"],
    queryFn: ({ signal }) => unreadNotificationCount(signal),
    enabled: isAuthenticated,
    retry: false,
    refetchInterval: 60_000,
  });
  const count = query.data?.data.count ?? 0;
  return (
    <Link
      href="/notifications"
      className="iconbtn notification-bell"
      aria-label={count ? `Notifications, ${count} unread` : "Notifications"}
      title="Notifications"
    >
      <Bell size={16} />
      {count > 0 && (
        <span className="notification-badge" aria-hidden="true">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
