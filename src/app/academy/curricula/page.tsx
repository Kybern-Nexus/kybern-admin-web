"use client";
import { QueryState } from "@/components/ui/query-state";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  getAcademyOverviewReport,
  listCourseCurricula,
  getCurriculumContent,
  reviewCurriculum,
  publishCourse,
} from "@/lib/api/academy";
import type { components } from "@/lib/api/schema";
import { isKybernApiError } from "@/lib/errors";
import {
  FileText,
  BookOpen,
  Check,
  AlertCircle,
  ArrowRight,
  ChevronDown,
  X,
  HelpCircle,
  Sparkles,
  Loader2,
  ExternalLink,
  Layers,
  CheckCircle2,
  Clock,
} from "lucide-react";

type CurriculumVersion = components["schemas"]["CurriculumVersion"];
type CurriculumContent = components["schemas"]["CurriculumContent"];

export default function CurriculaReviewsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [courseChoice, setSelectedCourseId] = React.useState<string>("");
  const [selectedCurriculum, setSelectedCurriculum] =
    React.useState<CurriculumVersion | null>(null);

  // Review Form
  const [decision, setDecision] = React.useState<
    "approved" | "changes_requested"
  >("approved");
  const [feedback, setFeedback] = React.useState("");
  const [reviewError, setReviewError] = React.useState<string | null>(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  // Publish Modal
  const [publishTarget, setPublishTarget] =
    React.useState<CurriculumVersion | null>(null);

  // Query: Academy Overview to get all courses
  const {
    data: overviewData,
    isLoading: overviewLoading,
    error: overviewError,
    refetch: refetchOverview,
  } = useQuery({
    queryKey: ["academy-overview"],
    queryFn: () => getAcademyOverviewReport(),
  });

  const courses = overviewData?.data?.courses || [];

  const selectedCourseId = courses.some((c) => c.course.id === courseChoice)
    ? courseChoice
    : ((courses.find((c) => c.metrics.curriculaInReview > 0) ?? courses[0])
        ?.course.id ?? "");

  const activeCourseItem = courses.find(
    (c) => c.course.id === selectedCourseId,
  );
  const activeCourse = activeCourseItem?.course;

  // Query: Curricula versions for selected course
  const {
    data: curriculaData,
    isLoading: curriculaLoading,
    error: curriculaError,
    refetch: refetchCurricula,
  } = useQuery({
    queryKey: ["curricula", selectedCourseId],
    queryFn: () => listCourseCurricula(selectedCourseId),
    enabled: !!selectedCourseId,
  });

  const curriculaList: CurriculumVersion[] = curriculaData?.data || [];
  const pendingCount = curriculaList.filter(
    (c) => c.status === "in_review",
  ).length;

  // Query: Content of selected curriculum version for review/inspect
  const {
    data: contentData,
    isLoading: contentLoading,
    error: contentFetchError,
    refetch: refetchContent,
  } = useQuery({
    queryKey: ["curriculum-content", selectedCurriculum?.id],
    queryFn: () => getCurriculumContent(selectedCurriculum!.id),
    enabled: !!selectedCurriculum?.id,
  });

  const curriculumContent: CurriculumContent | undefined = contentData?.data;

  // Mutation: Review Curriculum
  const reviewMutation = useMutation({
    mutationFn: async ({
      versionId,
      decision,
      feedback,
    }: {
      versionId: string;
      decision: "approved" | "changes_requested";
      feedback?: string;
    }) => {
      return reviewCurriculum(versionId, { decision, feedback });
    },
    onSuccess: (res, vars) => {
      queryClient.invalidateQueries({
        queryKey: ["curricula", selectedCourseId],
      });
      queryClient.invalidateQueries({ queryKey: ["academy-overview"] });
      setSelectedCurriculum(null);
      setToastMessage(
        vars.decision === "approved"
          ? "Curriculum approved successfully."
          : "Changes requested from curriculum author.",
      );
      setTimeout(() => setToastMessage(null), 4000);
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        setReviewError(err.message);
      } else {
        setReviewError("Failed to submit review. Please try again.");
      }
    },
  });

  // Mutation: Publish Course
  const publishMutation = useMutation({
    mutationFn: async ({
      courseId,
      versionId,
    }: {
      courseId: string;
      versionId: string;
    }) => {
      return publishCourse(courseId, { curriculumVersionId: versionId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["curricula", selectedCourseId],
      });
      queryClient.invalidateQueries({ queryKey: ["academy-overview"] });
      setPublishTarget(null);
      setToastMessage(
        "Course published successfully with the approved curriculum!",
      );
      setTimeout(() => setToastMessage(null), 4000);
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        setToastMessage(`Failed to publish: ${err.message}`);
      } else {
        setToastMessage("Failed to publish course. Please try again.");
      }
      setTimeout(() => setToastMessage(null), 5000);
    },
  });

  const handleSaveDecision = (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError(null);

    if (decision === "changes_requested" && !feedback.trim()) {
      setReviewError(
        "Please add actionable feedback before requesting changes.",
      );
      return;
    }

    if (!selectedCurriculum) return;

    reviewMutation.mutate({
      versionId: selectedCurriculum.id,
      decision,
      feedback: feedback.trim() || undefined,
    });
  };

  const handleFinishPublish = () => {
    if (!publishTarget || !selectedCourseId) return;

    publishMutation.mutate({
      courseId: selectedCourseId,
      versionId: publishTarget.id,
    });
  };

  const totalInReviewAcrossAllCourses = courses.reduce(
    (sum, c) => sum + (c.metrics.curriculaInReview || 0),
    0,
  );

  if (overviewError)
    return (
      <QueryState
        loading={false}
        error={overviewError}
        retry={() => void refetchOverview()}
      />
    );

  return (
    <div className="stack">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="toast" role="status">
          {toastMessage}
        </div>
      )}

      {/* Page Title */}
      <div className="between wrap pagehead">
        <div>
          <span className="eyebrow">ACADEMY · QUALITY REVIEW</span>
          <h1>Shape the learning before it starts.</h1>
          <p>
            Review submitted curriculum content, record a decision, then publish
            the approved version.
          </p>
        </div>
        {totalInReviewAcrossAllCourses > 0 && (
          <div className="badge gold">
            <Clock className="w-3.5 h-3.5" />
            <span>
              {totalInReviewAcrossAllCourses} pending review platform-wide
            </span>
          </div>
        )}
      </div>

      {/* Course Selection Bar */}
      <div className="card p-4">
        <div className="between wrap gap-4">
          <div className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Select Academy Course
            </span>
            <div className="flex items-center gap-3">
              {overviewLoading ? (
                <div className="row text-sm text-muted">
                  <Loader2 className="w-4 h-4 animate-spin text-accent" />
                  <span>Loading courses...</span>
                </div>
              ) : courses.length === 0 ? (
                <p className="text-sm text-muted">
                  No courses found in academy report.
                </p>
              ) : (
                <select
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="font-medium text-ink bg-surface border border-border-default rounded-md px-3 py-1.5 text-sm min-w-[280px]"
                >
                  {courses.map((item) => (
                    <option key={item.course.id} value={item.course.id}>
                      {item.course.code} — {item.course.name} (
                      {item.metrics.curriculaInReview} in review)
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {activeCourse && (
            <div className="row gap-4 text-xs text-muted">
              <div>
                <span className="font-semibold text-ink">Status:</span>{" "}
                <span
                  className={`pill ${
                    activeCourse.status === "published"
                      ? "green"
                      : activeCourse.status === "draft"
                        ? "gold"
                        : ""
                  }`}
                >
                  {activeCourse.status}
                </span>
              </div>
              <div>
                <span className="font-semibold text-ink">Enrollments:</span>{" "}
                {activeCourseItem?.metrics.activeEnrollments ?? 0}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Table Card */}
      <div className="stack">
        <div className="card">
          <div className="cardhead between">
            <h2>
              {activeCourse
                ? `${activeCourse.name} Curriculum Versions`
                : "Curriculum Versions"}
            </h2>
            <span className="pill gold">{pendingCount} awaiting review</span>
          </div>

          {curriculaLoading ? (
            <div className="p-8 text-center text-muted row justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-accent" />
              <span>Fetching curriculum versions...</span>
            </div>
          ) : curriculaError ? (
            <QueryState
              loading={false}
              error={curriculaError}
              retry={() => void refetchCurricula()}
            />
          ) : curriculaList.length === 0 ? (
            <div className="p-12 text-center text-muted space-y-3">
              <Layers className="w-8 h-8 mx-auto text-muted/50" />
              <p className="font-medium">
                No curriculum versions created yet for this course.
              </p>
              <p className="text-xs">
                Instructors can draft and submit curricula versions through the
                Academy instructor portal.
              </p>
            </div>
          ) : (
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>Version</th>
                    <th>Status</th>
                    <th>Submitted At</th>
                    <th>Approved At</th>
                    <th>Created</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {curriculaList.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <strong>Version {c.versionNumber}</strong>
                        {c.sourceVersionId && (
                          <small className="muted block">
                            Forked from previous version
                          </small>
                        )}
                      </td>
                      <td>
                        <span
                          className={`pill ${
                            c.status === "approved"
                              ? "green"
                              : c.status === "in_review"
                                ? "gold"
                                : c.status === "changes_requested"
                                  ? "red"
                                  : ""
                          }`}
                        >
                          {c.status.replace("_", " ")}
                        </span>
                      </td>
                      <td>
                        {c.submittedAt
                          ? new Date(c.submittedAt).toLocaleDateString(
                              undefined,
                              {
                                year: "numeric",
                                month: "short",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              },
                            )
                          : "—"}
                      </td>
                      <td>
                        {c.approvedAt
                          ? new Date(c.approvedAt).toLocaleDateString(
                              undefined,
                              {
                                year: "numeric",
                                month: "short",
                                day: "numeric",
                              },
                            )
                          : "—"}
                      </td>
                      <td>
                        {new Date(c.createdAt).toLocaleDateString(undefined, {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </td>
                      <td>
                        <div className="row justify-end gap-2">
                          <button
                            type="button"
                            className="btn quiet"
                            onClick={() => {
                              setSelectedCurriculum(c);
                              setDecision(
                                c.status === "changes_requested"
                                  ? "changes_requested"
                                  : "approved",
                              );
                              setFeedback("");
                              setReviewError(null);
                            }}
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Inspect & Review</span>
                          </button>

                          {c.status === "approved" &&
                            activeCourse?.status === "draft" && (
                              <button
                                type="button"
                                className="btn primary"
                                onClick={() => setPublishTarget(c)}
                              >
                                <span>Publish Course</span>
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Notice */}
        <div className="notice">
          <HelpCircle className="w-4 h-4 shrink-0 text-gold-text" />
          <span>
            Review decisions are recorded against a curriculum version. Approval
            and course publication are separate actions.
          </span>
        </div>
      </div>

      {/* Inspect Curriculum Modal */}
      {selectedCurriculum && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setSelectedCurriculum(null)}
        >
          <div
            className="card modal wide max-h-[90vh] overflow-y-auto p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="between">
              <div>
                <h2>
                  {activeCourse?.name || "Curriculum"} · Version{" "}
                  {selectedCurriculum.versionNumber}
                </h2>
                <div className="row mt-2 gap-3">
                  <span
                    className={`pill ${
                      selectedCurriculum.status === "approved"
                        ? "green"
                        : selectedCurriculum.status === "in_review"
                          ? "gold"
                          : selectedCurriculum.status === "changes_requested"
                            ? "red"
                            : ""
                    }`}
                  >
                    {selectedCurriculum.status.replace("_", " ")}
                  </span>
                  <span className="small muted">
                    ID: <code className="mono">{selectedCurriculum.id}</code>
                  </span>
                </div>
              </div>

              <button
                type="button"
                className="iconbtn"
                onClick={() => setSelectedCurriculum(null)}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Weekly Syllabus Accordion */}
            <div className="space-y-2 border-t border-border-default pt-4">
              <h3 className="text-xs font-semibold text-muted uppercase tracking-wider mb-3">
                Weekly Module Breakdown
              </h3>

              {contentLoading ? (
                <div className="p-8 text-center text-muted row justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-accent" />
                  <span>Loading curriculum syllabus and materials...</span>
                </div>
              ) : contentFetchError ? (
                <QueryState
                  loading={false}
                  error={contentFetchError}
                  retry={() => void refetchContent()}
                />
              ) : !curriculumContent?.weeks ||
                curriculumContent.weeks.length === 0 ? (
                <div className="p-6 text-center text-muted border border-dashed border-border-default rounded-lg">
                  <p className="text-sm font-medium">
                    No weekly modules in this curriculum version yet.
                  </p>
                  <p className="text-xs mt-1">
                    The instructor has not added weekly topics or learning
                    materials.
                  </p>
                </div>
              ) : (
                curriculumContent.weeks.map((week, i) => (
                  <details
                    key={week.id || i}
                    className="rounded-lg border border-border-default/60 p-3 bg-surface-subtle/30 open:bg-surface-subtle/60 transition-colors group"
                    open={i === 0}
                  >
                    <summary className="font-semibold text-xs cursor-pointer flex items-center gap-3">
                      <span className="mono text-muted text-xs">
                        {String(week.position ?? i + 1).padStart(2, "0")}
                      </span>
                      <span className="text-ink font-medium">
                        {week.title || `Week ${week.position ?? i + 1}`}
                      </span>
                      <span className="grow" />
                      <span className="text-[11px] text-muted">
                        {week.materials?.length || 0} materials
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 text-muted group-open:rotate-180 transition-transform" />
                    </summary>

                    <div className="mt-3 pl-8 text-xs text-muted space-y-3 border-t border-border-default/40 pt-2">
                      {week.summary && (
                        <p className="text-ink/80 leading-relaxed">
                          {week.summary}
                        </p>
                      )}

                      {week.materials && week.materials.length > 0 ? (
                        <div className="space-y-1.5 pt-1">
                          <span className="text-[10px] font-semibold uppercase text-muted tracking-wider">
                            Learning Materials
                          </span>
                          {week.materials.map((mat) => (
                            <div
                              key={mat.id}
                              className="flex items-center justify-between p-2 rounded bg-surface border border-border-default/50"
                            >
                              <div className="flex items-center gap-2">
                                <span className="pill quiet text-[10px] uppercase font-mono">
                                  {mat.kind}
                                </span>
                                <span className="font-medium text-ink">
                                  {mat.title}
                                </span>
                                {mat.description && (
                                  <span className="text-muted text-[11px] truncate max-w-xs">
                                    — {mat.description}
                                  </span>
                                )}
                              </div>
                              {mat.url && (
                                <a
                                  href={mat.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-accent hover:underline flex items-center gap-1 text-[11px]"
                                >
                                  <span>Open</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11px] italic text-muted">
                          No materials listed for this week.
                        </p>
                      )}
                    </div>
                  </details>
                ))
              )}
            </div>

            {/* Review Decision Form */}
            <form
              onSubmit={handleSaveDecision}
              className="border-t border-border-default pt-4 space-y-4"
            >
              <label className="formfield">
                Review Decision
                <select
                  value={decision}
                  onChange={(e) =>
                    setDecision(e.target.value as typeof decision)
                  }
                  disabled={
                    selectedCurriculum.status === "approved" ||
                    reviewMutation.isPending
                  }
                >
                  <option value="approved">Approve curriculum</option>
                  <option value="changes_requested">Request changes</option>
                </select>
              </label>

              <label className="formfield">
                Administrator Feedback
                <textarea
                  rows={3}
                  maxLength={500}
                  placeholder="Give specific guidance tied to the weekly content."
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  disabled={
                    selectedCurriculum.status === "approved" ||
                    reviewMutation.isPending
                  }
                />
                <small>
                  Up to 500 characters. A clear explanation helps the instructor
                  act on changes.
                </small>
              </label>

              {reviewError && (
                <p className="formerror" role="alert">
                  {reviewError}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setSelectedCurriculum(null)}
                  disabled={reviewMutation.isPending}
                >
                  Close
                </button>
                {selectedCurriculum.status === "in_review" ? (
                  <button
                    type="submit"
                    className="btn primary"
                    disabled={reviewMutation.isPending}
                  >
                    {reviewMutation.isPending ? (
                      <span className="row gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Saving...</span>
                      </span>
                    ) : (
                      "Save review decision"
                    )}
                  </button>
                ) : selectedCurriculum.status === "approved" &&
                  activeCourse?.status === "draft" ? (
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => {
                      const cur = selectedCurriculum;
                      setSelectedCurriculum(null);
                      setPublishTarget(cur);
                    }}
                  >
                    Publish this version
                  </button>
                ) : null}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Publish Course Confirmation Modal */}
      {publishTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setPublishTarget(null)}
        >
          <div
            className="card modal p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <h2>Publish {activeCourse?.name || "Course"}?</h2>

            <div className="notice success">
              <Check className="w-4 h-4 shrink-0" />
              <span>
                Version {publishTarget.versionNumber} is approved. Publication
                binds the course to this approved curriculum.
              </span>
            </div>

            <p className="small muted leading-relaxed">
              This makes the course ready for an open cohort’s catalogue.
              Opening cohort applications is a separate step.
            </p>

            <div className="flex justify-end gap-3 pt-3">
              <button
                type="button"
                className="btn"
                onClick={() => setPublishTarget(null)}
                disabled={publishMutation.isPending}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn primary"
                onClick={handleFinishPublish}
                disabled={publishMutation.isPending}
              >
                {publishMutation.isPending ? (
                  <span className="row gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Publishing...</span>
                  </span>
                ) : (
                  "Publish course"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
