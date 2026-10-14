import { apiClient } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

export type Cohort = components["schemas"]["Cohort"];
export type CohortListSuccess = components["schemas"]["CohortListSuccess"];
export type CohortSuccess = components["schemas"]["CohortSuccess"];
export type CreateCohortRequest = components["schemas"]["CreateCohortRequest"];
export type Course = components["schemas"]["Course"];
export type CourseSuccess = components["schemas"]["CourseSuccess"];
export type CreateCourseRequest = components["schemas"]["CreateCourseRequest"];
export type PublishCourseRequest =
  components["schemas"]["PublishCourseRequest"];
export type CreateCurriculumRequest =
  components["schemas"]["CreateCurriculumRequest"];
export type CurriculumVersion = components["schemas"]["CurriculumVersion"];
export type CurriculumSuccess = components["schemas"]["CurriculumSuccess"];
export type CurriculumContent = components["schemas"]["CurriculumContent"];
export type CurriculumContentSuccess =
  components["schemas"]["CurriculumContentSuccess"];
export type ReplaceCurriculumContentRequest =
  components["schemas"]["ReplaceCurriculumContentRequest"];
export type ReviewCurriculumRequest =
  components["schemas"]["ReviewCurriculumRequest"];
export type CurriculumReviewSuccess =
  components["schemas"]["CurriculumReviewSuccess"];

export type AcademyOverviewSuccess =
  components["schemas"]["AcademyOverviewSuccess"];
export type CourseAdministrationReport =
  components["schemas"]["CourseAdministrationReport"];
export type CourseAdministrationReportSuccess =
  components["schemas"]["CourseAdministrationReportSuccess"];
export type EnrollmentAdministrationReport =
  components["schemas"]["EnrollmentAdministrationReport"];
export type EnrollmentAdministrationReportListSuccess =
  components["schemas"]["EnrollmentAdministrationReportListSuccess"];
export type EnrollmentAdministrationReportSuccess =
  components["schemas"]["EnrollmentAdministrationReportSuccess"];

export type IssueDisciplinaryActionRequest =
  components["schemas"]["IssueDisciplinaryActionRequest"];
export type ResolveDisciplinaryActionRequest =
  components["schemas"]["ResolveDisciplinaryActionRequest"];
export type DisciplinaryAction = components["schemas"]["DisciplinaryAction"];
export type DisciplinaryActionSuccess =
  components["schemas"]["DisciplinaryActionSuccess"];
export type DisciplinaryActionListSuccess =
  components["schemas"]["DisciplinaryActionListSuccess"];

export type Capstone = components["schemas"]["Capstone"];
export type CapstoneSuccess = components["schemas"]["CapstoneSuccess"];
export type CapstoneListSuccess = components["schemas"]["CapstoneListSuccess"];
export type CapstoneReviewRequest =
  components["schemas"]["CapstoneReviewRequest"];
export type GraduationSuccess = components["schemas"]["GraduationSuccess"];

export type AlumniProfile = components["schemas"]["AlumniProfile"];
export type AlumniSuccess = components["schemas"]["AlumniSuccess"];
export type AlumniListSuccess = components["schemas"]["AlumniListSuccess"];
export type UnpublishAlumniRequest =
  components["schemas"]["UnpublishAlumniRequest"];

export type WorkforceMember = components["schemas"]["WorkforceMember"];
export type WorkforceMemberListSuccess =
  components["schemas"]["WorkforceMemberListSuccess"];

/**
 * List cohorts in the Academy.
 * GET /v1/academy/cohorts
 */
export async function listCohorts(params?: {
  limit?: number;
  offset?: number;
}): Promise<CohortListSuccess> {
  return apiClient<CohortListSuccess>("/v1/admin/academy/cohorts", {
    method: "GET",
    searchParams: params,
  });
}

/**
 * Create a new Academy cohort.
 * Requires academy.cohort.administer permission.
 * POST /v1/academy/cohorts
 */
export async function createCohort(
  data: CreateCohortRequest,
): Promise<CohortSuccess> {
  return apiClient<CohortSuccess>("/v1/academy/cohorts", {
    method: "POST",
    body: data,
  });
}

/**
 * Open applications for an existing cohort.
 * Requires academy.cohort.administer permission.
 * POST /v1/academy/cohorts/{cohortID}/open-applications
 */
export async function openCohortApplications(
  cohortId: string,
): Promise<CohortSuccess> {
  return apiClient<CohortSuccess>(
    `/v1/academy/cohorts/${cohortId}/open-applications`,
    {
      method: "POST",
    },
  );
}

/**
 * Create a course within a cohort.
 * Requires academy.course.administer permission.
 * POST /v1/academy/cohorts/{cohortID}/courses
 */
export async function createCourse(
  cohortId: string,
  data: CreateCourseRequest,
): Promise<CourseSuccess> {
  return apiClient<CourseSuccess>(`/v1/academy/cohorts/${cohortId}/courses`, {
    method: "POST",
    body: data,
  });
}

/**
 * Publish a course once its curriculum is approved.
 * Requires academy.course.administer permission.
 * POST /v1/academy/courses/{courseID}/publish
 */
export async function publishCourse(
  courseId: string,
  data: PublishCourseRequest,
): Promise<CourseSuccess> {
  return apiClient<CourseSuccess>(`/v1/academy/courses/${courseId}/publish`, {
    method: "POST",
    body: data,
  });
}

/**
 * Create a new curriculum draft version for a course.
 * Requires academy.curriculum.manage permission.
 * POST /v1/academy/courses/{courseID}/curricula
 */
/**
 * List published courses in an open cohort.
 * GET /v1/academy/cohorts/{cohortID}/courses
 */
export async function listCohortCourses(
  cohortId: string,
  params?: { limit?: number; offset?: number },
): Promise<components["schemas"]["CourseListSuccess"]> {
  return apiClient<components["schemas"]["CourseListSuccess"]>(
    `/v1/admin/academy/cohorts/${cohortId}/courses`,
    {
      method: "GET",
      searchParams: params,
    },
  );
}

/**
 * Create a new curriculum draft version for a course.
 * Requires academy.curriculum.manage permission.
 * POST /v1/academy/courses/{courseID}/curricula
 */
export async function createCurriculum(
  courseId: string,
  data?: CreateCurriculumRequest,
): Promise<CurriculumSuccess> {
  return apiClient<CurriculumSuccess>(
    `/v1/academy/courses/${courseId}/curricula`,
    {
      method: "POST",
      body: data || {},
    },
  );
}

/**
 * Read curriculum content (weeks and materials) by version ID.
 * GET /v1/academy/curricula/{versionID}/content
 */
export async function getCurriculumContent(
  versionId: string,
): Promise<CurriculumContentSuccess> {
  return apiClient<CurriculumContentSuccess>(
    `/v1/academy/curricula/${versionId}/content`,
    {
      method: "GET",
    },
  );
}

/**
 * Replace curriculum content (weeks and learning materials).
 * Requires academy.curriculum.manage permission.
 * PUT /v1/academy/curricula/{versionID}/content
 */
export async function replaceCurriculumContent(
  versionId: string,
  data: ReplaceCurriculumContentRequest,
): Promise<CurriculumContentSuccess> {
  return apiClient<CurriculumContentSuccess>(
    `/v1/academy/curricula/${versionId}/content`,
    {
      method: "PUT",
      body: data,
    },
  );
}

/**
 * Submit curriculum version for review.
 * Requires academy.curriculum.manage permission.
 * POST /v1/academy/curricula/{versionID}/submit
 */
export async function submitCurriculum(
  versionId: string,
): Promise<CurriculumSuccess> {
  return apiClient<CurriculumSuccess>(
    `/v1/academy/curricula/${versionId}/submit`,
    {
      method: "POST",
    },
  );
}

/**
 * Approve a curriculum or request changes.
 * Requires academy.curriculum.review permission.
 * POST /v1/academy/curricula/{versionID}/reviews
 */
export async function reviewCurriculum(
  versionId: string,
  data: ReviewCurriculumRequest,
): Promise<CurriculumReviewSuccess> {
  return apiClient<CurriculumReviewSuccess>(
    `/v1/academy/curricula/${versionId}/reviews`,
    {
      method: "POST",
      body: data,
    },
  );
}

/**
 * Read administrator-wide Academy operational rollups.
 * Requires platform.admin authority.
 * GET /v1/admin/academy/reports/overview
 */
export async function getAcademyOverviewReport(params?: {
  cohortId?: string;
  limit?: number;
  offset?: number;
}): Promise<AcademyOverviewSuccess> {
  return apiClient<AcademyOverviewSuccess>(
    "/v1/admin/academy/reports/overview",
    {
      method: "GET",
      searchParams: params,
    },
  );
}

/**
 * Read exact-course operational snapshot report.
 * GET /v1/admin/academy/reports/courses/{courseID}
 */
export async function getCourseReport(
  courseId: string,
): Promise<CourseAdministrationReportSuccess> {
  return apiClient<CourseAdministrationReportSuccess>(
    `/v1/admin/academy/reports/courses/${courseId}`,
    {
      method: "GET",
    },
  );
}

/**
 * List exact-course learner progress reports.
 * GET /v1/admin/academy/reports/courses/{courseID}/enrollments
 */
export async function listEnrollmentReports(
  courseId: string,
  params?: {
    status?:
      | "pending"
      | "active"
      | "suspended"
      | "completed"
      | "cancelled"
      | "disqualified";
    limit?: number;
    offset?: number;
  },
): Promise<EnrollmentAdministrationReportListSuccess> {
  return apiClient<EnrollmentAdministrationReportListSuccess>(
    `/v1/admin/academy/reports/courses/${courseId}/enrollments`,
    {
      method: "GET",
      searchParams: params,
    },
  );
}

/**
 * Read one learner progress projection report.
 * GET /v1/admin/academy/reports/enrollments/{enrollmentID}
 */
export async function getEnrollmentReport(
  enrollmentId: string,
): Promise<EnrollmentAdministrationReportSuccess> {
  return apiClient<EnrollmentAdministrationReportSuccess>(
    `/v1/admin/academy/reports/enrollments/${enrollmentId}`,
    {
      method: "GET",
    },
  );
}

/**
 * Issue a formal disciplinary action against an enrollment.
 * Requires platform.admin authority.
 * POST /v1/admin/academy/enrollments/{enrollmentID}/disciplinary-actions
 */
export async function issueDisciplinaryAction(
  enrollmentId: string,
  data: IssueDisciplinaryActionRequest,
): Promise<DisciplinaryActionSuccess> {
  return apiClient<DisciplinaryActionSuccess>(
    `/v1/admin/academy/enrollments/${enrollmentId}/disciplinary-actions`,
    {
      method: "POST",
      body: data,
    },
  );
}

/**
 * Resolve an active disciplinary action.
 * Requires platform.admin authority.
 * POST /v1/admin/academy/enrollments/{enrollmentID}/disciplinary-actions/{actionID}/resolve
 */
export async function resolveDisciplinaryAction(
  enrollmentId: string,
  actionId: string,
  data: ResolveDisciplinaryActionRequest,
): Promise<DisciplinaryActionSuccess> {
  return apiClient<DisciplinaryActionSuccess>(
    `/v1/admin/academy/enrollments/${enrollmentId}/disciplinary-actions/${actionId}/resolve`,
    {
      method: "POST",
      body: data,
    },
  );
}

/**
 * List disciplinary actions on an enrollment.
 * GET /v1/academy/enrollments/{enrollmentID}/disciplinary-actions
 */
export async function listDisciplinaryActions(
  enrollmentId: string,
  params?: { limit?: number },
): Promise<DisciplinaryActionListSuccess> {
  return apiClient<DisciplinaryActionListSuccess>(
    `/v1/academy/enrollments/${enrollmentId}/disciplinary-actions`,
    {
      method: "GET",
      searchParams: params,
    },
  );
}

/**
 * List submitted capstones awaiting review/graduation decision.
 * Requires platform.admin authority.
 * GET /v1/admin/academy/capstones
 */
export async function listSubmittedCapstones(params?: {
  limit?: number;
  offset?: number;
}): Promise<CapstoneListSuccess> {
  return apiClient<CapstoneListSuccess>("/v1/admin/academy/capstones", {
    method: "GET",
    searchParams: params,
  });
}

/**
 * Inspect a capstone's immutable revisions and review history.
 * GET /v1/admin/academy/capstones/{capstoneID}
 */
export async function getCapstoneDetail(
  capstoneId: string,
): Promise<CapstoneSuccess> {
  return apiClient<CapstoneSuccess>(
    `/v1/admin/academy/capstones/${capstoneId}`,
    {
      method: "GET",
    },
  );
}

/**
 * Request changes on a submitted capstone revision.
 * POST /v1/admin/academy/capstones/{capstoneID}/changes
 */
export async function requestCapstoneChanges(
  capstoneId: string,
  data: CapstoneReviewRequest,
): Promise<CapstoneSuccess> {
  return apiClient<CapstoneSuccess>(
    `/v1/admin/academy/capstones/${capstoneId}/changes`,
    {
      method: "POST",
      body: data,
    },
  );
}

/**
 * Atomically approve capstone revision, complete enrollment, and publish graduate.
 * POST /v1/admin/academy/capstones/{capstoneID}/approve
 */
export async function approveCapstoneGraduation(
  capstoneId: string,
  data: CapstoneReviewRequest,
): Promise<GraduationSuccess> {
  return apiClient<GraduationSuccess>(
    `/v1/admin/academy/capstones/${capstoneId}/approve`,
    {
      method: "POST",
      body: data,
    },
  );
}

/**
 * List published alumni profiles.
 * GET /v1/academy/alumni
 */
export async function listAlumni(params?: {
  limit?: number;
  offset?: number;
}): Promise<AlumniListSuccess> {
  return apiClient<AlumniListSuccess>("/v1/academy/alumni", {
    method: "GET",
    searchParams: params,
  });
}

/**
 * Soft-unpublish an alumni profile without deleting graduation history.
 * POST /v1/admin/academy/alumni/{profileID}/unpublish
 */
export async function unpublishAlumni(
  profileId: string,
  data: UnpublishAlumniRequest,
): Promise<AlumniSuccess> {
  return apiClient<AlumniSuccess>(
    `/v1/admin/academy/alumni/${profileId}/unpublish`,
    {
      method: "POST",
      body: data,
    },
  );
}

/**
 * List workforce members for staff and instructor role assignments.
 * GET /v1/admin/workforce/members
 */
export async function listWorkforceMembers(params?: {
  limit?: number;
  offset?: number;
  status?: components["schemas"]["WorkforceMemberStatus"];
  relationship?: components["schemas"]["WorkforceRelationship"];
}): Promise<WorkforceMemberListSuccess> {
  return apiClient<WorkforceMemberListSuccess>("/v1/admin/workforce/members", {
    method: "GET",
    searchParams: params,
  });
}

export async function closeCohortApplications(
  cohortId: string,
): Promise<CohortSuccess> {
  return apiClient<CohortSuccess>(
    `/v1/academy/cohorts/${cohortId}/close-applications`,
    { method: "POST" },
  );
}
export async function startCohort(cohortId: string): Promise<CohortSuccess> {
  return apiClient<CohortSuccess>(`/v1/academy/cohorts/${cohortId}/start`, {
    method: "POST",
  });
}

export async function listCourseCurricula(
  courseId: string,
  params?: { limit?: number; offset?: number },
): Promise<components["schemas"]["CurriculumListSuccess"]> {
  return apiClient<components["schemas"]["CurriculumListSuccess"]>(
    `/v1/academy/courses/${courseId}/curricula`,
    { method: "GET", searchParams: params },
  );
}

export async function createQAEnrollment(
  courseId: string,
  data: components["schemas"]["CreateQAEnrollmentRequest"],
): Promise<components["schemas"]["QAEnrollmentSuccess"]> {
  return apiClient<components["schemas"]["QAEnrollmentSuccess"]>(
    `/v1/admin/academy/qa/courses/${courseId}/enrollments`,
    { method: "POST", body: data },
  );
}

export async function updateCohortSchedule(
  cohortId: string,
  data: components["schemas"]["UpdateCohortScheduleRequest"],
): Promise<CohortSuccess> {
  return apiClient<CohortSuccess>(`/v1/academy/cohorts/${cohortId}/schedule`, {
    method: "PUT",
    body: data,
  });
}

export async function listCourseClassSessions(
  courseId: string,
): Promise<components["schemas"]["ClassSessionListSuccess"]> {
  return apiClient<components["schemas"]["ClassSessionListSuccess"]>(
    `/v1/academy/courses/${encodeURIComponent(courseId)}/sessions`,
    { method: "GET" },
  );
}

export async function createClassSession(
  courseId: string,
  data: components["schemas"]["CreateClassSessionRequest"],
): Promise<components["schemas"]["ClassSessionSuccess"]> {
  return apiClient<components["schemas"]["ClassSessionSuccess"]>(
    `/v1/academy/courses/${encodeURIComponent(courseId)}/sessions`,
    { method: "POST", body: data },
  );
}

export async function getClassSession(
  sessionId: string,
): Promise<components["schemas"]["ClassSessionSuccess"]> {
  return apiClient<components["schemas"]["ClassSessionSuccess"]>(
    `/v1/academy/sessions/${encodeURIComponent(sessionId)}`,
    { method: "GET" },
  );
}

export async function rescheduleClassSession(
  sessionId: string,
  data: components["schemas"]["RescheduleClassSessionRequest"],
): Promise<components["schemas"]["ClassSessionSuccess"]> {
  return apiClient<components["schemas"]["ClassSessionSuccess"]>(
    `/v1/academy/sessions/${encodeURIComponent(sessionId)}/reschedule`,
    { method: "POST", body: data },
  );
}

export async function cancelClassSession(
  sessionId: string,
  data: components["schemas"]["CancelClassSessionRequest"],
): Promise<components["schemas"]["ClassSessionSuccess"]> {
  return apiClient<components["schemas"]["ClassSessionSuccess"]>(
    `/v1/academy/sessions/${encodeURIComponent(sessionId)}/cancel`,
    { method: "POST", body: data },
  );
}

export async function addClassSessionRecording(
  sessionId: string,
  data: components["schemas"]["PublishSessionRecordingRequest"],
): Promise<components["schemas"]["ClassSessionSuccess"]> {
  return apiClient<components["schemas"]["ClassSessionSuccess"]>(
    `/v1/academy/sessions/${encodeURIComponent(sessionId)}/recordings`,
    { method: "POST", body: data },
  );
}

export async function changeCourseAdmissions(
  courseId: string,
  body: components["schemas"]["ChangeCourseAdmissionsRequest"],
): Promise<CourseSuccess> {
  return apiClient<CourseSuccess>(
    `/v1/admin/academy/courses/${encodeURIComponent(courseId)}/admissions`,
    { method: "PUT", body },
  );
}

export function changeCoursePaymentOptions(
  courseId: string,
  body: components["schemas"]["ChangeCoursePaymentOptionsRequest"],
): Promise<CourseSuccess> {
  return apiClient<CourseSuccess>(
    `/v1/admin/academy/courses/${encodeURIComponent(courseId)}/payment-options`,
    { method: "PUT", body },
  );
}
