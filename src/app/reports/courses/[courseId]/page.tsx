"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { getCourseReport, listEnrollmentReports } from "@/lib/api/academy";
import { useAuth } from "@/hooks/use-auth";
import {
  ReportPagination,
  ReportTimestamp,
} from "@/components/reports/report-controls";
import { QueryState } from "@/components/ui/query-state";
const statuses = [
  "pending",
  "active",
  "suspended",
  "completed",
  "cancelled",
  "disqualified",
] as const;
type Status = (typeof statuses)[number];
export default function CourseReportPage() {
  const { courseId } = useParams<{ courseId: string }>();
  return <CourseReport key={courseId} courseId={courseId} />;
}
function CourseReport({ courseId }: { courseId: string }) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [status, setStatus] = useState<Status | "all">("all");
  const [offset, setOffset] = useState(0);
  const report = useQuery({
    queryKey: ["admin", "reports", "course", courseId],
    queryFn: () => getCourseReport(courseId),
    enabled: isAuthenticated,
  });
  const roster = useQuery({
    queryKey: ["admin", "reports", "enrollments", courseId, status, offset],
    queryFn: () =>
      listEnrollmentReports(courseId, {
        status: status === "all" ? undefined : status,
        limit: 20,
        offset,
      }),
    enabled: isAuthenticated && !!report.data && !report.isError,
  });
  const r = report.data?.data;
  const rows = roster.data?.data || [];
  const total = roster.data?.meta.total || 0;
  return (
    <div className="stack">
      <Link className="arrowlink" href="/reports">
        ← All reports
      </Link>
      {!r || report.isError || !isAuthenticated ? (
        <QueryState
          loading={authLoading || report.isPending}
          error={report.error}
          retry={() => void report.refetch()}
        />
      ) : (
        <>
          <header className="pagehead">
            <div className="eyebrow">OPERATIONAL REPORT · {r.cohort.name}</div>
            <h1>{r.course.name}</h1>
            <p>Enrollment, access, and participation across this course.</p>
          </header>
          <ReportTimestamp generatedAt={report.data?.meta.generatedAt} />
          <div className="stats">
            {[
              ["Enrollments", r.metrics.enrollments],
              ["Active", r.metrics.activeEnrollments],
              ["Payment restricted", r.metrics.paymentLockedEnrollments],
              ["Graduations", r.metrics.graduations],
            ].map(([label, n]) => (
              <article className="card stat" key={label}>
                <span className="small muted">{label}</span>
                <div className="value">{n}</div>
              </article>
            ))}
          </div>
          <section className="card">
            <div className="toolbar between">
              <h2>Enrollment records</h2>
              <label className="small muted">
                Status{" "}
                <select
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value as Status | "all");
                    setOffset(0);
                  }}
                >
                  <option value="all">All statuses</option>
                  {statuses.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {roster.isPending || roster.isError ? (
              <QueryState
                loading={roster.isPending}
                error={roster.error}
                retry={() => void roster.refetch()}
              />
            ) : rows.length ? (
              <>
                <div className="tablewrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Learner</th>
                        <th>Status</th>
                        <th>Payment access</th>
                        <th>Recorded joins</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((e) => (
                        <tr key={e.enrollmentId}>
                          <td>
                            <strong>{e.displayName}</strong>
                            <small className="mono">
                              …{e.enrollmentId.slice(-8)}
                            </small>
                          </td>
                          <td>
                            <span className="pill">{e.enrollmentStatus}</span>
                          </td>
                          <td>
                            {e.paymentLocked ? "Restricted" : "Not restricted"}
                          </td>
                          <td>{e.attendanceRecords}</td>
                          <td>
                            <Link
                              className="btn quiet"
                              href={`/reports/enrollments/${e.enrollmentId}`}
                            >
                              View record
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ReportTimestamp generatedAt={roster.data?.meta.generatedAt} />
                <ReportPagination
                  offset={offset}
                  count={rows.length}
                  total={total}
                  limit={20}
                  busy={roster.isFetching}
                  onChange={setOffset}
                />
              </>
            ) : (
              <div className="empty">
                <h2>No enrollments in this view.</h2>
                <p>Choose another status to see this course’s records.</p>
                <ReportPagination
                  offset={offset}
                  count={0}
                  total={total}
                  limit={20}
                  onChange={setOffset}
                />
              </div>
            )}
          </section>
          <p className="small muted">
            Recorded joins are attendance evidence. Missing records do not
            establish absence. Payment restrictions do not indicate an amount
            owed.
          </p>
        </>
      )}
    </div>
  );
}
