import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NotificationBell } from "./notification-bell";
import { unreadNotificationCount } from "@/lib/api/notifications";
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ isAuthenticated: true }),
}));
vi.mock("@/lib/api/notifications", () => ({
  notificationQueryKey: ["admin-notifications"],
  unreadNotificationCount: vi.fn(),
}));
afterEach(cleanup);
it("announces the current unread count and opens the inbox", async () => {
  vi.mocked(unreadNotificationCount).mockResolvedValue({
    data: { count: 120 },
  });
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false, gcTime: 0 } },
        })
      }
    >
      <NotificationBell />
    </QueryClientProvider>,
  );
  expect(
    await screen.findByRole("link", { name: "Notifications, 120 unread" }),
  ).toHaveAttribute("href", "/notifications");
  expect(screen.getByText("99+")).toHaveAttribute("aria-hidden", "true");
});
