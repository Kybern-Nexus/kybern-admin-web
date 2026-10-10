import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import InstructorsPage from "./page";
import {
  changeInstructor,
  listInstructors,
  listInstructorAssignments,
  type Instructor,
  type InstructorAssignment,
} from "@/lib/api/instructors";
import { KybernApiError } from "@/lib/errors";

const auth = vi.hoisted(() => ({
  isAuthenticated: true,
  mustChangePassword: false,
  user: { id: "admin-user" },
}));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => auth }));
vi.mock("@/lib/api/instructors", () => ({
  listInstructors: vi.fn(),
  listInstructorAssignments: vi.fn(),
  changeInstructor: vi.fn(),
}));
vi.mock("@/lib/api/academy", () => ({
  listCohorts: vi.fn(),
  listCohortCourses: vi.fn(),
}));

const instructor: Instructor = {
  userId: "teacher-user",
  email: "teacher@example.test",
  status: "active",
  accessActive: true,
  assignments: 1,
};
const assignment: InstructorAssignment = {
  id: "assignment-1",
  courseId: "course-1",
  courseName: "Cloud Engineering",
  courseStatus: "published",
  role: "assistant",
  assignedAt: "2026-10-10T08:00:00Z",
  revokedAt: null,
};
function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <InstructorsPage />
    </QueryClientProvider>,
  );
}
async function manage() {
  fireEvent.click(await screen.findByRole("button", { name: /Manage/ }));
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByText("Cloud Engineering");
  return within(dialog);
}
beforeEach(() => {
  vi.resetAllMocks();
  auth.isAuthenticated = true;
  auth.user.id = "admin-user";
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
  vi.mocked(listInstructors).mockResolvedValue({
    data: [instructor],
    meta: { total: 1, limit: 20, offset: 0 },
  });
  vi.mocked(listInstructorAssignments).mockResolvedValue({
    data: [assignment],
    meta: { total: 1, limit: 20, offset: 0 },
  });
  vi.mocked(changeInstructor).mockResolvedValue(undefined);
});
afterEach(cleanup);
describe("instructor lifecycle controls", () => {
  it("waits for authentication before reading the directory", () => {
    auth.isAuthenticated = false;
    mount();
    expect(listInstructors).not.toHaveBeenCalled();
  });
  it("requires a recorded reason before ending the exact assistant assignment", async () => {
    mount();
    const dialog = await manage();
    fireEvent.click(dialog.getByRole("button", { name: "Remove" }));
    const confirm = dialog.getByRole("button", { name: "Remove assignment" });
    expect(confirm).toBeDisabled();
    fireEvent.change(dialog.getByLabelText("Reason"), {
      target: { value: "   " },
    });
    expect(confirm).toBeDisabled();
    fireEvent.change(dialog.getByLabelText("Reason"), {
      target: { value: "  Teaching handover agreed  " },
    });
    fireEvent.click(confirm);
    await waitFor(() =>
      expect(changeInstructor).toHaveBeenCalledWith(instructor.userId, {
        operation: "remove-assignment",
        assignmentId: assignment.id,
        courseId: assignment.courseId,
        reason: "Teaching handover agreed",
      }),
    );
    expect(await dialog.findByRole("status")).toHaveTextContent(
      "Course staffing updated.",
    );
  });
  it("requires handover of a current lead before removing instructor access", async () => {
    vi.mocked(listInstructorAssignments).mockResolvedValue({
      data: [{ ...assignment, role: "lead" }],
      meta: { total: 1, limit: 20, offset: 0 },
    });
    mount();
    const dialog = await manage();
    expect(
      dialog.getByRole("button", { name: "Remove instructor access" }),
    ).toBeDisabled();
    expect(dialog.getByRole("button", { name: "Replace lead" })).toBeEnabled();
    expect(
      dialog.queryByRole("button", { name: "Remove" }),
    ).not.toBeInTheDocument();
  });
  it("prevents self-removal", async () => {
    auth.user.id = instructor.userId;
    mount();
    const dialog = await manage();
    expect(
      dialog.getByRole("button", { name: "Remove instructor access" }),
    ).toBeDisabled();
  });
  it("retains the confirmation and reason after a staffing conflict so the admin can recover", async () => {
    vi.mocked(changeInstructor).mockRejectedValueOnce(
      new KybernApiError({
        status: 409,
        code: "ACADEMY_CONFLICT",
        message: "Staffing changed",
      }),
    );
    mount();
    const dialog = await manage();
    fireEvent.click(
      dialog.getByRole("button", { name: "Remove instructor access" }),
    );
    expect(
      dialog.getByText(/separate administrator review/),
    ).toBeInTheDocument();
    fireEvent.change(dialog.getByLabelText("Reason"), {
      target: { value: "Teaching engagement ended" },
    });
    fireEvent.click(dialog.getByRole("button", { name: "Confirm removal" }));
    expect(await dialog.findByRole("alert")).toHaveTextContent(
      /conflicts with current access or staffing/,
    );
    expect(dialog.getByLabelText("Reason")).toHaveValue(
      "Teaching engagement ended",
    );
    fireEvent.click(dialog.getByRole("button", { name: "Confirm removal" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Instructor access removed. Teaching history and unrelated roles are retained.",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
