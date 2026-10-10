"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { getEnrollmentReport } from "@/lib/api/academy";
import { useAuth } from "@/hooks/use-auth";
import { ReportTimestamp } from "@/components/reports/report-controls";
import { QueryState } from "@/components/ui/query-state";
function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="account-setting">
      <span className="small muted">{label}</span>
      <b>{value}</b>
    </div>
  );
}
export default function EnrollmentReportPage() {
  const { enrollmentId } = useParams<{ enrollmentId: string }>();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const query = useQuery({
    queryKey: ["admin", "reports", "enrollment", enrollmentId],
    queryFn: () => getEnrollmentReport(enrollmentId),
    enabled: isAuthenticated,
  });
  const r = query.data?.data;
  if (!r || query.isError || !isAuthenticated)
    return (
      <QueryState
        loading={authLoading || query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
      />
    );
  const date = (s: string | null) =>
    s
      ? new Intl.DateTimeFormat("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "Africa/Lagos",
        }).format(new Date(s))
      : "Not recorded";
  return (
    <div className="stack">
      <Link className="arrowlink" href={`/reports/courses/${r.courseId}`}>
        ← Course report
      </Link>
      <header className="pagehead">
        <div className="eyebrow">ENROLLMENT RECORD</div>
        <h1>{r.displayName}</h1>
        <p>Operational participation and access summary.</p>
      </header>
      <ReportTimestamp generatedAt={query.data?.meta.generatedAt} />
      <div className="account-grid">
        <section className="card pad">
          <h2>Enrollment & access</h2>
          <dl className="detailgrid">
            <div className="full">
              <dt>Enrollment reference</dt>
              <dd className="mono">{r.enrollmentId}</dd>
            </div>
            <div>
              <dt>Activated · WAT</dt>
              <dd>{date(r.activatedAt)}</dd>
            </div>
            <div>
              <dt>Completed · WAT</dt>
              <dd>{date(r.completedAt)}</dd>
            </div>
          </dl>
          <Metric label="Status" value={r.enrollmentStatus} />
          <Metric
            label="Payment restriction"
            value={r.paymentLocked ? "Restricted" : "Not restricted"}
          />
          <Metric
            label="Active conduct actions"
            value={r.activeDisciplinaryActions}
          />
          <Metric
            label="Capstone status"
            value={r.capstoneStatus?.replaceAll("_", " ") || "No capstone"}
          />
          <Metric label="Graduated" value={r.graduated ? "Yes" : "No"} />
          <Link href="/academy/conduct" className="btn mt-5">
            Conduct workspace
          </Link>
        </section>
        <section className="card pad">
          <h2>Participation evidence</h2>
          {(
            [
              [
                "Sessions started since activation",
                r.sessionsStartedSinceActivation,
              ],
              ["Recorded joins", r.attendanceRecords],
              [
                "Assignments available since activation",
                r.assignmentsAvailableSinceActivation,
              ],
              ["Assignment submissions", r.assignmentSubmissions],
              ["Graded submissions", r.gradedAssignmentSubmissions],
              ["Passed submissions", r.passedAssignmentSubmissions],
              [
                "Labs available since activation",
                r.labsAvailableSinceActivation,
              ],
              ["Lab submissions", r.labSubmissions],
              ["Accepted lab submissions", r.acceptedLabSubmissions],
              ["Discussion threads", r.discussionThreads],
              ["Discussion replies", r.discussionReplies],
            ] as [string, number][]
          ).map(([label, value]) => (
            <Metric key={label} label={label} value={value} />
          ))}
          <p className="small muted mt-5">
            Assessment counts are read-only. Technical assessment stays with
            instructors. Missing attendance evidence does not establish absence.
          </p>
        </section>
      </div>
    </div>
  );
}
