import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AccountFlow } from "./account-flow";
import { acceptStaffInvitation, acceptInvitation } from "@/lib/api/auth";
import { KybernApiError } from "@/lib/errors";

vi.mock("@/providers/theme-provider", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn() }),
}));

vi.mock("@/lib/api/auth", () => ({
  acceptStaffInvitation: vi.fn(),
  acceptInvitation: vi.fn(),
  changeFirstLoginPassword: vi.fn(),
  confirmRecovery: vi.fn(),
  requestRecovery: vi.fn(),
}));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ logout: vi.fn() }) }));
const token = "a".repeat(43);
const password = "staff initial password example";
function mount(kind: "staff-invitation" | "invitation" = "staff-invitation") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <AccountFlow kind={kind} />
      </QueryClientProvider>
    </StrictMode>,
  );
}
function fill() {
  fireEvent.change(screen.getByLabelText(/^Initial password/), {
    target: { value: password },
  });
  fireEvent.change(screen.getByLabelText(/^Confirm/), {
    target: { value: password },
  });
}
beforeEach(() => {
  vi.resetAllMocks();
  window.history.replaceState(
    null,
    "",
    `/accept-staff-invitation#token=${token}`,
  );
});
afterEach(cleanup);
describe("existing account role invitations", () => {
  it("uses the current password and keeps the link available after a rejected password", async () => {
    vi.mocked(acceptInvitation).mockRejectedValueOnce(
      new KybernApiError({
        status: 400,
        code: "INVALID_INVITATION",
        message: "Invalid invitation",
      }),
    );
    mount("invitation");
    fireEvent.click(
      await screen.findByLabelText("I already have a Kybern account"),
    );
    expect(screen.queryByLabelText(/^Confirm/)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^Current password/), {
      target: { value: "current-pass" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Accept invitation" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Check your current password/,
    );
    expect(acceptInvitation).toHaveBeenCalledWith({
      token,
      currentPassword: "current-pass",
    });
    fireEvent.click(screen.getByRole("button", { name: "Accept invitation" }));
    expect(
      await screen.findByText(/Your additional role is ready/),
    ).toBeInTheDocument();
    expect(acceptInvitation).toHaveBeenCalledTimes(2);
  });
});
describe("staff invitation acceptance", () => {
  it("scrubs the link and accepts through Workforce without claiming admin access", async () => {
    mount();
    await screen.findByLabelText(/^Initial password/);
    expect(window.location.hash).toBe("");
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Accept invitation" }));
    await waitFor(() =>
      expect(acceptStaffInvitation).toHaveBeenCalledWith({ token, password }),
    );
    expect(acceptInvitation).not.toHaveBeenCalled();
    expect(await screen.findByRole("status")).toHaveTextContent(
      /Application access is granted separately/,
    );
    expect(
      screen.getByRole("link", { name: "Continue to sign in" }),
    ).toHaveAttribute("href", "/login?reauth=1");
  });
  it("requires an invitation and offers a new invitation rather than generic recovery", async () => {
    window.history.replaceState(null, "", "/accept-staff-invitation");
    mount();
    expect(
      await screen.findByText(/Ask the administrator who invited you/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Accept invitation" }),
    ).not.toBeInTheDocument();
    expect(acceptStaffInvitation).not.toHaveBeenCalled();
  });
  it("retains the in-memory token for retry after transport failure", async () => {
    vi.mocked(acceptStaffInvitation).mockRejectedValueOnce(
      new Error("Connection unavailable"),
    );
    mount();
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Accept invitation" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Accept invitation" }));
    await waitFor(() => expect(acceptStaffInvitation).toHaveBeenCalledTimes(2));
    expect(acceptStaffInvitation).toHaveBeenLastCalledWith({ token, password });
    expect(await screen.findByRole("status")).toHaveTextContent(
      /staff relationship is active/,
    );
  });
});
