import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import OperationalReportsPage from "./page";
import AdminOverviewPage from "../page";
import { getAcademyOverviewReport } from "@/lib/api/academy";
import { reportingFixture as fixture } from "@/test/reporting-fixtures";
import { KybernApiError } from "@/lib/errors";

const auth = vi.hoisted(() => ({
  isAuthenticated: true,
  mustChangePassword: false,
  isLoading: false,
}));
const push = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => auth }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/api/academy", () => ({
  getAcademyOverviewReport: vi.fn(),
  listCohorts: vi.fn().mockResolvedValue({ data: [] }),
}));
vi.mock("@/lib/api/workforce", () => ({
  listWorkforceMembers: vi.fn().mockResolvedValue({ data: [] }),
}));

function mount(Page = OperationalReportsPage) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <Page />
    </QueryClientProvider>,
  );
}
afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  auth.isAuthenticated = true;
  auth.isLoading = false;
  vi.mocked(getAcademyOverviewReport).mockImplementation(async (params) =>
    fixture(params?.offset),
  );
});
describe("operational reporting", () => {
  it("keeps global totals while paging through every course and opens the exact report", async () => {
    mount();
    expect(await screen.findByText("Course 1")).toBeInTheDocument();
    expect(
      screen.getByText("Course Operational Rollups (21)"),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("1–20 of 21");
    expect(screen.getAllByRole("link", { name: "Details" })[0]).toHaveAttribute(
      "href",
      "/reports/courses/course-1",
    );
    expect(screen.getByText("32")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Course 21")).toBeInTheDocument();
    expect(screen.queryByText("Course 1")).not.toBeInTheDocument();
    expect(screen.getByText("32")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    expect(getAcademyOverviewReport).toHaveBeenLastCalledWith({
      limit: 20,
      offset: 20,
    });
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(await screen.findByText("Course 1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  });
  it("distinguishes forbidden access from an empty report without exposing raw errors", async () => {
    vi.mocked(getAcademyOverviewReport).mockRejectedValue(
      new KybernApiError({
        status: 403,
        code: "ACADEMY_FORBIDDEN",
        message: "internal diagnostic",
      }),
    );
    mount();
    expect(
      await screen.findByText("You don’t have access to this workspace."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/internal diagnostic/)).not.toBeInTheDocument();
    expect(screen.queryByText("Active Enrollments")).not.toBeInTheDocument();
  });
  it("offers retry after an unavailable snapshot", async () => {
    vi.mocked(getAcademyOverviewReport).mockRejectedValueOnce(
      new Error("Unavailable"),
    );
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Course 1")).toBeInTheDocument();
  });
  it("shows a genuine empty report and disables navigation", async () => {
    vi.mocked(getAcademyOverviewReport).mockResolvedValue(fixture(0, 0));
    mount();
    expect(
      await screen.findByText(/No courses on this page/),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("0 shown · 0 total");
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });
  it("does not request operational data before authentication", async () => {
    auth.isAuthenticated = false;
    mount();
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/login?redirect=/reports"),
    );
    expect(getAcademyOverviewReport).not.toHaveBeenCalled();
    expect(screen.queryByText("Active Enrollments")).not.toBeInTheDocument();
  });
});

it("does not represent unavailable dashboard reporting as zero activity", async () => {
  vi.mocked(getAcademyOverviewReport).mockRejectedValue(
    new Error("Unavailable"),
  );
  mount(AdminOverviewPage);
  expect(
    await screen.findByText("We couldn’t load this information."),
  ).toBeInTheDocument();
  expect(
    screen.getByText("ACTIVE ENROLLMENTS").parentElement?.parentElement,
  ).toHaveTextContent("—");
  expect(screen.queryByText(/0 active issues/)).not.toBeInTheDocument();
});
