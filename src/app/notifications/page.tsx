"use client";

import { useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Bell,
  BookOpen,
  Briefcase,
  Check,
  CheckCheck,
  RefreshCw,
  Users,
  Video,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { isForbiddenError } from "@/lib/errors";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notificationQueryKey,
  unreadNotificationCount,
  type AdminNotification,
  type Category,
} from "@/lib/api/notifications";

const presentations: Record<
  AdminNotification["kind"],
  {
    title: string;
    body: string;
    href: string;
    action: string;
    icon: typeof Bell;
  }
> = {
  curriculum_submitted: {
    title: "A curriculum is ready for review",
    body: "An instructor has submitted a curriculum. Review the programme structure and decide whether it is ready to publish.",
    href: "/academy/curricula",
    action: "Review curriculum",
    icon: BookOpen,
  },
  session_rescheduled: {
    title: "A live session has been rescheduled",
    body: "The class schedule has changed. Check the updated session time and delivery details.",
    href: "/academy/delivery",
    action: "View schedule",
    icon: Video,
  },
  session_cancelled: {
    title: "A live session has been cancelled",
    body: "A scheduled class has been cancelled. Review the delivery schedule for any follow-up needed.",
    href: "/academy/delivery",
    action: "View schedule",
    icon: Video,
  },
  instructor_invitation_accepted: {
    title: "An instructor has accepted their invitation",
    body: "Their Academy account is ready. You can now review their profile and assign them to a course.",
    href: "/academy/instructors",
    action: "View instructors",
    icon: Users,
  },
  staff_status_changed: {
    title: "A staff relationship has changed",
    body: "A staff member’s employment or contractor status was updated. Review their current access and responsibilities.",
    href: "/workforce",
    action: "View workforce",
    icon: Users,
  },
  consulting_enquiry: {
    title: "A new consulting enquiry has arrived",
    body: "A prospective client has contacted Kybern. Review the enquiry and move the conversation forward.",
    href: "/consulting",
    action: "Review enquiry",
    icon: Briefcase,
  },
};
const categoryNames: Record<Category, string> = {
  academy: "Academy",
  people: "Staff & access",
  consulting: "Consulting",
};

export default function NotificationsPage() {
  const { isAuthenticated } = useAuth();
  const client = useQueryClient();
  const router = useRouter();
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [unread, setUnread] = useState(false);
  const [category, setCategory] = useState<Category | "">("");
  const [offset, setOffset] = useState(0);
  const [feedback, setFeedback] = useState("");
  const inbox = useQuery({
    queryKey: [...notificationQueryKey, "list", category, unread, offset],
    queryFn: ({ signal }) =>
      listNotifications(
        {
          category: category || undefined,
          unreadOnly: unread,
          limit: 20,
          offset,
        },
        signal,
      ),
    enabled: isAuthenticated,
    retry: false,
    refetchInterval: 60_000,
  });
  const count = useQuery({
    queryKey: [...notificationQueryKey, "count"],
    queryFn: ({ signal }) => unreadNotificationCount(signal),
    enabled: isAuthenticated,
    retry: false,
    refetchInterval: 60_000,
  });
  const read = useMutation({
    mutationFn: async (id: string | null): Promise<void> => {
      if (id) await markNotificationRead(id);
      else await markAllNotificationsRead();
    },
    onSuccess: async (_, id) => {
      setFeedback(
        id
          ? "Notification marked as read."
          : "All accessible notifications marked as read.",
      );
      await client.invalidateQueries({ queryKey: notificationQueryKey });
    },
  });
  const items = inbox.data?.data ?? [];
  const total = inbox.data?.meta.total ?? 0;
  const busy = read.isPending || openingId !== null;
  function mark(id: string | null) {
    setFeedback("");
    read.reset();
    read.mutate(id);
  }
  async function openNotification(
    event: MouseEvent<HTMLAnchorElement>,
    item: AdminNotification,
    href: string,
  ) {
    // Preserve native new-tab gestures; the current tab can persist read status.
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button === 1
    ) {
      if (!item.readAt && !busy) mark(item.id);
      return;
    }
    event.preventDefault();
    if (busy) return;
    if (item.readAt) {
      router.push(href);
      return;
    }
    setOpeningId(item.id);
    setFeedback("");
    read.reset();
    try {
      await read.mutateAsync(item.id);
      router.push(href);
    } catch {
      // Keep the inbox visible so its existing error and retry action are usable.
    } finally {
      setOpeningId(null);
    }
  }
  function filter(nextUnread: boolean, nextCategory: Category | "") {
    setUnread(nextUnread);
    setCategory(nextCategory);
    setOffset(0);
    setFeedback("");
  }
  return (
    <div className="stack">
      <header className="pagehead notification-heading">
        <div>
          <div className="eyebrow">MY ACCOUNT</div>
          <h1>Your notifications.</h1>
          <p>Stay close to the work that needs your attention.</p>
        </div>
        <button
          className="btn"
          disabled={busy || !count.data?.data.count || inbox.isError}
          onClick={() => mark(null)}
        >
          <CheckCheck size={16} />
          {busy ? "Updating…" : "Mark all as read"}
        </button>
      </header>
      <section
        className="card notification-inbox"
        aria-label="Operational notifications"
      >
        <div className="notification-toolbar">
          <div className="notification-filters" aria-label="Read status">
            <button
              className={`btn ${!unread ? "primary" : ""}`}
              aria-pressed={!unread}
              onClick={() => filter(false, category)}
            >
              All activity
            </button>
            <button
              className={`btn ${unread ? "primary" : ""}`}
              aria-pressed={unread}
              onClick={() => filter(true, category)}
            >
              Unread{count.data ? ` (${count.data.data.count})` : ""}
            </button>
          </div>
          <label className="notification-category">
            Area{" "}
            <select
              value={category}
              onChange={(e) => filter(unread, e.target.value as Category | "")}
            >
              <option value="">All areas</option>
              <option value="academy">Academy</option>
              <option value="people">Staff & access</option>
              <option value="consulting">Consulting</option>
            </select>
          </label>
          <button
            className="iconbtn"
            disabled={inbox.isFetching || busy}
            aria-label="Refresh notifications"
            onClick={() => {
              void inbox.refetch();
              void count.refetch();
            }}
          >
            <RefreshCw size={16} />
          </button>
        </div>
        <div role="status" aria-live="polite" className="notification-feedback">
          {feedback ||
            (inbox.isFetching && !inbox.isPending
              ? "Refreshing activity…"
              : "")}
        </div>
        {read.isError && (
          <div className="notice" role="alert">
            We couldn’t update your notifications. Your read status hasn’t
            changed.{" "}
            <button
              className="btn"
              onClick={() => mark(read.variables ?? null)}
            >
              Try again
            </button>
          </div>
        )}
        {inbox.isPending ? (
          <div
            className="notification-loading"
            role="status"
            aria-label="Loading notifications"
          >
            {[1, 2, 3].map((i) => (
              <div key={i} className="notification-skeleton">
                <span />
                <div>
                  <b />
                  <p />
                </div>
              </div>
            ))}
          </div>
        ) : inbox.isError ? (
          <div className="empty" role="alert">
            <Bell size={28} />
            <h2>
              {isForbiddenError(inbox.error)
                ? "This inbox isn’t available to your account."
                : "We couldn’t load your notifications."}
            </h2>
            <p>
              {isForbiddenError(inbox.error)
                ? "Ask a platform administrator to review your access."
                : "Your activity is safe. Please try loading it again."}
            </p>
            {!isForbiddenError(inbox.error) && (
              <button
                className="btn"
                onClick={() => {
                  void inbox.refetch();
                  void count.refetch();
                }}
              >
                Try again
              </button>
            )}
          </div>
        ) : items.length === 0 ? (
          <div className="empty">
            <span className="tileicon">
              <CheckCheck />
            </span>
            <h2>
              {offset > 0
                ? "You’ve reached the end."
                : unread
                  ? "You’re all caught up."
                  : category
                    ? "No activity in this area yet."
                    : "A quieter moment."}
            </h2>
            <p>
              {unread
                ? "New operational updates will appear here when they need your attention."
                : "Curriculum reviews, instructor invitations, staff changes and consulting enquiries will appear here."}
            </p>
            {offset > 0 ? (
              <button className="btn" onClick={() => setOffset(0)}>
                Back to first page
              </button>
            ) : (
              (unread || category) && (
                <button className="btn" onClick={() => filter(false, "")}>
                  See all activity
                </button>
              )
            )}
          </div>
        ) : (
          <div className="notification-list">
            {items.map((item) => {
              const copy = presentations[item.kind];
              const Icon = copy.icon;
              return (
                <article
                  className={`notification-item ${!item.readAt ? "is-unread" : ""}`}
                  key={item.id}
                >
                  <span className="tileicon">
                    <Icon size={20} />
                  </span>
                  <div className="notification-copy">
                    <div className="notification-meta">
                      <span>{categoryNames[item.category]}</span>
                      <span aria-hidden="true">·</span>
                      <time dateTime={item.createdAt}>
                        {new Date(item.createdAt).toLocaleString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </time>
                      {!item.readAt && (
                        <span className="notification-unread">Unread</span>
                      )}
                    </div>
                    <h2>
                      <Link
                        href={copy.href}
                        className="notification-title-link"
                        aria-disabled={busy}
                        onClick={(event) =>
                          void openNotification(event, item, copy.href)
                        }
                        onAuxClick={(event) => {
                          if (event.button === 1)
                            void openNotification(event, item, copy.href);
                        }}
                      >
                        {copy.title}
                      </Link>
                    </h2>
                    <p>{copy.body}</p>
                    <div className="notification-actions">
                      <Link
                        className="btn"
                        href={copy.href}
                        aria-disabled={busy}
                        aria-busy={openingId === item.id}
                        onClick={(event) =>
                          void openNotification(event, item, copy.href)
                        }
                        onAuxClick={(event) => {
                          if (event.button === 1)
                            void openNotification(event, item, copy.href);
                        }}
                      >
                        {openingId === item.id ? "Opening…" : copy.action}
                      </Link>
                      {!item.readAt ? (
                        <button
                          className="btn"
                          disabled={busy}
                          onClick={() => mark(item.id)}
                        >
                          <Check size={14} />
                          Mark as read
                        </button>
                      ) : (
                        <span className="muted">
                          <Check size={14} /> Read
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {!inbox.isPending && !inbox.isError && total > 0 && (
          <footer className="notification-pagination">
            <span role="status">
              {Math.min(offset + 1, total)}–
              {Math.min(offset + items.length, total)} of {total}
            </span>
            <div>
              <button
                className="btn"
                disabled={offset === 0 || busy}
                onClick={() => setOffset(Math.max(0, offset - 20))}
              >
                Previous
              </button>
              <button
                className="btn"
                disabled={offset + 20 >= total || busy}
                onClick={() => setOffset(offset + 20)}
              >
                Next
              </button>
            </div>
          </footer>
        )}
      </section>
      <p className="muted">
        Activity is kept for 180 days. Your inbox reflects the areas you
        currently have permission to manage.
      </p>
    </div>
  );
}
