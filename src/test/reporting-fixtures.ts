import type { AcademyOverviewSuccess } from "@/lib/api/academy";

const metrics: AcademyOverviewSuccess["data"]["totals"]["metrics"] = {
  applications: 42,
  draftApplications: 0,
  paymentPendingApplications: 7,
  seatConfirmedApplications: 35,
  inactiveApplications: 0,
  heldSeats: 7,
  enrollments: 35,
  pendingEnrollments: 3,
  activeEnrollments: 32,
  suspendedEnrollments: 0,
  completedEnrollments: 0,
  cancelledEnrollments: 0,
  disqualifiedEnrollments: 0,
  paymentLockedEnrollments: 2,
  curriculaInReview: 0,
  upcomingSessions: 4,
  completedSessions: 12,
  cancelledSessions: 0,
  attendanceRecords: 64,
  assignments: 4,
  assignmentSubmissions: 30,
  assignmentSubmissionsAwaitingGrade: 3,
  labs: 1,
  labSubmissions: 12,
  labSubmissionsAwaitingReview: 2,
  openDiscussions: 5,
  capstonesAwaitingReview: 1,
  capstonesChangesRequested: 0,
  graduations: 0,
};
export function reportingFixture(
  offset = 0,
  total = 21,
): AcademyOverviewSuccess {
  return {
    data: {
      totals: { courses: total, metrics },
      courses: Array.from(
        { length: Math.min(20, Math.max(0, total - offset)) },
        (_, i) => ({
          cohort: {
            id: "cohort",
            code: "oct-2026",
            name: "October 2026",
            status: "active",
          },
          course: {
            id: `course-${offset + i + 1}`,
            code: `C${offset + i + 1}`,
            name: `Course ${offset + i + 1}`,
            status: "published",
            leadInstructorUserId: "instructor",
          },
          metrics,
        }),
      ),
    },
    meta: { total, limit: 20, offset, generatedAt: "2026-10-10T09:00:00Z" },
  };
}
