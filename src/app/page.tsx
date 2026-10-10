"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { QueryState } from "@/components/ui/query-state";
import { useAuth } from "@/hooks/use-auth";
import { listCohorts, getAcademyOverviewReport } from "@/lib/api/academy";
import { listWorkforceMembers } from "@/lib/api/workforce";
import {
  BookOpen,
  Users,
  FileText,
  Award,
  Lock,
  Plus,
  ArrowRight,
  Layers,
  Video,
  Shield,
  Clock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

export default function AdminOverviewPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();

  // Fetch real data
  const { data: cohortsData } = useQuery({
    queryKey: ["admin", "cohorts"],
    queryFn: async () => {
      const res = await listCohorts();
      return res.data || [];
    },
    enabled: isAuthenticated,
  });

  const {
    data: reportData,
    error: reportError,
    isLoading: reportLoading,
    refetch: refreshReport,
  } = useQuery({
    queryKey: ["admin", "reports", "overview"],
    queryFn: async () => {
      const res = await getAcademyOverviewReport();
      return res.data;
    },
    enabled: isAuthenticated,
  });

  const { data: workforceData } = useQuery({
    queryKey: ["admin", "workforce", "summary"],
    queryFn: async () => {
      const res = await listWorkforceMembers({ limit: 100 });
      return (res.data || []) as { status: string }[];
    },
    enabled: isAuthenticated,
  });

  const staff = (workforceData || []) as { status: string }[];
  const cohorts = cohortsData || [];
  const metrics = reportError ? undefined : reportData?.totals?.metrics;

  const activeStaffCount = staff.filter(
    (s: { status: string }) => s.status === "active",
  ).length;
  const activeEnrollments = metrics?.activeEnrollments;
  const pendingCurricula = metrics?.curriculaInReview;
  const pendingCapstones = metrics?.capstonesAwaitingReview;
  const paymentLockedEnrollments = metrics?.paymentLockedEnrollments;

  // Format today's date
  const todayDate = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const userName = user?.email ? user.email.split("@")[0] : "Administrator";
  const capitalizedName = userName.charAt(0).toUpperCase() + userName.slice(1);

  return (
    <div className="stack">
      {/* Page Header */}
      <div className="between wrap pagehead">
        <div>
          <span className="eyebrow">ADMIN OVERVIEW</span>
          <h1>Good morning, {capitalizedName}.</h1>
          <p>
            A clear view of your people, programmes, and what needs attention.
          </p>
        </div>
        <div className="row wrap">
          <span className="small muted hidecompact">{todayDate}</span>
          <Link href="/invitations" className="btn primary">
            <Plus className="w-3.5 h-3.5" />
            <span>Invite staff</span>
          </Link>
        </div>
      </div>

      {/* 4 Stat Cards */}
      <div className="stats">
        <div className="card stat">
          <div className="between">
            <span className="eyebrow">ACTIVE ENROLLMENTS</span>
            <BookOpen className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{activeEnrollments ?? "—"}</div>
          <div className="description">Across Academy courses</div>
        </div>

        <div className="card stat">
          <div className="between">
            <span className="eyebrow">WORKFORCE MEMBERS</span>
            <Users className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{activeStaffCount}</div>
          <div className="description">Active employees & contractors</div>
        </div>

        <div className="card stat">
          <div className="between">
            <span className="eyebrow">CURRICULA IN REVIEW</span>
            <FileText className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{pendingCurricula ?? "—"}</div>
          <div className="description">Awaiting administrator review</div>
        </div>

        <div className="card stat">
          <div className="between">
            <span className="eyebrow">CAPSTONES TO REVIEW</span>
            <Award className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{pendingCapstones ?? "—"}</div>
          <div className="description">Student projects ready for review</div>
        </div>
      </div>

      {isAuthenticated && (reportLoading || reportError) && (
        <QueryState
          loading={reportLoading}
          error={reportError}
          retry={() => void refreshReport()}
        />
      )}

      {/* 2-Column Section */}
      <div className="columns">
        {/* Needs your attention card */}
        <section className="card">
          <div className="cardhead between">
            <div>
              <h2>Needs your attention</h2>
              <p className="muted small mt-1">
                A focused starting point for today.
              </p>
            </div>
            <span className="pill gold">
              {metrics
                ? ((pendingCurricula ?? 0) > 0 ? 1 : 0) +
                  ((pendingCapstones ?? 0) > 0 ? 1 : 0) +
                  ((paymentLockedEnrollments ?? 0) > 0 ? 1 : 0)
                : "—"}{" "}
              active issues
            </span>
          </div>

          <Link
            href="/academy/curricula"
            className="listrow link w-full flex items-center gap-3 p-4 border-b border-border-default hover:bg-surface-subtle transition-colors"
          >
            <span className="tileicon shrink-0">
              <FileText className="w-4 h-4" />
            </span>
            <div className="grow min-w-0">
              <h3>Curriculum reviews</h3>
              <p>
                {pendingCurricula ?? "—"} curriculum versions are awaiting a
                decision.
              </p>
            </div>
            <span className="arrowlink shrink-0">
              Review context <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </span>
          </Link>

          <Link
            href="/academy/capstones"
            className="listrow link w-full flex items-center gap-3 p-4 border-b border-border-default hover:bg-surface-subtle transition-colors"
          >
            <span className="tileicon shrink-0">
              <Award className="w-4 h-4" />
            </span>
            <div className="grow min-w-0">
              <h3>Capstone reviews</h3>
              <p>
                {pendingCapstones ?? "—"} student projects are ready for
                assessment.
              </p>
            </div>
            <span className="arrowlink shrink-0">
              Review context <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </span>
          </Link>

          <Link
            href="/payments"
            className="listrow link w-full flex items-center gap-3 p-4 border-b border-border-default hover:bg-surface-subtle transition-colors"
          >
            <span className="tileicon shrink-0">
              <Lock className="w-4 h-4" />
            </span>
            <div className="grow min-w-0">
              <h3>Payment restrictions</h3>
              <p>
                {paymentLockedEnrollments ?? "—"} enrollments currently have
                payment restrictions.
              </p>
            </div>
            <span className="arrowlink shrink-0">
              View report <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </span>
          </Link>

          <div className="pad small muted py-4">
            Counts reflect real-time Academy operation and statement snapshots.
          </div>
        </section>

        {/* Minihero: Next Intake */}
        <section className="card minihero relative overflow-hidden">
          <span className="eyebrow">NEXT INTAKE</span>
          <div className="orb hidden md:grid">
            <Layers className="w-7 h-7" />
          </div>
          <h2 className="mt-3">
            Build the next
            <br />
            learning experience.
          </h2>
          <p className="mt-2 mb-5">
            Set up a cohort, choose its courses, and prepare for your next group
            of builders.
          </p>
          <Link href="/academy" className="btn primary">
            <Plus className="w-3.5 h-3.5" />
            <span>Create a cohort</span>
          </Link>
          <div className="lock mt-5 flex items-center gap-2 text-xs text-muted">
            <Video className="w-3.5 h-3.5 text-muted" />
            <span>Live classes. Practical work. Real outcomes.</span>
          </div>
        </section>
      </div>

      {/* Academy Cohorts Table */}
      <div className="card">
        <div className="cardhead between">
          <div>
            <h2>Academy at a glance</h2>
            <p className="muted small mt-1">
              Cohorts represented in the operational rollups.
            </p>
          </div>
          <Link href="/academy" className="arrowlink">
            Open Academy <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </Link>
        </div>

        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Cohort</th>
                <th>Status</th>
                <th>Capacity</th>
                <th>Timeline</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {cohorts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-muted">
                    No active cohorts found. Create a cohort to start enrolling
                    students.
                  </td>
                </tr>
              ) : (
                cohorts.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.name}</strong>
                      <small className="mono">{c.code}</small>
                    </td>
                    <td>
                      <span
                        className={`pill ${
                          c.status === "active"
                            ? "green"
                            : c.status === "draft"
                              ? "gold"
                              : "blue"
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td>{c.capacity} students</td>
                    <td>
                      {new Date(c.startsAt).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td>
                      <Link
                        href={`/academy/cohorts/${c.id}`}
                        className="btn quiet"
                      >
                        <span>View</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom 2-Column: Workforce & Quick Routes */}
      <div className="columns equal">
        <section className="card pad">
          <div className="between">
            <h2>Workforce relationships</h2>
            <Link href="/workforce" className="arrowlink">
              View directory <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </div>
          <div className="mt-5 space-y-3">
            {[
              {
                status: "active",
                pill: "green",
                count: staff.filter(
                  (x: { status: string }) => x.status === "active",
                ).length,
              },
              {
                status: "pending",
                pill: "gold",
                count: staff.filter(
                  (x: { status: string }) => x.status === "pending",
                ).length,
              },
              {
                status: "suspended",
                pill: "red",
                count: staff.filter(
                  (x: { status: string }) => x.status === "suspended",
                ).length,
              },
              {
                status: "ended",
                pill: "",
                count: staff.filter(
                  (x: { status: string }) => x.status === "ended",
                ).length,
              },
            ].map((s) => (
              <div
                key={s.status}
                className="between py-2 border-b border-border-default/50 last:border-0"
              >
                <span className={`pill ${s.pill} capitalize`}>{s.status}</span>
                <span className="mono font-semibold">{s.count} members</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card pad">
          <h2>Quick routes</h2>
          <p className="small muted mt-1">
            Move directly to the work you need.
          </p>
          <div className="mt-4">
            <Link href="/invitations" className="screenlink">
              <span>Invite an instructor or administrator</span>
              <ArrowRight className="w-3.5 h-3.5 text-muted" />
            </Link>
            <Link href="/workforce" className="screenlink">
              <span>Review staff relationships & access</span>
              <ArrowRight className="w-3.5 h-3.5 text-muted" />
            </Link>
            <Link href="/reports" className="screenlink">
              <span>Understand enrollment and learning activity</span>
              <ArrowRight className="w-3.5 h-3.5 text-muted" />
            </Link>
            <Link href="/academy/delivery" className="screenlink">
              <span>Coordinate live classes and schedules</span>
              <ArrowRight className="w-3.5 h-3.5 text-muted" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
