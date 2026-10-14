"use client";
import { CourseManagementActions } from "@/components/academy/course-management-actions";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  listCohorts,
  openCohortApplications,
  closeCohortApplications,
  startCohort,
  updateCohortSchedule,
  listCohortCourses,
  createCourse,
  publishCourse,
  createCurriculum,
  listCourseCurricula,
  createQAEnrollment,
  getCurriculumContent,
  replaceCurriculumContent,
  submitCurriculum,
  reviewCurriculum,
  listWorkforceMembers,
  type Cohort,
  type Course,
  type CreateCourseRequest,
  type CurriculumVersion,
  type CurriculumContent,
  type WorkforceMember,
} from "@/lib/api/academy";
import { listInstructorAssignments } from "@/lib/api/instructors";
import { AcademyNav } from "@/components/academy/academy-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  GraduationCap,
  ArrowLeft,
  Plus,
  BookOpen,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Clock,
  DoorOpen,
  Send,
  Check,
  X,
  Layers,
  Sparkles,
  ExternalLink,
  ChevronRight,
} from "lucide-react";
import { isKybernApiError } from "@/lib/errors";

export default function CohortDetailPage() {
  const router = useRouter();
  const params = useParams();
  const cohortId = (params?.cohortId as string) || "";
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [scheduleOpen, setScheduleOpen] = React.useState(false);
  const scheduleMutation = useMutation({
    mutationFn: (data: Parameters<typeof updateCohortSchedule>[1]) =>
      updateCohortSchedule(cohortId, data),
    onSuccess: () => {
      setScheduleOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["academy"] });
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
  });

  // Create course modal state
  const [isCourseModalOpen, setIsCourseModalOpen] = React.useState(false);
  const [courseError, setCourseError] = React.useState<string | null>(null);
  const [courseCode, setCourseCode] = React.useState("");
  const [courseName, setCourseName] = React.useState("");
  const [courseDesc, setCourseDesc] = React.useState("");
  const [tuitionNaira, setTuitionNaira] = React.useState(150000);
  const [leadInstructorId, setLeadInstructorId] = React.useState("");

  // Curriculum management modal state
  const [selectedCourseForCurriculum, setSelectedCourseForCurriculum] =
    React.useState<Course | null>(null);
  const [activeCurriculumVersion, setActiveCurriculumVersion] =
    React.useState<CurriculumVersion | null>(null);
  const [curriculumWeeks, setCurriculumWeeks] = React.useState<
    {
      title: string;
      summary?: string;
      materials?: {
        kind: "link" | "document" | "video" | "repository";
        title: string;
        url: string;
        description?: string;
      }[];
    }[]
  >([]);
  const [qaCourse, setQaCourse] = React.useState<Course | null>(null);
  const [qaUserId, setQaUserId] = React.useState("");
  const qaEnrollment = useMutation({
    mutationFn: () =>
      createQAEnrollment(qaCourse!.id, { userId: qaUserId.trim() }),
  });
  const curriculumDiscovery = useMutation({
    mutationFn: (courseId: string) => listCourseCurricula(courseId),
    onSuccess: async (res) => {
      const version = res.data[0] || null;
      setActiveCurriculumVersion(version);
      setCurriculumWeeks([]);
      if (version && version.status !== "draft") {
        try {
          const content = await getCurriculumContent(version.id);
          setCurriculumWeeks(
            content.data.weeks.map((week) => ({
              title: week.title,
              summary: week.summary,
              materials: week.materials.map((material) => ({
                kind: material.kind,
                title: material.title,
                url: material.url,
                description: material.description,
              })),
            })),
          );
        } catch (err) {
          setCurriculumModalMsg(
            err instanceof Error
              ? err.message
              : "Unable to load curriculum content.",
          );
        }
      }
    },
    onError: (err) => setCurriculumModalMsg(err.message),
  });
  const [curriculumFeedback, setCurriculumFeedback] = React.useState("");
  const [curriculumModalMsg, setCurriculumModalMsg] = React.useState<
    string | null
  >(null);

  React.useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push("/login?redirect=/academy");
    }
  }, [authLoading, isAuthenticated, router]);

  // Query cohorts to find current cohort details
  const {
    data: cohortsData,
    isLoading: cohortsLoading,
    error: cohortReadError,
  } = useQuery({
    queryKey: ["academy", "cohorts"],
    queryFn: async () => {
      const res = await listCohorts();
      return res.data || [];
    },
    enabled: isAuthenticated,
  });

  const cohort: Cohort | undefined = React.useMemo(() => {
    return cohortsData?.find((c) => c.id === cohortId);
  }, [cohortsData, cohortId]);

  // Query courses in this cohort
  const {
    data: coursesData,
    isLoading: coursesLoading,
    error: courseReadError,
  } = useQuery({
    queryKey: ["academy", "cohort", cohortId, "courses"],
    queryFn: async () => {
      const res = await listCohortCourses(cohortId);
      return res.data || [];
    },
    enabled: isAuthenticated && Boolean(cohortId),
  });

  // Query workforce members for instructor assignment
  const {
    data: workforceData,
    isLoading: workforceLoading,
    error: workforceError,
    refetch: refetchWorkforce,
  } = useQuery({
    queryKey: ["workforce", "cohort-instructors"],
    queryFn: async () => {
      const members: WorkforceMember[] = [];
      let offset = 0;
      while (true) {
        const page = await listWorkforceMembers({
          limit: 100,
          offset,
          status: "active",
        });
        members.push(...page.data);
        offset += page.data.length;
        if (page.data.length === 0 || offset >= page.meta.total) break;
      }
      return members;
    },
    enabled: isAuthenticated,
  });

  const eligibleInstructors = (workforceData || []).filter(
    (member) =>
      member.status === "active" &&
      member.identity?.accessReady &&
      member.identity.roles.some((role) => role.key === "academy.instructor") &&
      Boolean(member.identity.email),
  );
  const instructorName = (member: WorkforceMember) =>
    member.identity?.displayName ||
    [member.identity?.firstName, member.identity?.lastName]
      .filter(Boolean)
      .join(" ") ||
    member.identity?.email ||
    "Profile unavailable";

  const { data: instructorAssignments, isLoading: leadNamesLoading } = useQuery(
    {
      queryKey: [
        "academy",
        "cohort-lead-names",
        cohortId,
        workforceData?.map((member) => member.identityUserId),
      ],
      enabled: isAuthenticated && Boolean(workforceData),
      queryFn: async () => {
        const names: Record<string, string> = {};
        await Promise.all(
          (workforceData || [])
            .filter((member) =>
              member.identity?.roles.some(
                (role) => role.key === "academy.instructor",
              ),
            )
            .map(async (member) => {
              let offset = 0;
              let more = true;
              while (more) {
                const page = await listInstructorAssignments(
                  member.identityUserId,
                  offset,
                );
                for (const assignment of page.data) {
                  if (assignment.courseId && !assignment.revokedAt)
                    names[assignment.id] = instructorName(member);
                }
                offset += page.data.length;
                more = page.data.length > 0 && offset < page.meta.total;
              }
            }),
        );
        return names;
      },
    },
  );
  const canCreateCourse =
    cohort?.status === "draft" ||
    cohort?.status === "accepting_applications" ||
    cohort?.status === "applications_closed";

  // Open Applications Mutation
  const openAppsMutation = useMutation({
    mutationFn: async () => {
      return await openCohortApplications(cohortId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academy"] });
      queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
  });

  const lifecycleMutation = useMutation({
    mutationFn: (action: "close" | "start") =>
      action === "close"
        ? closeCohortApplications(cohortId)
        : startCohort(cohortId),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["academy", "cohorts"] }),
  });

  // Create Course Mutation
  const createCourseMutation = useMutation({
    mutationFn: async (payload: CreateCourseRequest) => {
      return await createCourse(cohortId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["academy", "cohort", cohortId, "courses"],
      });
      setIsCourseModalOpen(false);
      resetCourseForm();
    },
    onError: (err) => {
      setCourseError(
        isKybernApiError(err)
          ? err.status === 409
            ? "The course code may already exist, or this cohort no longer allows course setup. Refresh and check the cohort status."
            : err.status === 400
              ? "Check the course code, tuition and selected instructor."
              : err.message
          : "We couldn’t create the course. Check your connection and try again.",
      );
    },
  });

  // Create Curriculum Draft Mutation
  const createCurriculumMutation = useMutation({
    mutationFn: async (courseId: string) => {
      return await createCurriculum(courseId);
    },
    onSuccess: (res) => {
      setActiveCurriculumVersion(res.data);
      setCurriculumModalMsg(
        "Draft curriculum version initialized successfully.",
      );
    },
    onError: (err) => {
      setCurriculumModalMsg(
        isKybernApiError(err)
          ? err.message
          : "Failed to create curriculum draft.",
      );
    },
  });

  // Save Curriculum Content Mutation
  const saveContentMutation = useMutation({
    mutationFn: async ({
      versionId,
      expectedUpdatedAt,
    }: {
      versionId: string;
      expectedUpdatedAt: string;
    }) => {
      return await replaceCurriculumContent(versionId, {
        expectedUpdatedAt,
        weeks: curriculumWeeks,
      });
    },
    onSuccess: (res) => {
      setCurriculumModalMsg("Curriculum content updated successfully.");
      if (activeCurriculumVersion) {
        setActiveCurriculumVersion(res.data.version);
      }
    },
    onError: (err) => {
      setCurriculumModalMsg(
        isKybernApiError(err)
          ? err.message
          : "Failed to update curriculum content.",
      );
    },
  });

  // Submit Curriculum for Review Mutation
  const submitCurriculumMutation = useMutation({
    mutationFn: async (versionId: string) => {
      return await submitCurriculum(versionId);
    },
    onSuccess: (res) => {
      setActiveCurriculumVersion(res.data);
      setCurriculumModalMsg("Curriculum submitted for administrative review.");
    },
    onError: (err) => {
      setCurriculumModalMsg(
        isKybernApiError(err) ? err.message : "Failed to submit curriculum.",
      );
    },
  });

  // Review Curriculum Mutation (Approve or Request Changes)
  const reviewCurriculumMutation = useMutation({
    mutationFn: async ({
      versionId,
      decision,
      feedback,
    }: {
      versionId: string;
      decision: "approved" | "changes_requested";
      feedback?: string;
    }) => {
      return await reviewCurriculum(versionId, { decision, feedback });
    },
    onSuccess: (res) => {
      if (activeCurriculumVersion) {
        setActiveCurriculumVersion(res.data.version);
      }
      setCurriculumModalMsg(
        `Curriculum review completed: status is now ${res.data.review.decision}.`,
      );
      queryClient.invalidateQueries({
        queryKey: ["academy", "cohort", cohortId, "courses"],
      });
    },
    onError: (err) => {
      setCurriculumModalMsg(
        isKybernApiError(err) ? err.message : "Curriculum review failed.",
      );
    },
  });

  // Publish Course Mutation
  const publishCourseMutation = useMutation({
    mutationFn: async ({
      courseId,
      curriculumVersionId,
    }: {
      courseId: string;
      curriculumVersionId: string;
    }) => {
      return await publishCourse(courseId, { curriculumVersionId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["academy", "cohort", cohortId, "courses"],
      });
      queryClient.invalidateQueries({ queryKey: ["academy"] });
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      setSelectedCourseForCurriculum(null);
    },
    onError: (err) => {
      alert(isKybernApiError(err) ? err.message : "Failed to publish course.");
    },
  });

  function resetCourseForm() {
    setCourseCode("");
    setCourseName("");
    setCourseDesc("");
    setTuitionNaira(150000);
    setLeadInstructorId("");
    setCourseError(null);
  }

  function handleCreateCourseSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canCreateCourse) {
      setCourseError(
        "Courses can be added while the cohort is Draft or Accepting Applications.",
      );
      return;
    }
    if (!courseCode.trim() || !courseName.trim() || !leadInstructorId.trim()) {
      setCourseError(
        "Enter the course code and name, and select a lead instructor.",
      );
      return;
    }

    if (
      !eligibleInstructors.some(
        (member) => member.identityUserId === leadInstructorId,
      )
    ) {
      setCourseError(
        "Select an active instructor who has completed account setup.",
      );
      return;
    }

    if (
      !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(
        courseCode
          .trim()
          .replace(/[‐‑‒–—−]/g, "-")
          .toLowerCase(),
      )
    ) {
      setCourseError(
        "Use letters, numbers and single hyphens for the course code.",
      );
      return;
    }

    createCourseMutation.mutate({
      code: courseCode
        .trim()
        .replace(/[‐‑‒–—−]/g, "-")
        .toLowerCase(),
      name: courseName.trim(),
      description: courseDesc.trim(),
      leadInstructorUserId: leadInstructorId.trim(),
      tuitionAmountMinor: Math.round(tuitionNaira * 100),
    });
  }

  const hasPublishedCourse = coursesData?.some((c) => c.status === "published");

  return (
    <div className="cohort-workspace flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <AcademyNav />

      {/* Back button and Cohort Header */}
      <div className="flex flex-col gap-4 pb-6 border-b border-border-default">
        <Link
          href="/academy"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-muted hover:text-text-primary transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to All Cohorts</span>
        </Link>

        {cohortsLoading ? (
          <div className="text-sm text-text-muted">
            Loading cohort header...
          </div>
        ) : !cohort ? (
          <div className="p-4 rounded-control bg-status-danger/10 text-status-danger text-sm">
            Cohort not found.
          </div>
        ) : (
          <div className="cohort-heading">
            <div>
              <div className="cohort-title-block">
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-full bg-surface-subtle text-action-primary border border-border-default">
                  {cohort.code}
                </span>
                <h1 className="text-2xl font-bold tracking-tight text-text-primary">
                  {cohort.name}
                </h1>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider ${
                    cohort.status === "accepting_applications"
                      ? "bg-status-success/15 text-status-success border border-status-success/30"
                      : cohort.status === "active"
                        ? "bg-status-info/15 text-status-info border border-status-info/30"
                        : cohort.status === "completed"
                          ? "bg-text-muted/15 text-text-muted border border-border-default"
                          : "bg-status-warning/15 text-status-warning border border-status-warning/30"
                  }`}
                >
                  {cohort.status.replace("_", " ")}
                </span>
              </div>
              <p className="text-sm text-text-muted mt-1 max-w-3xl">
                {cohort.description}
              </p>
            </div>

            <div className="cohort-actions">
              {cohort.status === "draft" && coursesData?.length === 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    scheduleMutation.reset();
                    setScheduleOpen(true);
                  }}
                >
                  Edit schedule
                </Button>
              )}
              {cohort.status === "draft" && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => openAppsMutation.mutate()}
                  disabled={openAppsMutation.isPending || !hasPublishedCourse}
                  className="gap-2"
                  title={
                    !hasPublishedCourse
                      ? "Must publish at least one course before opening applications"
                      : undefined
                  }
                >
                  <DoorOpen className="h-4 w-4 text-action-primary" />
                  <span>Open all course applications</span>
                </Button>
              )}
              {cohort.status === "accepting_applications" && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => lifecycleMutation.mutate("close")}
                  disabled={lifecycleMutation.isPending}
                >
                  Close applications
                </Button>
              )}
              {cohort.status === "applications_closed" && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => lifecycleMutation.mutate("start")}
                  disabled={lifecycleMutation.isPending}
                >
                  Start cohort
                </Button>
              )}
              {lifecycleMutation.isError && (
                <p role="alert" className="text-sm text-status-danger">
                  {lifecycleMutation.error.message}
                </p>
              )}
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  resetCourseForm();
                  setIsCourseModalOpen(true);
                }}
                disabled={!canCreateCourse}
                className="gap-2"
              >
                <Plus className="h-4 w-4" />
                <span>Create Course</span>
              </Button>
            </div>
          </div>
        )}
      </div>

      {(cohortReadError || courseReadError) && (
        <p
          role="alert"
          className="rounded-card border border-status-danger/30 p-4 text-status-danger"
        >
          {(cohortReadError || courseReadError)?.message}
        </p>
      )}
      {cohort && (
        <div className="cohort-guidance" role="status">
          <div>
            <strong>
              {canCreateCourse
                ? "Course setup is open"
                : "Course setup is closed"}
            </strong>
            <p>
              {canCreateCourse
                ? "Add courses while this cohort is in planning or admissions. Each course needs an approved curriculum before publication."
                : "This cohort has moved beyond admissions. New courses can be added to a cohort that has not started teaching."}
            </p>
          </div>
          {cohort.status === "draft" && (
            <p>
              Published courses become publicly visible when you open
              applications and the application window begins.
            </p>
          )}
        </div>
      )}
      {/* Cohort Schedule Overview */}
      {cohort && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-card border border-border-default bg-surface-raised text-xs">
          <div>
            <span className="text-text-muted block">Applications Open</span>
            <span className="font-semibold text-text-primary">
              {new Date(cohort.applicationsOpenAt).toLocaleDateString()}
            </span>
          </div>
          <div>
            <span className="text-text-muted block">Applications Close</span>
            <span className="font-semibold text-text-primary">
              {new Date(cohort.applicationsCloseAt).toLocaleDateString()}
            </span>
          </div>
          <div>
            <span className="text-text-muted block">Term Starts</span>
            <span className="font-semibold text-text-primary">
              {new Date(cohort.startsAt).toLocaleDateString()}
            </span>
          </div>
          <div>
            <span className="text-text-muted block">
              Term Ends / Graduation
            </span>
            <span className="font-semibold text-text-primary">
              {new Date(cohort.endsAt).toLocaleDateString()}
            </span>
          </div>
        </div>
      )}

      {/* Course List & Curriculum Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-text-primary flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-action-primary" />
              <span>Courses in this Cohort ({coursesData?.length || 0})</span>
            </h2>
            <p className="text-xs text-text-muted mt-0.5">
              Draft courses must have an approved curriculum before being
              published.
            </p>
          </div>
        </div>

        {coursesLoading ? (
          <div className="p-12 text-center text-sm text-text-muted rounded-card border border-border-default bg-surface-raised">
            Loading courses...
          </div>
        ) : !coursesData || coursesData.length === 0 ? (
          <div className="p-12 text-center space-y-3 rounded-card border border-border-dashed border-border-default bg-surface-raised">
            <BookOpen className="h-10 w-10 text-text-muted mx-auto opacity-50" />
            <p className="text-sm text-text-muted">
              No courses created for this cohort yet.
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                resetCourseForm();
                setIsCourseModalOpen(true);
              }}
              disabled={!canCreateCourse}
            >
              Add First Course
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {coursesData.map((course) => {
              const isPublished = course.status === "published";
              return (
                <div
                  key={course.id}
                  className="cohort-course-card rounded-card border border-border-default bg-surface-raised p-5 shadow-xs"
                >
                  <div className="cohort-course-content space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-surface-subtle text-action-primary border border-border-default">
                        {course.code}
                      </span>
                      <h3 className="text-base font-bold text-text-primary">
                        {course.name}
                      </h3>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider ${
                          isPublished
                            ? "bg-status-success/15 text-status-success border border-status-success/30"
                            : "bg-status-warning/15 text-status-warning border border-status-warning/30"
                        }`}
                      >
                        {course.status}
                      </span>
                    </div>
                    <p className="text-xs text-text-muted">
                      {course.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
                      <span className="text-text-muted">
                        Tuition:{" "}
                        <strong className="text-text-primary">
                          ₦{(course.tuitionAmountMinor / 100).toLocaleString()}
                        </strong>
                      </span>
                      <span className="text-text-muted">
                        Lead instructor:{" "}
                        <Link
                          href="/academy/instructors"
                          className="text-text-primary underline underline-offset-4"
                        >
                          {instructorAssignments?.[
                            course.leadInstructorAssignmentId
                          ] ||
                            (leadNamesLoading
                              ? "Loading instructor…"
                              : "View in instructor directory")}
                        </Link>
                      </span>
                      {course.publishedCurriculumVersionId && (
                        <span className="text-status-success font-medium flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Curriculum Live</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <CourseManagementActions
                    courseId={course.id}
                    cohortId={course.cohortId}
                  />
                  {/* Actions for this course */}
                  <div className="cohort-course-actions">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setSelectedCourseForCurriculum(course);
                        setCurriculumModalMsg(null);
                        setActiveCurriculumVersion(null);
                        curriculumDiscovery.mutate(course.id);
                      }}
                      className="gap-1.5"
                    >
                      <Layers className="h-3.5 w-3.5 text-action-primary" />
                      <span>Curriculum & Review</span>
                    </Button>

                    {cohort?.code.startsWith("qa-") &&
                      cohort.status === "active" &&
                      isPublished && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setQaCourse(course);
                            setQaUserId("");
                            qaEnrollment.reset();
                          }}
                        >
                          Add QA learner
                        </Button>
                      )}
                    <Link
                      href={`/reports/courses/${course.id}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-control text-xs font-semibold text-text-muted hover:text-text-primary hover:bg-surface-subtle transition-colors"
                      title="View course operational reports and student rosters"
                    >
                      <span>Reports</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {scheduleOpen && cohort && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="cohort-schedule-title"
            className="w-full max-w-lg space-y-4 rounded-card border border-border-default bg-surface-raised p-6"
            onSubmit={(event) => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              const date = (name: string) =>
                new Date(String(fields.get(name))).toISOString();
              scheduleMutation.mutate({
                expectedUpdatedAt: cohort.updatedAt,
                applicationsOpenAt: date("applicationsOpenAt"),
                applicationsCloseAt: date("applicationsCloseAt"),
                startsAt: date("startsAt"),
                endsAt: date("endsAt"),
              });
            }}
          >
            <h2 id="cohort-schedule-title" className="text-lg font-bold">
              Edit draft cohort schedule
            </h2>
            <p className="text-sm text-text-muted">
              Available before courses are created. Applications must close
              before teaching starts.
            </p>
            {(
              [
                [
                  "applicationsOpenAt",
                  "Applications open",
                  cohort.applicationsOpenAt,
                ],
                [
                  "applicationsCloseAt",
                  "Applications close",
                  cohort.applicationsCloseAt,
                ],
                ["startsAt", "Teaching starts", cohort.startsAt],
                ["endsAt", "Teaching ends", cohort.endsAt],
              ] as const
            ).map(([name, label, value]) => {
              const local = new Date(value);
              const inputValue = new Date(
                local.getTime() - local.getTimezoneOffset() * 60000,
              )
                .toISOString()
                .slice(0, 16);
              return (
                <label key={name} className="block text-sm">
                  {label}
                  <Input
                    type="datetime-local"
                    name={name}
                    required
                    defaultValue={inputValue}
                  />
                </label>
              );
            })}
            {scheduleMutation.isError && (
              <p role="alert" className="text-status-danger text-sm">
                {scheduleMutation.error.message}
              </p>
            )}
            <div className="flex gap-3">
              <Button type="submit" disabled={scheduleMutation.isPending}>
                Save schedule
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setScheduleOpen(false)}
              >
                Cancel
              </Button>
            </div>
          </form>
        </div>
      )}

      {qaCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="qa-enrollment-title"
            className="w-full max-w-lg space-y-4 rounded-card border border-border-default bg-surface-raised p-6"
          >
            <h2 id="qa-enrollment-title" className="text-lg font-bold">
              Add a QA learner
            </h2>
            <p className="text-sm text-text-muted">
              Development test enrollment for {qaCourse.name}. Requires the
              server QA fixture flag. Creates no charge or receipt.
            </p>
            <label className="block text-sm">
              Existing learner user ID
              <Input
                value={qaUserId}
                onChange={(e) => setQaUserId(e.target.value)}
              />
            </label>
            {qaEnrollment.isError && (
              <p role="alert" className="text-status-danger text-sm">
                {qaEnrollment.error.message}
              </p>
            )}
            {qaEnrollment.isSuccess && (
              <p role="status" className="text-status-success text-sm">
                QA enrollment is active.
              </p>
            )}
            <div className="flex gap-3">
              <Button
                disabled={!qaUserId.trim() || qaEnrollment.isPending}
                onClick={() => qaEnrollment.mutate()}
              >
                Create QA enrollment
              </Button>
              <Button variant="secondary" onClick={() => setQaCourse(null)}>
                Close
              </Button>
            </div>
          </section>
        </div>
      )}

      {/* Create Course Modal */}
      {isCourseModalOpen && canCreateCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-card border border-border-default bg-surface-raised p-6 shadow-lg space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-border-default">
              <div className="flex items-center gap-2.5">
                <BookOpen className="h-5 w-5 text-action-primary" />
                <h3 className="text-base font-bold text-text-primary">
                  Create Course in Cohort
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCourseModalOpen(false)}
                className="text-text-muted hover:text-text-primary text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            {courseError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-control border border-status-danger/20 bg-status-danger/10 text-xs text-status-danger"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{courseError}</span>
              </div>
            )}

            <form onSubmit={handleCreateCourseSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1.5">
                    Course Code *
                  </label>
                  <Input
                    placeholder="e.g. swe-101"
                    value={courseCode}
                    onChange={(e) => setCourseCode(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1.5">
                    Tuition (₦ NGN) *
                  </label>
                  <Input
                    type="number"
                    min="1000"
                    step="1000"
                    placeholder="150000"
                    value={tuitionNaira}
                    onChange={(e) => setTuitionNaira(Number(e.target.value))}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1.5">
                  Course Name *
                </label>
                <Input
                  placeholder="e.g. Core Systems Engineering Immersion"
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1.5">
                  Description
                </label>
                <textarea
                  className="w-full rounded-control border border-border-default bg-surface-base px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-action-primary/20 min-h-[80px]"
                  placeholder="Comprehensive technical curriculum covering Go runtime, PostgreSQL indexing, and distributed messaging..."
                  value={courseDesc}
                  onChange={(e) => setCourseDesc(e.target.value)}
                />
              </div>

              <div>
                <label
                  htmlFor="cohort-lead-instructor"
                  className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1.5"
                >
                  Lead instructor *
                </label>
                <select
                  id="cohort-lead-instructor"
                  className="w-full rounded-control border border-border-default bg-surface-base px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-action-primary/20 disabled:opacity-60"
                  value={leadInstructorId}
                  onChange={(e) => setLeadInstructorId(e.target.value)}
                  disabled={
                    workforceLoading ||
                    Boolean(workforceError) ||
                    eligibleInstructors.length === 0
                  }
                  required
                >
                  <option value="">
                    {workforceLoading
                      ? "Loading instructors…"
                      : "Select a lead instructor"}
                  </option>
                  {eligibleInstructors.map((member) => (
                    <option key={member.id} value={member.identityUserId}>
                      {instructorName(member)}
                      {member.identity?.email &&
                      instructorName(member) !== member.identity.email
                        ? ` — ${member.identity.email}`
                        : ""}
                    </option>
                  ))}
                </select>
                {workforceError ? (
                  <div
                    role="alert"
                    className="mt-2 space-y-2 text-sm text-text-muted"
                  >
                    <p>
                      We couldn’t load the instructor directory. Check your
                      staff access or try again.
                    </p>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => void refetchWorkforce()}
                    >
                      Try again
                    </Button>
                  </div>
                ) : !workforceLoading && eligibleInstructors.length === 0 ? (
                  <p className="mt-2 text-sm text-text-muted">
                    No eligible instructors available.{" "}
                    <Link
                      href="/academy/instructors"
                      className="underline underline-offset-4"
                    >
                      Manage instructors
                    </Link>{" "}
                    to invite an instructor or complete their account setup.
                  </p>
                ) : (
                  <p className="mt-2 text-xs text-text-muted">
                    Active instructors who have completed account setup. Names
                    and email addresses identify each person.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-border-default">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setIsCourseModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={
                    !canCreateCourse ||
                    createCourseMutation.isPending ||
                    workforceLoading ||
                    Boolean(workforceError) ||
                    !eligibleInstructors.some(
                      (member) => member.identityUserId === leadInstructorId,
                    )
                  }
                >
                  {createCourseMutation.isPending
                    ? "Creating..."
                    : "Create Course"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Curriculum Review & Content Drawer / Modal */}
      {selectedCourseForCurriculum && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-3xl rounded-card border border-border-default bg-surface-raised p-6 shadow-xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-border-default">
              <div>
                <span className="font-mono text-xs text-action-primary font-bold">
                  {selectedCourseForCurriculum.code}
                </span>
                <h3 className="text-lg font-bold text-text-primary">
                  Curriculum Management & Review
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCourseForCurriculum(null)}
                className="text-text-muted hover:text-text-primary text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            {curriculumModalMsg && (
              <div
                role="status"
                className="p-3 rounded-control border border-action-primary/20 bg-action-primary/10 text-xs text-action-primary"
              >
                {curriculumModalMsg}
              </div>
            )}

            {/* Version Status Overview */}
            {curriculumDiscovery.isPending ? (
              <p role="status">Loading curriculum versions…</p>
            ) : !activeCurriculumVersion ? (
              <div className="p-8 text-center space-y-3 rounded-card border border-border-dashed border-border-default bg-surface-base">
                <Layers className="h-8 w-8 text-text-muted mx-auto opacity-50" />
                <p className="text-sm text-text-muted">
                  No active curriculum draft found for this course.
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    createCurriculumMutation.mutate(
                      selectedCourseForCurriculum.id,
                    )
                  }
                  disabled={createCurriculumMutation.isPending}
                  className="gap-2"
                >
                  <Plus className="h-4 w-4" />
                  <span>
                    {createCurriculumMutation.isPending
                      ? "Initializing..."
                      : "Initialize Draft Curriculum Version"}
                  </span>
                </Button>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-card bg-surface-base border border-border-default text-xs">
                  <div>
                    <span className="text-text-muted block">Version</span>
                    <span className="font-mono font-bold text-text-primary">
                      v{activeCurriculumVersion.versionNumber} (
                      {activeCurriculumVersion.id})
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Status</span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full font-semibold uppercase tracking-wider text-[11px] ${
                        activeCurriculumVersion.status === "approved"
                          ? "bg-status-success/15 text-status-success border border-status-success/30"
                          : activeCurriculumVersion.status === "in_review"
                            ? "bg-status-info/15 text-status-info border border-status-info/30"
                            : "bg-status-warning/15 text-status-warning border border-status-warning/30"
                      }`}
                    >
                      {activeCurriculumVersion.status}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Last Updated</span>
                    <span className="font-medium text-text-primary">
                      {new Date(
                        activeCurriculumVersion.updatedAt,
                      ).toLocaleTimeString()}
                    </span>
                  </div>
                </div>

                {/* Weeks & Materials Editor */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-text-primary">
                      Curriculum Schedule & Learning Materials (
                      {curriculumWeeks.length} weeks)
                    </h4>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setCurriculumWeeks([
                          ...curriculumWeeks,
                          {
                            title: `Week ${curriculumWeeks.length + 1}: Applied Engineering Module`,
                            summary:
                              "Core deliverables, hands-on lab, and review session.",
                            materials: [
                              {
                                kind: "document",
                                title: "Weekly Reading & Problem Specification",
                                url: "https://docs.kybernnexus.com/academy/spec",
                              },
                            ],
                          },
                        ]);
                      }}
                      className="gap-1.5"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Week</span>
                    </Button>
                  </div>

                  <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                    {curriculumWeeks.map((week, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-card border border-border-default bg-surface-base space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <input
                            type="text"
                            value={week.title}
                            onChange={(e) => {
                              const updated = [...curriculumWeeks];
                              updated[idx].title = e.target.value;
                              setCurriculumWeeks(updated);
                            }}
                            className="font-bold text-text-primary bg-transparent border-b border-border-default/50 pb-0.5 focus:outline-none focus:border-action-primary w-full max-w-md"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setCurriculumWeeks(
                                curriculumWeeks.filter((_, i) => i !== idx),
                              );
                            }}
                            className="text-status-danger hover:underline text-xs"
                          >
                            Remove
                          </button>
                        </div>
                        <input
                          type="text"
                          value={week.summary || ""}
                          placeholder="Summary / focus areas..."
                          onChange={(e) => {
                            const updated = [...curriculumWeeks];
                            updated[idx].summary = e.target.value;
                            setCurriculumWeeks(updated);
                          }}
                          className="w-full text-text-muted bg-transparent focus:outline-none text-[11px]"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Save Draft Content */}
                  <div className="flex justify-end pt-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        saveContentMutation.mutate({
                          versionId: activeCurriculumVersion.id,
                          expectedUpdatedAt: activeCurriculumVersion.updatedAt,
                        })
                      }
                      disabled={saveContentMutation.isPending}
                    >
                      {saveContentMutation.isPending
                        ? "Saving Content..."
                        : "Save Curriculum Content"}
                    </Button>
                  </div>
                </div>

                {/* Workflow Transitions */}
                <div className="pt-4 border-t border-border-default space-y-4">
                  <h4 className="text-xs font-bold text-text-muted uppercase tracking-wider">
                    Workflow & Administrative Approvals
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Submit for Review */}
                    <div className="p-4 rounded-card border border-border-default bg-surface-base space-y-2 text-xs">
                      <strong className="block text-text-primary">
                        1. Submit for Review
                      </strong>
                      <p className="text-text-muted text-[11px]">
                        Locks draft and alerts curriculum committees for quality
                        sign-off.
                      </p>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          submitCurriculumMutation.mutate(
                            activeCurriculumVersion.id,
                          )
                        }
                        disabled={
                          submitCurriculumMutation.isPending ||
                          activeCurriculumVersion.status === "in_review" ||
                          activeCurriculumVersion.status === "approved"
                        }
                        className="w-full gap-1.5"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Submit for Review</span>
                      </Button>
                    </div>

                    {/* Publish Course */}
                    <div className="p-4 rounded-card border border-border-default bg-surface-base space-y-2 text-xs">
                      <strong className="block text-text-primary">
                        2. Publish Course Live
                      </strong>
                      <p className="text-text-muted text-[11px]">
                        Requires curriculum status to be Approved.
                      </p>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          publishCourseMutation.mutate({
                            courseId: selectedCourseForCurriculum.id,
                            curriculumVersionId: activeCurriculumVersion.id,
                          })
                        }
                        disabled={
                          publishCourseMutation.isPending ||
                          activeCurriculumVersion.status !== "approved" ||
                          selectedCourseForCurriculum.status === "published"
                        }
                        className="w-full gap-1.5"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>
                          {selectedCourseForCurriculum.status === "published"
                            ? "Course Published"
                            : "Publish Course"}
                        </span>
                      </Button>
                    </div>
                  </div>

                  {/* Administrative Decision Bar */}
                  <div className="p-4 rounded-card border border-action-primary/30 bg-action-primary/5 space-y-3 text-xs">
                    <strong className="block text-action-primary font-bold">
                      Administrator Curriculum Review Action
                    </strong>
                    <Input
                      placeholder="Optional reviewer notes or change requests..."
                      value={curriculumFeedback}
                      onChange={(e) => setCurriculumFeedback(e.target.value)}
                    />
                    <div className="flex items-center gap-3">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          reviewCurriculumMutation.mutate({
                            versionId: activeCurriculumVersion.id,
                            decision: "approved",
                            feedback:
                              curriculumFeedback ||
                              "Curriculum conforms to engineering standards.",
                          })
                        }
                        disabled={reviewCurriculumMutation.isPending}
                        className="gap-1.5"
                      >
                        <Check className="h-4 w-4" />
                        <span>Approve Curriculum</span>
                      </Button>

                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() =>
                          reviewCurriculumMutation.mutate({
                            versionId: activeCurriculumVersion.id,
                            decision: "changes_requested",
                            feedback:
                              curriculumFeedback ||
                              "Please refine the module deliverables.",
                          })
                        }
                        disabled={reviewCurriculumMutation.isPending}
                        className="gap-1.5"
                      >
                        <X className="h-4 w-4" />
                        <span>Request Changes</span>
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
