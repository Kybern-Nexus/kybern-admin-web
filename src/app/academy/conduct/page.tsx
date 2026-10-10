"use client";
import { QueryState } from "@/components/ui/query-state";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  getAcademyOverviewReport,
  listEnrollmentReports,
  listDisciplinaryActions,
  issueDisciplinaryAction,
  resolveDisciplinaryAction,
  type DisciplinaryAction,
} from "@/lib/api/academy";
import type { components } from "@/lib/api/schema";
import { isKybernApiError } from "@/lib/errors";
import {
  Shield,
  Plus,
  AlertCircle,
  Check,
  X,
  HelpCircle,
  User,
  Clock,
  Loader2,
  Users,
  Search,
} from "lucide-react";

type EnrollmentReport = components["schemas"]["EnrollmentAdministrationReport"];

export default function StudentConductPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [courseChoice, setSelectedCourseId] = React.useState<string>("");
  const [enrollmentChoice, setSelectedEnrollmentId] =
    React.useState<string>("");
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  // Issue Action Modal
  const [issueModalOpen, setIssueModalOpen] = React.useState(false);
  const [enrollmentIdInput, setEnrollmentIdInput] = React.useState("");
  const [actionType, setActionType] = React.useState<
    "warning" | "probation" | "suspension" | "disqualification"
  >("warning");
  const [actionReason, setActionReason] = React.useState("");
  const [issueError, setIssueError] = React.useState<string | null>(null);

  // Confirmation Modal
  const [confirmModalData, setConfirmModalData] = React.useState<{
    enrollmentId: string;
    type: "warning" | "probation" | "suspension" | "disqualification";
    reason: string;
  } | null>(null);

  // Resolve Modal
  const [resolveTarget, setResolveTarget] =
    React.useState<DisciplinaryAction | null>(null);
  const [resolutionText, setResolutionText] = React.useState("");
  const [resolveError, setResolveError] = React.useState<string | null>(null);

  // Query: Academy overview courses
  const {
    data: overviewData,
    isLoading: overviewLoading,
    error: overviewError,
    refetch: retryOverview,
  } = useQuery({
    queryKey: ["academy-overview"],
    queryFn: () => getAcademyOverviewReport(),
  });

  const courses = overviewData?.data?.courses || [];

  const selectedCourseId = courses.some((c) => c.course.id === courseChoice)
    ? courseChoice
    : (courses[0]?.course.id ?? "");

  const activeCourse = courses.find(
    (c) => c.course.id === selectedCourseId,
  )?.course;

  // Query: Enrollments for the selected course
  const { data: enrollmentsData, isLoading: enrollmentsLoading } = useQuery({
    queryKey: ["course-enrollments", selectedCourseId],
    queryFn: () => listEnrollmentReports(selectedCourseId),
    enabled: !!selectedCourseId,
  });

  const enrollments: EnrollmentReport[] = enrollmentsData?.data || [];

  const selectedEnrollmentId = enrollments.some(
    (e) => e.enrollmentId === enrollmentChoice,
  )
    ? enrollmentChoice
    : ((
        enrollments.find((e) => (e.activeDisciplinaryActions || 0) > 0) ??
        enrollments[0]
      )?.enrollmentId ?? "");

  // Query: Disciplinary actions for the selected enrollment
  const {
    data: actionsData,
    isLoading: actionsLoading,
    error: actionsError,
  } = useQuery({
    queryKey: ["disciplinary-actions", selectedEnrollmentId],
    queryFn: () => listDisciplinaryActions(selectedEnrollmentId),
    enabled: !!selectedEnrollmentId,
  });

  const actionsList: DisciplinaryAction[] = actionsData?.data || [];

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Mutation: Issue Disciplinary Action
  const issueMutation = useMutation({
    mutationFn: async (vars: {
      enrollmentId: string;
      type: "warning" | "probation" | "suspension" | "disqualification";
      reason: string;
    }) => {
      return issueDisciplinaryAction(vars.enrollmentId, {
        type: vars.type,
        reason: vars.reason,
      });
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({
        queryKey: ["disciplinary-actions", vars.enrollmentId],
      });
      queryClient.invalidateQueries({
        queryKey: ["course-enrollments", selectedCourseId],
      });
      setConfirmModalData(null);
      setIssueModalOpen(false);
      setEnrollmentIdInput("");
      setActionReason("");
      showToast(`Enrollment action (${vars.type}) issued successfully.`);
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        setIssueError(err.message);
      } else {
        setIssueError("Failed to issue disciplinary action.");
      }
    },
  });

  // Mutation: Resolve Disciplinary Action
  const resolveMutation = useMutation({
    mutationFn: async (vars: {
      enrollmentId: string;
      actionId: string;
      expectedUpdatedAt: string;
      resolutionNote: string;
    }) => {
      return resolveDisciplinaryAction(vars.enrollmentId, vars.actionId, {
        expectedUpdatedAt: vars.expectedUpdatedAt,
        resolutionNote: vars.resolutionNote,
      });
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({
        queryKey: ["disciplinary-actions", vars.enrollmentId],
      });
      queryClient.invalidateQueries({
        queryKey: ["course-enrollments", selectedCourseId],
      });
      setResolveTarget(null);
      setResolutionText("");
      showToast("Enrollment disciplinary action resolved.");
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        setResolveError(err.message);
      } else {
        setResolveError("Failed to resolve action.");
      }
    },
  });

  const handleReviewAction = (e: React.FormEvent) => {
    e.preventDefault();
    setIssueError(null);

    const cleanEnrollment = enrollmentIdInput.trim();
    const cleanReason = actionReason.trim();

    if (!cleanEnrollment) {
      setIssueError("Please select or enter an enrollment ID.");
      return;
    }
    if (!cleanReason) {
      setIssueError("Please state the reason for this action.");
      return;
    }

    setConfirmModalData({
      enrollmentId: cleanEnrollment,
      type: actionType,
      reason: cleanReason,
    });
    setIssueModalOpen(false);
  };

  const handleConfirmAction = () => {
    if (!confirmModalData) return;
    issueMutation.mutate(confirmModalData);
  };

  const handleResolveAction = (e: React.FormEvent) => {
    e.preventDefault();
    setResolveError(null);

    if (!resolutionText.trim()) {
      setResolveError("Please describe the resolution outcome clearly.");
      return;
    }

    if (!resolveTarget) return;

    resolveMutation.mutate({
      enrollmentId: resolveTarget.enrollmentId,
      actionId: resolveTarget.id,
      expectedUpdatedAt: resolveTarget.updatedAt,
      resolutionNote: resolutionText.trim(),
    });
  };

  const selectedEnrollmentObj = enrollments.find(
    (e) => e.enrollmentId === selectedEnrollmentId,
  );

  if (overviewError)
    return (
      <QueryState
        loading={false}
        error={overviewError}
        retry={() => void retryOverview()}
      />
    );

  return (
    <div className="stack">
      {toastMessage && (
        <div className="toast" role="status">
          {toastMessage}
        </div>
      )}

      {/* Page Title */}
      <div className="between wrap pagehead">
        <div>
          <span className="eyebrow">ACADEMY · STUDENT CONDUCT</span>
          <h1>Clear decisions. A retained record.</h1>
          <p>
            Issue and resolve disciplinary actions against specific student
            enrollments.
          </p>
        </div>
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            setIssueError(null);
            setEnrollmentIdInput(selectedEnrollmentId || "");
            setIssueModalOpen(true);
          }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Issue action</span>
        </button>
      </div>

      {/* Course & Enrollment Selection Card */}
      <div className="card p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="formfield m-0">
            Academy Course
            {overviewLoading ? (
              <div className="row text-sm text-muted mt-2">
                <Loader2 className="w-4 h-4 animate-spin text-accent" />
                <span>Loading courses...</span>
              </div>
            ) : courses.length === 0 ? (
              <p className="text-sm text-muted mt-2">No courses found.</p>
            ) : (
              <select
                value={selectedCourseId}
                onChange={(e) => {
                  setSelectedCourseId(e.target.value);
                  setSelectedEnrollmentId("");
                }}
              >
                {courses.map((item) => (
                  <option key={item.course.id} value={item.course.id}>
                    {item.course.code} — {item.course.name}
                  </option>
                ))}
              </select>
            )}
          </label>

          <label className="formfield m-0">
            Select Learner Enrollment
            {enrollmentsLoading ? (
              <div className="row text-sm text-muted mt-2">
                <Loader2 className="w-4 h-4 animate-spin text-accent" />
                <span>Loading enrolled learners...</span>
              </div>
            ) : enrollments.length === 0 ? (
              <p className="text-sm text-muted mt-2">
                No enrollments in this course yet.
              </p>
            ) : (
              <select
                value={selectedEnrollmentId}
                onChange={(e) => setSelectedEnrollmentId(e.target.value)}
              >
                {enrollments.map((e) => (
                  <option key={e.enrollmentId} value={e.enrollmentId}>
                    {e.displayName} ({e.enrollmentStatus})
                    {e.activeDisciplinaryActions > 0
                      ? ` — ⚠️ ${e.activeDisciplinaryActions} active`
                      : ""}
                  </option>
                ))}
              </select>
            )}
          </label>
        </div>

        {selectedEnrollmentObj && (
          <div className="mt-4 pt-3 border-t border-border-default between wrap gap-3 text-xs text-muted">
            <div className="row gap-2">
              <span className="font-semibold text-ink">Enrollment ID:</span>
              <code className="mono">{selectedEnrollmentObj.enrollmentId}</code>
            </div>
            <div className="row gap-3">
              <span>
                Status:{" "}
                <span
                  className={`pill ${
                    selectedEnrollmentObj.enrollmentStatus === "active"
                      ? "green"
                      : selectedEnrollmentObj.enrollmentStatus === "suspended"
                        ? "red"
                        : "gold"
                  }`}
                >
                  {selectedEnrollmentObj.enrollmentStatus}
                </span>
              </span>
              <span>
                Active actions:{" "}
                <strong className="text-ink">
                  {selectedEnrollmentObj.activeDisciplinaryActions}
                </strong>
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Actions Log Card */}
      <section className="card">
        <div className="cardhead between">
          <div>
            <h2>
              {selectedEnrollmentObj
                ? `Disciplinary Actions · ${selectedEnrollmentObj.displayName}`
                : "Enrollment Disciplinary Actions"}
            </h2>
            <p className="small muted mt-1">
              Formal records and resolution notes for this learner.
            </p>
          </div>
          {actionsList.length > 0 && (
            <span className="pill quiet">
              {actionsList.length} total records
            </span>
          )}
        </div>

        {actionsLoading ? (
          <div className="p-12 text-center text-muted row justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-accent" />
            <span>Loading disciplinary actions...</span>
          </div>
        ) : actionsError ? (
          <div className="p-8 text-center text-red-600 space-y-2">
            <AlertCircle className="w-6 h-6 mx-auto text-red-500" />
            <p>Could not retrieve disciplinary records for this enrollment.</p>
          </div>
        ) : !selectedEnrollmentId ? (
          <div className="empty p-12 text-center text-muted">
            <Users className="w-8 h-8 mx-auto mb-2 text-muted/40" />
            <p className="font-medium">
              Select a student enrollment to view disciplinary history
            </p>
          </div>
        ) : actionsList.length === 0 ? (
          <div className="empty p-12 text-center text-muted">
            <Shield className="w-8 h-8 mx-auto mb-2 text-green-500/60" />
            <h3 className="font-medium text-ink">Good standing</h3>
            <p className="text-xs mt-1">
              No disciplinary actions or formal warnings issued against this
              enrollment.
            </p>
          </div>
        ) : (
          actionsList.map((a) => (
            <div
              key={a.id}
              className="listrow border-t border-border-default p-4 flex items-start gap-4"
            >
              <span className="tileicon shrink-0 mt-1">
                <Shield className="w-4 h-4" />
              </span>
              <div className="grow min-w-0 space-y-1">
                <div className="flex items-center gap-3">
                  <h3 className="capitalize font-semibold text-sm">{a.type}</h3>
                  <span
                    className={`pill ${
                      a.status === "resolved"
                        ? "green"
                        : a.status === "active"
                          ? "red"
                          : "gold"
                    }`}
                  >
                    {a.status}
                  </span>
                  <span className="text-xs text-muted">
                    Issued:{" "}
                    {new Date(a.issuedAt).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>

                <p className="text-xs text-ink/90 leading-relaxed">
                  {a.reason}
                </p>

                {a.resolutionNote && (
                  <div className="p-2.5 rounded bg-surface-subtle border border-border-default/60 text-xs mt-2 space-y-0.5">
                    <span className="font-semibold text-ink block">
                      Resolution Outcome:
                    </span>
                    <p className="text-muted italic">{a.resolutionNote}</p>
                    {a.resolvedAt && (
                      <span className="text-[11px] text-muted block mt-1">
                        Resolved on{" "}
                        {new Date(a.resolvedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {a.status === "active" && (
                <button
                  type="button"
                  className="btn shrink-0"
                  onClick={() => {
                    setResolveError(null);
                    setResolveTarget(a);
                  }}
                >
                  <span>Resolve</span>
                </button>
              )}
            </div>
          ))
        )}
      </section>

      {/* Notice */}
      <div className="notice mt-2">
        <HelpCircle className="w-4 h-4 shrink-0 text-gold-text" />
        <span>
          Actions apply to the selected enrollment. Resolving an action records
          the formal outcome without removing its historical audit trail.
        </span>
      </div>

      {/* Issue Action Form Modal */}
      {issueModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setIssueModalOpen(false)}
        >
          <div
            className="card modal p-6 space-y-4 max-w-lg w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="between">
              <h2>Issue a disciplinary action</h2>
              <button
                type="button"
                className="iconbtn"
                onClick={() => setIssueModalOpen(false)}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleReviewAction} className="space-y-4">
              <label className="formfield">
                Target Enrollment
                {enrollments.length > 0 ? (
                  <select
                    value={enrollmentIdInput}
                    onChange={(e) => setEnrollmentIdInput(e.target.value)}
                    required
                  >
                    <option value="">-- Choose enrolled learner --</option>
                    {enrollments.map((enr) => (
                      <option key={enr.enrollmentId} value={enr.enrollmentId}>
                        {enr.displayName} ({enr.enrollmentStatus})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    value={enrollmentIdInput}
                    onChange={(e) => setEnrollmentIdInput(e.target.value)}
                  />
                )}
              </label>

              <label className="formfield">
                Action type
                <select
                  value={actionType}
                  onChange={(e) =>
                    setActionType(e.target.value as typeof actionType)
                  }
                >
                  <option value="warning">Warning (recorded notice)</option>
                  <option value="probation">
                    Probation (academic or behavioral monitoring)
                  </option>
                  <option value="suspension">
                    Suspension (temporary lock on course access)
                  </option>
                  <option value="disqualification">
                    Disqualification (permanent removal)
                  </option>
                </select>
              </label>

              <label className="formfield">
                Reason & Context
                <textarea
                  rows={4}
                  required
                  maxLength={500}
                  placeholder="Record the circumstances, policy breach, and rationale clearly."
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                />
                <small>Up to 500 characters.</small>
              </label>

              {issueError && (
                <p className="formerror" role="alert">
                  {issueError}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setIssueModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn primary">
                  Review action
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Action Modal */}
      {confirmModalData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setConfirmModalData(null)}
        >
          <div
            className="card modal p-6 space-y-4 max-w-md w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <h2>Confirm {confirmModalData.type}</h2>

            <div
              className={`notice ${
                ["suspension", "disqualification"].includes(
                  confirmModalData.type,
                )
                  ? "error"
                  : ""
              }`}
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                {["suspension", "disqualification"].includes(
                  confirmModalData.type,
                )
                  ? "This will change the enrollment’s access status and locks course materials."
                  : "This records a formal action against the student's enrollment."}{" "}
                Please verify before proceeding.
              </span>
            </div>

            <p className="small text-ink/80 my-3 leading-relaxed border p-3 rounded bg-surface">
              {confirmModalData.reason}
            </p>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                className="btn"
                onClick={() => setConfirmModalData(null)}
                disabled={issueMutation.isPending}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn danger"
                onClick={handleConfirmAction}
                disabled={issueMutation.isPending}
              >
                {issueMutation.isPending ? (
                  <span className="row gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Issuing...</span>
                  </span>
                ) : (
                  "Confirm action"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Resolve Action Modal */}
      {resolveTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setResolveTarget(null)}
        >
          <div
            className="card modal p-6 space-y-4 max-w-md w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <h2>Resolve disciplinary action</h2>
            <p className="small muted">
              Describe the resolution outcome. The audit record remains in the
              enrollment history.
            </p>

            <form onSubmit={handleResolveAction} className="space-y-4">
              <label className="formfield">
                Resolution details
                <textarea
                  rows={4}
                  required
                  maxLength={500}
                  placeholder="Explain the outcome, remediation steps, or agreed conduct commitment."
                  value={resolutionText}
                  onChange={(e) => setResolutionText(e.target.value)}
                />
                <small>Up to 500 characters.</small>
              </label>

              {resolveError && (
                <p className="formerror" role="alert">
                  {resolveError}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setResolveTarget(null)}
                  disabled={resolveMutation.isPending}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn primary"
                  disabled={resolveMutation.isPending}
                >
                  {resolveMutation.isPending ? (
                    <span className="row gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Resolving...</span>
                    </span>
                  ) : (
                    "Confirm resolution"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
