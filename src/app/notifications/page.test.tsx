import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Page from "./page";
import * as api from "@/lib/api/notifications";
import { KybernApiError } from "@/lib/errors";
const auth = vi.hoisted(() => ({ isAuthenticated: true }));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => auth }));
vi.mock("@/lib/api/notifications", async (importOriginal) => ({
  ...(await importOriginal<typeof api>()),
  listNotifications: vi.fn(),
  unreadNotificationCount: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
}));
const notice: api.AdminNotification = {
  id: "notice-1",
  category: "academy",
  kind: "curriculum_submitted",
  subjectId: "subject-1",
  createdAt: "2026-10-10T09:00:00Z",
  readAt: null,
};
function mount() {
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: {
            queries: { retry: false, gcTime: 0 },
            mutations: { retry: false },
          },
        })
      }
    >
      <Page />
    </QueryClientProvider>,
  );
}
afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  auth.isAuthenticated = true;
  vi.mocked(api.listNotifications).mockResolvedValue({
    data: [notice],
    meta: { total: 1, limit: 20, offset: 0 },
  });
  vi.mocked(api.unreadNotificationCount).mockResolvedValue({
    data: { count: 1 },
  });
  vi.mocked(api.markNotificationRead).mockResolvedValue({
    data: { ...notice, readAt: "2026-10-10T10:00:00Z" },
  });
  vi.mocked(api.markAllNotificationsRead).mockResolvedValue({
    data: { changedCount: 1 },
  });
});
describe("Admin notifications", () => {
  it("renders operational notices with workspace actions and persistent read updates", async () => {
    mount();
    expect(
      await screen.findByText("A curriculum is ready for review"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Review curriculum" }),
    ).toHaveAttribute("href", "/academy/curricula");
    fireEvent.click(screen.getByRole("button", { name: "Mark as read" }));
    await waitFor(() =>
      expect(api.markNotificationRead).toHaveBeenCalledWith("notice-1"),
    );
    expect(
      await screen.findByText("Notification marked as read."),
    ).toBeInTheDocument();
    expect(api.listNotifications).toHaveBeenCalledTimes(2);
  });
  it("filters area and unread status and resets pagination", async () => {
    mount();
    await screen.findByText("A curriculum is ready for review");
    fireEvent.click(screen.getByRole("button", { name: "Unread (1)" }));
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "people" },
    });
    await waitFor(() =>
      expect(api.listNotifications).toHaveBeenLastCalledWith(
        { category: "people", unreadOnly: true, limit: 20, offset: 0 },
        expect.any(AbortSignal),
      ),
    );
  });
  it("marks all as read and refetches the shared count", async () => {
    mount();
    await screen.findByText("A curriculum is ready for review");
    fireEvent.click(screen.getByRole("button", { name: "Mark all as read" }));
    await screen.findByText("All accessible notifications marked as read.");
    expect(api.markAllNotificationsRead).toHaveBeenCalledTimes(1);
    expect(api.unreadNotificationCount).toHaveBeenCalledTimes(2);
  });
  it("shows a recoverable mutation error without hiding unread activity", async () => {
    vi.mocked(api.markNotificationRead).mockRejectedValue(new Error("offline"));
    mount();
    await screen.findByText("A curriculum is ready for review");
    fireEvent.click(screen.getByRole("button", { name: "Mark as read" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "read status hasn’t changed",
    );
    expect(screen.getByText("Unread")).toBeInTheDocument();
  });
  it("shows loading, empty and scoped permission states", async () => {
    vi.mocked(api.listNotifications).mockResolvedValue({
      data: [],
      meta: { total: 0, limit: 20, offset: 0 },
    });
    mount();
    expect(await screen.findByText("A quieter moment.")).toBeInTheDocument();
    cleanup();
    vi.mocked(api.listNotifications).mockRejectedValue(
      new KybernApiError({
        status: 403,
        code: "ADMIN_FORBIDDEN",
        message: "denied",
      }),
    );
    mount();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "isn’t available to your account",
    );
  });
  it("paginates server totals without limiting the inbox to one page", async () => {
    vi.mocked(api.listNotifications).mockResolvedValue({
      data: [notice],
      meta: { total: 21, limit: 20, offset: 0 },
    });
    mount();
    await screen.findByText("A curriculum is ready for review");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() =>
      expect(api.listNotifications).toHaveBeenLastCalledWith(
        { category: undefined, unreadOnly: false, limit: 20, offset: 20 },
        expect.any(AbortSignal),
      ),
    );
  });
  it("makes no requests before authentication", () => {
    auth.isAuthenticated = false;
    mount();
    expect(api.listNotifications).not.toHaveBeenCalled();
    expect(api.unreadNotificationCount).not.toHaveBeenCalled();
  });
});
