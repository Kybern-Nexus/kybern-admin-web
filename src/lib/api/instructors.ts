import { apiClient } from "./client";
import type { components } from "./schema";
export type Instructor = components["schemas"]["AdminInstructor"];
export type InstructorAssignment =
  components["schemas"]["AdminInstructorAssignment"];
export type InstructorChange = components["schemas"]["AdminInstructorChange"];
export const listInstructors = (search = "", offset = 0) =>
  apiClient<components["schemas"]["AdminInstructorListSuccess"]>(
    "/v1/admin/academy/instructors",
    { searchParams: { search, offset, limit: 20 } },
  );
export const listInstructorAssignments = (userId: string, offset = 0) =>
  apiClient<components["schemas"]["AdminInstructorAssignmentListSuccess"]>(
    `/v1/admin/academy/instructors/${userId}/assignments`,
    { searchParams: { limit: 20, offset } },
  );
export const changeInstructor = (userId: string, body: InstructorChange) =>
  apiClient<void>(`/v1/admin/academy/instructors/${userId}/changes`, {
    method: "POST",
    body,
  });
