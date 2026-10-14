"use client";
import { CourseManagementActions } from "@/components/academy/course-management-actions";
import { Dialog } from "@/components/ui/dialog";
import { QueryState } from "@/components/ui/query-state";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  listCohorts,
  createCourse,
  publishCourse,
  getAcademyOverviewReport,
  type Cohort,
  type Course,
  type CreateCourseRequest,
} from "@/lib/api/academy";
import {
  listWorkforceMembers,
  type WorkforceMember,
} from "@/lib/api/workforce";
import { isKybernApiError } from "@/lib/errors";
import {
  BookOpen,
  Plus,
  Search,
  User,
  Users,
  Briefcase,
  FileText,
  Check,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  X,
  ExternalLink,
  Shield,
  Loader2,
  Calendar,
} from "lucide-react";

interface DisplayCourse {
  id: string;
  cohortId: string;
  cohortName: string;
  cohortCode: string;
  name: string;
  code: string;
  status: "draft" | "published" | "archived";
  leadInstructorUserId: string;
  activeEnrollments: number;
  upcomingSessions: number;
  completedSessions: number;
  curriculaInReview: number;
}

function formatMoney(amountMinor: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amountMinor / 100);
}

export default function CoursesManagementPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedCourseId, setSelectedCourseId] = React.useState<string | null>(
    null,
  );
  const [activeTab, setActiveTab] = React.useState<
    "overview" | "team" | "curriculum"
  >("overview");

  // Modals
  const [createModalOpen, setCreateModalOpen] = React.useState(false);
  const [modalError, setModalError] = React.useState<string | null>(null);

  // Form State
  const [cohortChoice, setTargetCohortId] = React.useState("");
  const [courseName, setCourseName] = React.useState("");
  const [courseCode, setCourseCode] = React.useState("");
  const [tuitionAmount, setTuitionAmount] = React.useState("350000");
  const [leadInstructorId, setLeadInstructorId] = React.useState("");
  const [courseDescription, setCourseDescription] = React.useState("");

  // Queries
  const {
    data: reportData,
    isLoading: reportLoading,
    error: reportError,
    refetch: retryReport,
  } = useQuery({
    queryKey: ["admin", "reports", "overview"],
    queryFn: async () => {
      const res = await getAcademyOverviewReport();
      return res.data;
    },
    enabled: isAuthenticated,
  });

  const { data: cohortsData } = useQuery({
    queryKey: ["admin", "cohorts"],
    queryFn: async () => {
      const res = await listCohorts();
      return res.data || [];
    },
    enabled: isAuthenticated,
  });

  const { data: workforceData } = useQuery({
    queryKey: ["workforce", "instructors"],
    queryFn: async () => {
      const res = await listWorkforceMembers({ limit: 100 });
      return res.data || [];
    },
    enabled: isAuthenticated,
  });

  const cohorts = cohortsData || [];
  const draftCohorts = cohorts.filter(
    (c) =>
      c.status === "draft" ||
      c.status === "accepting_applications" ||
      c.status === "applications_closed",
  );
  const workforce = (workforceData || []).filter(
    (member) =>
      member.status === "active" &&
      member.identity?.accessReady &&
      member.identity.roles.some((role) => role.key === "academy.instructor"),
  );
  const instructorName = (member: WorkforceMember) =>
    member.identity?.displayName ||
    [member.identity?.firstName, member.identity?.lastName]
      .filter(Boolean)
      .join(" ") ||
    member.identity?.email ||
    "Profile unavailable";

  // Transform report courses into DisplayCourses
  const courses: DisplayCourse[] = (reportData?.courses || []).map((rc) => ({
    id: rc.course.id,
    cohortId: rc.cohort.id,
    cohortName: rc.cohort.name,
    cohortCode: rc.cohort.code,
    name: rc.course.name,
    code: rc.course.code,
    status: rc.course.status,
    leadInstructorUserId: rc.course.leadInstructorUserId,
    activeEnrollments: rc.metrics.activeEnrollments,
    upcomingSessions: rc.metrics.upcomingSessions,
    completedSessions: rc.metrics.completedSessions,
    curriculaInReview: rc.metrics.curriculaInReview,
  }));

  const targetCohortId = draftCohorts.some((c) => c.id === cohortChoice)
    ? cohortChoice
    : (draftCohorts[0]?.id ?? "");

  // Create course mutation
  const createMutation = useMutation({
    mutationFn: async (payload: {
      cohortId: string;
      data: CreateCourseRequest;
    }) => {
      return await createCourse(payload.cohortId, payload.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["admin", "reports", "overview"],
      });
      queryClient.invalidateQueries({ queryKey: ["admin", "cohorts"] });
      setCreateModalOpen(false);
      resetForm();
    },
    onError: (err) => {
      setModalError(
        isKybernApiError(err)
          ? err.status === 400
            ? "Check the course code, tuition and instructor. The code must be lowercase with single hyphens, and the instructor must have completed account setup."
            : err.status === 409
              ? "The course code already exists in this cohort, or the cohort is no longer accepting course changes. Refresh and choose a unique code."
              : err.message
          : "We couldn’t create the course. Check your connection and try again.",
      );
    },
  });

  const resetForm = () => {
    setCourseName("");
    setCourseCode("");
    setTuitionAmount("350000");
    setLeadInstructorId("");
    setCourseDescription("");
    setModalError(null);
  };

  const handleCreateCourse = (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    if (!targetCohortId) {
      setModalError("Select a cohort that has not started teaching.");
      return;
    }
    if (!leadInstructorId) {
      setModalError("Please select a lead instructor.");
      return;
    }

    const normalizedCode = courseCode
      .trim()
      .replace(/[‐‑‒–—−]/g, "-")
      .toLowerCase();
    if (
      !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(normalizedCode) ||
      normalizedCode.length > 64
    ) {
      setModalError(
        "Course code: start with a letter and use lowercase letters, numbers and single hyphens. For example, ce-01-26.",
      );
      return;
    }
    if (!courseName.trim() || courseName.trim().length > 160) {
      setModalError("Course name must contain 1–160 characters.");
      return;
    }
    if (courseDescription.trim().length > 4000) {
      setModalError("Description must be at most 4,000 characters.");
      return;
    }
    const tuitionMinor = Math.round(Number(tuitionAmount) * 100);
    if (
      !Number.isFinite(Number(tuitionAmount)) ||
      !Number.isSafeInteger(tuitionMinor) ||
      tuitionMinor <= 0
    ) {
      setModalError(
        "Tuition must be a positive amount in naira, with no more than two decimal places.",
      );
      return;
    }
    if (
      !workforce.some((member) => member.identityUserId === leadInstructorId)
    ) {
      setModalError(
        "Select an active instructor who has completed first-login account setup.",
      );
      return;
    }
    setCourseCode(normalizedCode);
    createMutation.mutate({
      cohortId: targetCohortId,
      data: {
        code: normalizedCode,
        name: courseName.trim(),
        description: courseDescription.trim(),
        tuitionAmountMinor: tuitionMinor,
        leadInstructorUserId: leadInstructorId.trim(),
      },
    });
  };

  const filteredCourses = courses.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.cohortName.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const selectedCourse = courses.find((c) => c.id === selectedCourseId);

  // If a course is selected, show the Course Workspace view
  if (selectedCourse) {
    return (
      <div className="stack">
        <button
          type="button"
          className="btn quiet self-start"
          onClick={() => setSelectedCourseId(null)}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>&larr; All courses</span>
        </button>

        {/* Title */}
        <div className="between wrap pagehead">
          <div>
            <span className="eyebrow">
              ACADEMY &middot; {selectedCourse.cohortName}
            </span>
            <h1>{selectedCourse.name}</h1>
            <p>
              Course {selectedCourse.code} &middot; Live, instructor-led
              learning
            </p>
          </div>
          <Link
            href={`/academy/cohorts/${selectedCourse.cohortId}`}
            className="btn quiet"
          >
            <span>View cohort</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="card pad">
          <CourseManagementActions
            courseId={selectedCourse.id}
            cohortId={selectedCourse.cohortId}
          />
        </div>
        {/* Review Tabs */}
        <div className="tabbar">
          <button
            type="button"
            className={`tab ${activeTab === "overview" ? "active" : ""}`}
            onClick={() => setActiveTab("overview")}
          >
            Course overview
          </button>
          <button
            type="button"
            className={`tab ${activeTab === "team" ? "active" : ""}`}
            onClick={() => setActiveTab("team")}
          >
            Teaching team
          </button>
          <button
            type="button"
            className={`tab ${activeTab === "curriculum" ? "active" : ""}`}
            onClick={() => setActiveTab("curriculum")}
          >
            Curriculum & delivery
          </button>
        </div>

        {/* Tab 1: Course Overview */}
        {activeTab === "overview" && (
          <div className="stack">
            <div className="stats">
              <div className="card stat">
                <div className="between">
                  <span className="eyebrow">COURSE STATUS</span>
                  <Briefcase className="w-4 h-4 text-muted" />
                </div>
                <div className="value capitalize">{selectedCourse.status}</div>
                <div className="description">Publication state</div>
              </div>

              <div className="card stat">
                <div className="between">
                  <span className="eyebrow">ACTIVE LEARNERS</span>
                  <Users className="w-4 h-4 text-muted" />
                </div>
                <div className="value">{selectedCourse.activeEnrollments}</div>
                <div className="description">Enrolled in this intake</div>
              </div>

              <div className="card stat">
                <div className="between">
                  <span className="eyebrow">UPCOMING SESSIONS</span>
                  <Calendar className="w-4 h-4 text-muted" />
                </div>
                <div className="value">{selectedCourse.upcomingSessions}</div>
                <div className="description">Scheduled live classes</div>
              </div>

              <div className="card stat">
                <div className="between">
                  <span className="eyebrow">COMPLETED SESSIONS</span>
                  <BookOpen className="w-4 h-4 text-muted" />
                </div>
                <div className="value">{selectedCourse.completedSessions}</div>
                <div className="description">Delivered to learners</div>
              </div>
            </div>

            <div
              className="columns"
              style={{ gridTemplateColumns: "1.4fr 1fr" }}
            >
              <div className="card pad space-y-3">
                <h2>Administrative context</h2>
                <div className="grid grid-cols-2 gap-4 mt-3">
                  <div>
                    <span className="small muted block">Course code</span>
                    <b className="mono">{selectedCourse.code}</b>
                  </div>
                  <div>
                    <span className="small muted block">Cohort</span>
                    <b>
                      {selectedCourse.cohortName} ({selectedCourse.cohortCode})
                    </b>
                  </div>
                  <div>
                    <span className="small muted block">
                      Curricula in review
                    </span>
                    <b>{selectedCourse.curriculaInReview} versions</b>
                  </div>
                  <div>
                    <span className="small muted block">
                      Session attendance
                    </span>
                    <b>Live tracking</b>
                  </div>
                </div>
              </div>

              <div className="card pad space-y-3">
                <h2>Quick actions</h2>
                <div className="space-y-2">
                  <Link href="/academy/delivery" className="screenlink">
                    <span>Coordinate live class sessions</span>
                    <ArrowRight className="w-3.5 h-3.5 text-muted" />
                  </Link>
                  <Link href="/academy/curricula" className="screenlink">
                    <span>Review pending curriculum drafts</span>
                    <ArrowRight className="w-3.5 h-3.5 text-muted" />
                  </Link>
                  <Link
                    href={`/academy/cohorts/${selectedCourse.cohortId}`}
                    className="screenlink"
                  >
                    <span>Open parent cohort workspace</span>
                    <ArrowRight className="w-3.5 h-3.5 text-muted" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Teaching Team */}
        {activeTab === "team" && (
          <div className="card pad space-y-4">
            <h2>Assigned teaching staff</h2>
            <p className="small muted">
              Instructors with assigned teaching permissions and active
              responsibility for delivery.
            </p>
            <div className="space-y-2 mt-3">
              {(workforce || []).map((m) => (
                <div
                  key={m.id}
                  className="between p-3 rounded-control border border-border-default bg-surface-subtle"
                >
                  <div>
                    <b className="text-xs block">{instructorName(m)}</b>
                    <span className="mono text-xs text-muted">
                      {m.identity?.email} · {m.relationship}
                    </span>
                  </div>
                  <span className="pill green small text-[10px]">
                    {m.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Curriculum & Delivery */}
        {activeTab === "curriculum" && (
          <div className="card pad space-y-4">
            <h2>Curriculum & delivery review</h2>
            <p className="small muted">
              Manage syllabus progressions and navigate to the live session
              operations deck.
            </p>
            <div className="row gap-3 pt-2">
              <Link href="/academy/curricula" className="btn primary">
                <FileText className="w-3.5 h-3.5" />
                <span>Review curriculum versions</span>
              </Link>
              <Link href="/academy/delivery" className="btn">
                <Calendar className="w-3.5 h-3.5" />
                <span>Manage live class schedule</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Courses List View
  if (reportError)
    return (
      <QueryState
        loading={false}
        error={reportError}
        retry={() => void retryReport()}
      />
    );

  return (
    <div className="stack">
      {/* Page Header */}
      <div className="between wrap pagehead">
        <div>
          <span className="eyebrow">ACADEMY &middot; OPERATIONS</span>
          <h1>Courses & instructors.</h1>
          <p>
            Configure tuition rates, assign instructors, and review live
            delivery progression.
          </p>
        </div>
        <div className="row wrap gap-3">
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="btn primary"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create course</span>
          </button>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="card pad">
        <div className="between wrap gap-4">
          <div className="row wrap gap-2">
            <span className="small muted">
              {courses.length} courses across active and draft cohorts
            </span>
          </div>

          <div className="relative min-w-[240px]">
            <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              className="course-search-control w-full pl-8 pr-3 py-1.5 rounded-control border border-border-default bg-surface-field text-sm"
              placeholder="Search by course name, code, or cohort..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Courses Table */}
      <div className="card">
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Course</th>
                <th>Cohort</th>
                <th>Status</th>
                <th>Active Learners</th>
                <th>Upcoming Sessions</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {reportLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted">
                    <div className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading academy courses...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredCourses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted">
                    No Academy courses registered yet. Create a course under a
                    cohort that has not started teaching to start building your
                    curriculum.
                  </td>
                </tr>
              ) : (
                filteredCourses.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-surface-subtle/50 transition-colors"
                  >
                    <td>
                      <strong>{c.name}</strong>
                      <small className="mono block text-muted">{c.code}</small>
                    </td>
                    <td>
                      <div>{c.cohortName}</div>
                      <small className="mono text-muted">{c.cohortCode}</small>
                    </td>
                    <td>
                      <span
                        className={`pill ${
                          c.status === "published"
                            ? "green"
                            : c.status === "draft"
                              ? "gold"
                              : "blue"
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td>
                      <span className="mono">
                        {c.activeEnrollments} students
                      </span>
                    </td>
                    <td>
                      <span className="small text-muted">
                        {c.upcomingSessions} scheduled
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => setSelectedCourseId(c.id)}
                        className="btn quiet"
                      >
                        <span>Workspace</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Create Course */}
      {createModalOpen && (
        <Dialog
          open={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
          title="Create course"
          busy={createMutation.isPending}
        >
          {modalError && (
            <div className="banner error text-xs flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          <form onSubmit={handleCreateCourse} className="space-y-4 text-sm">
            <div>
              <label className="small muted block mb-1">
                Target cohort <span className="text-red">*</span>
              </label>
              <p className="small muted mb-2">
                Courses can be added while a cohort is in planning or
                admissions.
              </p>
              {draftCohorts.length === 0 ? (
                <div className="p-3 rounded-control bg-surface-subtle border border-border-default text-xs text-muted">
                  No cohorts are available for new courses. Select a cohort that
                  has not started teaching in Academy Cohorts.
                </div>
              ) : (
                <select
                  className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                  value={targetCohortId}
                  onChange={(e) => setTargetCohortId(e.target.value)}
                  required
                >
                  {draftCohorts.map((dc) => (
                    <option key={dc.id} value={dc.id}>
                      {dc.name} ({dc.code})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="small muted block mb-1">
                Course name <span className="text-red">*</span>
              </label>
              <input
                type="text"
                className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                placeholder="e.g. Cloud & DevOps Engineering"
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="small muted block mb-1">
                  Course code <span className="text-red">*</span>
                </label>
                <input
                  type="text"
                  className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm mono uppercase"
                  placeholder="e.g. CDE-26-01"
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  onBlur={() =>
                    setCourseCode(
                      courseCode
                        .trim()
                        .replace(/[‐‑‒–—−]/g, "-")
                        .toLowerCase(),
                    )
                  }
                  maxLength={64}
                  aria-describedby="course-code-hint"
                  required
                />
                <p id="course-code-hint" className="small muted mt-1">
                  Saved in lowercase, for example ce-01-26. Letters, numbers and
                  single hyphens only.
                </p>
              </div>
              <div>
                <label className="small muted block mb-1">
                  Tuition (NGN) <span className="text-red">*</span>
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                  placeholder="e.g. 350000"
                  value={tuitionAmount}
                  onChange={(e) => setTuitionAmount(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <label className="small muted block mb-1">
                Lead instructor <span className="text-red">*</span>
              </label>
              <select
                className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                value={leadInstructorId}
                onChange={(e) => setLeadInstructorId(e.target.value)}
                required
              >
                <option value="">— Select lead instructor —</option>
                {(workforce || []).map((m) => (
                  <option key={m.id} value={m.identityUserId}>
                    {instructorName(m)}
                    {m.identity?.email && instructorName(m) !== m.identity.email
                      ? ` · ${m.identity.email}`
                      : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="small muted block mb-1">Description</label>
              <textarea
                rows={3}
                className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                placeholder="Course learning goals and practical focus..."
                value={courseDescription}
                onChange={(e) => setCourseDescription(e.target.value)}
              />
            </div>

            <div className="between pt-3 border-t border-border-default">
              <button
                type="button"
                className="btn"
                onClick={() => setCreateModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending || draftCohorts.length === 0}
                className="btn primary"
              >
                {createMutation.isPending ? "Creating..." : "Create course"}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}
