"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  getAcademyOverviewReport,
  type CourseAdministrationReport,
} from "@/lib/api/academy";
import { QueryState } from "@/components/ui/query-state";
import {
  ReportPagination,
  ReportTimestamp,
} from "@/components/reports/report-controls";
import { Button } from "@/components/ui/button";
import {
  Users,
  ClipboardCheck,
  Calendar,
  ArrowRight,
  TrendingUp,
  RefreshCw,
} from "lucide-react";

export default function OperationalReportsPage() {
  const router = useRouter();
  const [offset, setOffset] = React.useState(0);
  const limit = 20;
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  React.useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push("/login?redirect=/reports");
    }
  }, [authLoading, isAuthenticated, router]);

  const { data, isLoading, error, refetch, isRefetching } = useQuery({
    queryKey: ["admin", "reports", "overview", "page", limit, offset],
    queryFn: () => getAcademyOverviewReport({ limit, offset }),
    enabled: isAuthenticated,
  });

  if (authLoading || !isAuthenticated) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="flex items-center gap-3 text-text-muted text-sm">
          <div className="h-4 w-4 rounded-full border-2 border-action-primary border-t-transparent animate-spin" />
          <span>Verifying administrator session...</span>
        </div>
      </div>
    );
  }

  const totals = data?.data.totals.metrics;
  const courses = data?.data.courses || [];

  return (
    <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border-default">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            See how learning is progressing.
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Enrollment, participation, and programme activity across the
            Academy.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => refetch()}
            disabled={isRefetching || isLoading}
            className="gap-2"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefetching ? "animate-spin" : ""}`}
            />
            <span>Refresh Snapshot</span>
          </Button>
        </div>
      </div>

      <ReportTimestamp generatedAt={data?.meta.generatedAt} />
      {isLoading || error ? (
        <QueryState
          loading={isLoading}
          error={error}
          retry={() => void refetch()}
        />
      ) : (
        <>
          {/* Top KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* KPI 1: Active Enrollments */}
            <div className="rounded-card border border-border-default bg-surface-raised p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-text-muted text-xs">
                <span>Active Enrollments</span>
                <Users className="h-4 w-4 text-action-primary" />
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-bold text-text-primary">
                  {totals?.activeEnrollments || 0}
                </span>
                <span className="text-xs text-text-muted font-medium">
                  {totals?.enrollments || 0} total
                </span>
              </div>
              <div className="text-[11px] text-text-muted flex items-center justify-between pt-2 border-t border-border-default">
                <span>Suspended: {totals?.suspendedEnrollments || 0}</span>
                <span className="text-status-success font-semibold">
                  Graduated: {totals?.graduations || 0}
                </span>
              </div>
            </div>

            {/* KPI 2: Applications Pipeline */}
            <div className="rounded-card border border-border-default bg-surface-raised p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-text-muted text-xs">
                <span>Applications Pipeline</span>
                <TrendingUp className="h-4 w-4 text-status-success" />
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-bold text-text-primary">
                  {totals?.applications || 0}
                </span>
                <span className="text-xs text-status-success font-semibold">
                  {totals?.seatConfirmedApplications || 0} confirmed
                </span>
              </div>
              <div className="text-[11px] text-text-muted flex items-center justify-between pt-2 border-t border-border-default">
                <span>Drafts: {totals?.draftApplications || 0}</span>
                <span>
                  Payment pending: {totals?.paymentPendingApplications || 0}
                </span>
              </div>
            </div>

            {/* KPI 3: Grading & Review Queues */}
            <div className="rounded-card border border-border-default bg-surface-raised p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-text-muted text-xs">
                <span>Pending Grading Queue</span>
                <ClipboardCheck className="h-4 w-4 text-focus-ring" />
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-bold text-text-primary">
                  {(totals?.assignmentSubmissionsAwaitingGrade || 0) +
                    (totals?.labSubmissionsAwaitingReview || 0) +
                    (totals?.capstonesAwaitingReview || 0)}
                </span>
                <span className="text-xs text-text-muted font-medium">
                  across all courses
                </span>
              </div>
              <div className="text-[11px] text-text-muted flex items-center justify-between pt-2 border-t border-border-default">
                <span>
                  Assignments: {totals?.assignmentSubmissionsAwaitingGrade || 0}
                </span>
                <span>Labs: {totals?.labSubmissionsAwaitingReview || 0}</span>
              </div>
            </div>

            {/* KPI 4: Sessions & Attendance */}
            <div className="rounded-card border border-border-default bg-surface-raised p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-text-muted text-xs">
                <span>Classroom Sessions</span>
                <Calendar className="h-4 w-4 text-action-primary" />
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-bold text-text-primary">
                  {totals?.completedSessions || 0}
                </span>
                <span className="text-xs text-text-muted font-medium">
                  {totals?.upcomingSessions || 0} upcoming
                </span>
              </div>
              <div className="text-[11px] text-text-muted flex items-center justify-between pt-2 border-t border-border-default">
                <span>Attendance marks: {totals?.attendanceRecords || 0}</span>
                <span>Cancelled: {totals?.cancelledSessions || 0}</span>
              </div>
            </div>
          </div>

          {/* Courses Detailed Rollup Table */}
          <div className="rounded-card border border-border-default bg-surface-raised shadow-xs overflow-hidden">
            <div className="px-6 py-4 border-b border-border-default flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-text-primary">
                  Course Operational Rollups ({data?.meta.total ?? 0})
                </h2>
                <p className="text-xs text-text-muted mt-0.5">
                  Totals cover all courses. The table shows one page at a time.
                </p>
              </div>
            </div>

            {courses.length === 0 ? (
              <div className="p-8 text-center text-sm text-text-muted">
                No courses on this page. Create a course or return to the
                previous page.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border-default bg-surface-subtle/50 text-text-muted font-semibold">
                      <th className="py-3 px-6">Course & Cohort</th>
                      <th className="py-3 px-6">Status</th>
                      <th className="py-3 px-6">Enrollments</th>
                      <th className="py-3 px-6">Sessions</th>
                      <th className="py-3 px-6">Submissions Queue</th>
                      <th className="py-3 px-6">Capstones</th>
                      <th className="py-3 px-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-default">
                    {courses.map((report: CourseAdministrationReport) => {
                      const m = report.metrics;
                      return (
                        <tr
                          key={report.course.id}
                          className="hover:bg-surface-subtle/30 transition-colors"
                        >
                          <td className="py-3.5 px-6">
                            <div className="font-bold text-sm text-text-primary">
                              {report.course.name}
                            </div>
                            <div className="text-[11px] text-text-muted mt-0.5">
                              {report.cohort.name} ({report.course.code})
                            </div>
                          </td>
                          <td className="py-3.5 px-6">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-action-primary/15 text-action-primary uppercase tracking-wider">
                              {report.course.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-6">
                            <div className="font-semibold text-text-primary">
                              {m.activeEnrollments} active
                            </div>
                            <div className="text-[11px] text-text-muted">
                              {m.enrollments} total ({m.pendingEnrollments}{" "}
                              pending)
                            </div>
                          </td>
                          <td className="py-3.5 px-6">
                            <div className="font-medium text-text-primary">
                              {m.completedSessions} completed
                            </div>
                            <div className="text-[11px] text-text-muted">
                              {m.upcomingSessions} upcoming
                            </div>
                          </td>
                          <td className="py-3.5 px-6">
                            <div className="font-medium text-text-primary">
                              {m.assignmentSubmissionsAwaitingGrade} assignments
                            </div>
                            <div className="text-[11px] text-text-muted">
                              {m.labSubmissionsAwaitingReview} labs
                            </div>
                          </td>
                          <td className="py-3.5 px-6">
                            <div className="font-medium text-text-primary">
                              {m.capstonesAwaitingReview} in review
                            </div>
                            <div className="text-[11px] text-text-muted">
                              {m.graduations} graduated
                            </div>
                          </td>
                          <td className="py-3.5 px-6 text-right">
                            <Link
                              href={`/reports/courses/${report.course.id}`}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-control font-semibold text-action-primary hover:bg-action-primary/10 transition-colors"
                            >
                              <span>Details</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <ReportPagination
              offset={offset}
              count={courses.length}
              total={data?.meta.total ?? 0}
              limit={limit}
              busy={isRefetching}
              onChange={setOffset}
            />
          </div>
          <p className="text-xs text-text-muted">
            Assessment counts are read-only workload indicators. Instructors
            handle grading and reviews. Recorded joins show participation
            evidence and do not establish absence.
          </p>
        </>
      )}
    </div>
  );
}
