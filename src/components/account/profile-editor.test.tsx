import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AccountName } from "./account-name";
import { ProfileEditor } from "./profile-editor";
import * as api from "@/lib/api/profile";
import { KybernApiError } from "@/lib/errors";
const auth = vi.hoisted(() => ({
  user: { id: "user-1" } as { id: string } | null,
}));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => auth }));
vi.mock("@/lib/api/profile", async (original) => ({
  ...(await original<typeof api>()),
  getAccountProfile: vi.fn(),
  replaceAccountProfile: vi.fn(),
}));
const profile: api.AccountProfile = {
  firstName: "Tomi",
  lastName: "Adeyemi",
  displayName: "Tomi A.",
  version: 1,
  updatedAt: "2026-10-10T10:00:00Z",
};
function mount() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
  render(
    <QueryClientProvider client={client}>
      <ProfileEditor />
      <AccountName fallback="Account" />
    </QueryClientProvider>,
  );
  return client;
}
afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  auth.user = { id: "user-1" };
  vi.mocked(api.getAccountProfile).mockResolvedValue({ data: profile });
  vi.mocked(api.replaceAccountProfile).mockResolvedValue({
    data: { ...profile, displayName: "Tomi", version: 2 },
  });
});
describe("personal profile editing", () => {
  it("loads names and saves only personal fields with the original version", async () => {
    mount();
    expect(await screen.findByLabelText("First name")).toHaveValue("Tomi");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Display name"), {
      target: { value: "Tomi" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(api.replaceAccountProfile).toHaveBeenCalledWith(
        {
          firstName: "Tomi",
          lastName: "Adeyemi",
          displayName: "Tomi",
          expectedVersion: 1,
        },
        expect.anything(),
      ),
    );
    expect(await screen.findByText("Profile saved.")).toBeInTheDocument();
    expect(screen.getByText("Tomi")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  });
  it("creates an absent profile at version zero and assists with a display name", async () => {
    vi.mocked(api.getAccountProfile).mockResolvedValue({
      data: {
        firstName: "",
        lastName: "",
        displayName: "",
        version: 0,
        updatedAt: null,
      },
    });
    mount();
    await screen.findByText("Add your name to complete your account profile.");
    fireEvent.change(screen.getByLabelText("First name"), {
      target: { value: "Tomi" },
    });
    fireEvent.change(screen.getByLabelText("Last name"), {
      target: { value: "Adeyemi" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Use first and last name" }),
    );
    expect(screen.getByLabelText("Display name")).toHaveValue("Tomi Adeyemi");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
  });
  it("requires confirmation to discard unsaved edits", async () => {
    mount();
    await screen.findByLabelText("First name");
    fireEvent.change(screen.getByLabelText("First name"), {
      target: { value: "New" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      screen.getByRole("group", { name: "Discard profile edits" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("First name")).toHaveValue("New");
    fireEvent.click(screen.getByRole("button", { name: "Discard edits" }));
    expect(screen.getByLabelText("First name")).toHaveValue("Tomi");
  });
  it("retains edits on failed saves and allows retry", async () => {
    vi.mocked(api.replaceAccountProfile).mockRejectedValue(
      new Error("offline"),
    );
    mount();
    await screen.findByLabelText("First name");
    fireEvent.change(screen.getByLabelText("Display name"), {
      target: { value: "Tomi" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your edits are still here",
    );
    expect(screen.getByLabelText("Display name")).toHaveValue("Tomi");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
  });
  it("prevents stale overwrites and reloads only after discard confirmation", async () => {
    vi.mocked(api.replaceAccountProfile).mockRejectedValue(
      new KybernApiError({
        status: 409,
        code: "IDENTITY_PROFILE_CONFLICT",
        message: "conflict",
      }),
    );
    mount();
    await screen.findByLabelText("First name");
    fireEvent.change(screen.getByLabelText("Display name"), {
      target: { value: "Tomi" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByRole("alert");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    fireEvent.click(
      screen.getByRole("button", { name: "Reload saved profile" }),
    );
    expect(api.getAccountProfile).toHaveBeenCalledTimes(1);
    vi.mocked(api.getAccountProfile).mockResolvedValue({
      data: { ...profile, displayName: "Saved elsewhere", version: 2 },
    });
    fireEvent.click(screen.getByRole("button", { name: "Discard edits" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Display name")).toHaveValue(
        "Saved elsewhere",
      ),
    );
  });
  it("renders loading and retryable read errors", async () => {
    vi.mocked(api.getAccountProfile).mockRejectedValue(new Error("offline"));
    mount();
    expect(
      screen.getByRole("status", { name: "Loading personal details" }),
    ).toBeInTheDocument();
    await screen.findByRole("alert");
    vi.mocked(api.getAccountProfile).mockResolvedValue({ data: profile });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("First name")).toHaveValue("Tomi");
  });
  it("shows denied access without an editing form", async () => {
    vi.mocked(api.getAccountProfile).mockRejectedValue(
      new KybernApiError({
        status: 403,
        code: "IDENTITY_PROFILE_FORBIDDEN",
        message: "denied",
      }),
    );
    mount();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "cannot access personal details",
    );
    expect(screen.queryByLabelText("First name")).not.toBeInTheDocument();
  });
  it("does not fetch or render another account while signed out", () => {
    auth.user = null;
    mount();
    expect(api.getAccountProfile).not.toHaveBeenCalled();
    expect(screen.queryByText("Personal details")).not.toBeInTheDocument();
  });
});
