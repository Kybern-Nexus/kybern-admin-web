"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  listCohorts,
  listCohortCourses,
  listEnrollmentReports,
  listDisciplinaryActions,
  issueDisciplinaryAction,
  resolveDisciplinaryAction,
  type EnrollmentAdministrationReport,
  type DisciplinaryAction,
  type IssueDisciplinaryActionRequest,
} from "@/lib/api/academy";
import { AcademyNav } from "@/components/academy/academy-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertTriangle,
  ShieldAlert,
  Search,
  CheckCircle2,
  AlertCircle,
  FileText,
  UserX,
  History,
  Check,
  X,
  Filter,
} from "lucide-react";
import { isKybernApiError } from "@/lib/errors";

export default function DisciplinaryManagementPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [selectedCohortId, setSelectedCohortId] = React.useState<string>("");
  const [selectedCourseId, setSelectedCourseId] = React.useState<string>("");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");

  // Selected student for history or issuing action
  const [selectedEnrollment, setSelectedEnrollment] =
    React.useState<EnrollmentAdministrationReport | null>(null);
  const [actionHistoryOpen, setActionHistoryOpen] = React.useState(false);
  const [issueModalOpen, setIssueModalOpen] = React.useState(false);
  const [resolveActionId, setResolveActionId] = React.useState<string | null>(null);

  // Form states
  const [actionType, setActionType] = React.useState<
    "warning" | "probation" | "suspension" | "disqualification"
  >("warning");
  const [actionReason, setActionReason] = React.useState("");
  const [resolutionNote, setResolutionNote] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push("/login?redirect=/academy/disciplinary");
    }
  }, [authLoading, isAuthenticated, router]);

  // Query cohorts
  const { data: cohorts } = useQuery({
    queryKey: ["academy", "cohorts"],
    queryFn: async () => {
      const res = await listCohorts();
      return res.data || [];
    },
    enabled: isAuthenticated,
  });

  // Automatically select first cohort
  React.useEffect(() => {
    if (cohorts && cohorts.length > 0 && !selectedCohortId) {
      setSelectedCohortId(cohorts[0].id);
    }
  }, [cohorts, selectedCohortId]);

  // Query courses in selected cohort
  const { data: courses } = useQuery({
    queryKey: ["academy", "cohort", selectedCohortId, "courses"],
    queryFn: async () => {
      const res = await listCohortCourses(selectedCohortId);
      return res.data || [];
    },
    enabled: isAuthenticated && Boolean(selectedCohortId),
  });

  // Automatically select first course
  React.useEffect(() => {
    if (courses && courses.length > 0 && !selectedCourseId) {
      setSelectedCourseId(courses[0].id);
    }
  }, [courses, selectedCourseId]);

  // Query enrollment administration reports for the selected course
  const { data: enrollments, isLoading: enrollmentsLoading } = useQuery({
    queryKey: ["academy", "course", selectedCourseId, "enrollments"],
    queryFn: async () => {
      const res = await listEnrollmentReports(selectedCourseId);
      return res.data || [];
    },
    enabled: isAuthenticated && Boolean(selectedCourseId),
  });

  // Query disciplinary history for selected enrollment
  const {
    data: disciplinaryHistory,
    isLoading: historyLoading,
    refetch: refetchHistory,
  } = useQuery({
    queryKey: ["academy", "enrollment", selectedEnrollment?.enrollmentId, "actions"],
    queryFn: async () => {
      if (!selectedEnrollment) return [];
      const res = await listDisciplinaryActions(selectedEnrollment.enrollmentId);
      return res.data || [];
    },
    enabled: isAuthenticated && Boolean(selectedEnrollment?.enrollmentId),
  });

  // Issue Action Mutation
  const issueMutation = useMutation({
    mutationFn: async ({
      enrollmentId,
      data,
    }: {
      enrollmentId: string;
      data: IssueDisciplinaryActionRequest;
    }) => {
      return await issueDisciplinaryAction(enrollmentId, data);
    },
    onSuccess: () => {
      setFeedbackSuccess("Disciplinary action recorded and enforced successfully.");
      setIssueModalOpen(false);
      setActionReason("");
      queryClient.invalidateQueries({
        queryKey: ["academy", "course", selectedCourseId, "enrollments"],
      });
      if (selectedEnrollment) {
        queryClient.invalidateQueries({
          queryKey: ["academy", "enrollment", selectedEnrollment.enrollmentId, "actions"],
        });
      }
    },
    onError: (err) => {
      setFormError(
        isKybernApiError(err) ? err.message : "Failed to issue disciplinary action."
      );
    },
  });

  // Resolve Action Mutation
  const resolveMutation = useMutation({
    mutationFn: async ({
      enrollmentId,
      actionId,
      expectedUpdatedAt,
      note,
    }: {
      enrollmentId: string;
      actionId: string;
      expectedUpdatedAt: string;
      note: string;
    }) => {
      return await resolveDisciplinaryAction(enrollmentId, actionId, {
        expectedUpdatedAt,
        resolutionNote: note,
      });
    },
    onSuccess: () => {
      setFeedbackSuccess("Disciplinary action resolved.");
      setResolveActionId(null);
      setResolutionNote("");
      if (selectedEnrollment) {
        queryClient.invalidateQueries({
          queryKey: ["academy", "enrollment", selectedEnrollment.enrollmentId, "actions"],
        });
      }
      queryClient.invalidateQueries({
        queryKey: ["academy", "course", selectedCourseId, "enrollments"],
      });
    },
    onError: (err) => {
      setFormError(
        isKybernApiError(err) ? err.message : "Failed to resolve disciplinary action."
      );
    },
  });

  const filteredEnrollments = React.useMemo(() => {
    if (!enrollments) return [];
    if (statusFilter === "all") return enrollments;
    return enrollments.filter((e) => e.enrollmentStatus === statusFilter);
  }, [enrollments, statusFilter]);

  return (
    <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <AcademyNav />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border-default">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary flex items-center gap-2.5">
            <ShieldAlert className="h-6 w-6 text-status-warning" />
            <span>Student Disciplinary & Risk Operations</span>
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Enforce academic standards, investigate attendance anomalies, and issue durable disciplinary orders.
          </p>
        </div>
      </div>

      {feedbackSuccess && (
        <div
          role="status"
          className="flex items-center justify-between p-3 rounded-control border border-status-success/30 bg-status-success/10 text-xs text-status-success"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            <span>{feedbackSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackSuccess(null)}
            className="text-status-success hover:opacity-75"
          >
            ✕
          </button>
        </div>
      )}

      {/* Filter and Course Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-card border border-border-default bg-surface-raised">
        <div>
          <label className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1.5">
            Select Cohort
          </label>
          <select
            className="w-full rounded-control border border-border-default bg-surface-base px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-action-primary/20"
            value={selectedCohortId}
            onChange={(e) => {
              setSelectedCohortId(e.target.value);
              setSelectedCourseId("");
            }}
          >
            {cohorts?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1.5">
            Select Course
          </label>
          <select
            className="w-full rounded-control border border-border-default bg-surface-base px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-action-primary/20"
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            disabled={!courses || courses.length === 0}
          >
            {courses && courses.length > 0 ? (
              courses.map((cr) => (
                <option key={cr.id} value={cr.id}>
                  {cr.code} — {cr.name} ({cr.status})
                </option>
              ))
            ) : (
              <option value="">No courses available</option>
            )}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1.5">
            Filter Status
          </label>
          <select
            className="w-full rounded-control border border-border-default bg-surface-base px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-action-primary/20"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Enrolled Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="disqualified">Disqualified</option>
            <option value="completed">Completed</option>
            <option value="pending">Pending</option>
          </select>
        </div>
      </div>

      {/* Enrollments Roster with Disciplinary Actions */}
      <div className="rounded-card border border-border-default bg-surface-raised shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-border-default flex items-center justify-between">
          <h2 className="text-base font-bold text-text-primary">
            Course Student Roster ({filteredEnrollments.length})
          </h2>
          <span className="text-xs text-text-muted">
            Tracking attendance records and disciplinary posture
          </span>
        </div>

        {enrollmentsLoading ? (
          <div className="p-8 text-center text-sm text-text-muted">
            Loading student records...
          </div>
        ) : filteredEnrollments.length === 0 ? (
          <div className="p-12 text-center text-sm text-text-muted">
            No student enrollments found matching the criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-border-default bg-surface-subtle/50 text-xs text-text-muted uppercase font-semibold">
                  <th className="py-3 px-6">Learner Name</th>
                  <th className="py-3 px-6">Status</th>
                  <th className="py-3 px-6">Attendance</th>
                  <th className="py-3 px-6">Payment Lock</th>
                  <th className="py-3 px-6">Enrolled At</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {filteredEnrollments.map((enr) => (
                  <tr key={enr.enrollmentId} className="hover:bg-surface-subtle/30 transition-colors">
                    <td className="py-3.5 px-6 font-medium text-text-primary">
                      <div>{enr.displayName}</div>
                      <div className="font-mono text-[11px] text-text-muted">
                        ID: {enr.enrollmentId}
                      </div>
                    </td>
                    <td className="py-3.5 px-6">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider ${
                          enr.enrollmentStatus === "active"
                            ? "bg-status-success/15 text-status-success border border-status-success/30"
                            : enr.enrollmentStatus === "suspended"
                            ? "bg-status-warning/15 text-status-warning border border-status-warning/30"
                            : enr.enrollmentStatus === "disqualified"
                            ? "bg-status-danger/15 text-status-danger border border-status-danger/30"
                            : "bg-surface-subtle text-text-muted border border-border-default"
                        }`}
                      >
                        {enr.enrollmentStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-xs text-text-muted">
                      <strong className="text-text-primary">
                        {enr.attendanceRecords}
                      </strong>{" "}
                      sessions attended
                    </td>
                    <td className="py-3.5 px-6 text-xs">
                      {enr.paymentLocked ? (
                        <span className="text-status-danger font-semibold">Locked</span>
                      ) : (
                        <span className="text-status-success">Clear</span>
                      )}
                    </td>
                    <td className="py-3.5 px-6 text-xs text-text-muted">
                      {new Date(enr.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-6 text-right space-x-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setSelectedEnrollment(enr);
                          setActionHistoryOpen(true);
                        }}
                        className="gap-1 text-xs"
                      >
                        <History className="h-3.5 w-3.5" />
                        <span>History</span>
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          setSelectedEnrollment(enr);
                          setFormError(null);
                          setIssueModalOpen(true);
                        }}
                        className="gap-1 text-xs"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>Issue Order</span>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Disciplinary History Modal */}
      {actionHistoryOpen && selectedEnrollment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-card border border-border-default bg-surface-raised p-6 shadow-xl space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-border-default">
              <div>
                <span className="text-xs text-action-primary font-bold">
                  {selectedEnrollment.displayName}
                </span>
                <h3 className="text-lg font-bold text-text-primary">
                  Disciplinary Action History
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActionHistoryOpen(false)}
                className="text-text-muted hover:text-text-primary text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            {historyLoading ? (
              <div className="p-8 text-center text-sm text-text-muted">
                Loading history...
              </div>
            ) : !disciplinaryHistory || disciplinaryHistory.length === 0 ? (
              <div className="p-8 text-center text-sm text-text-muted">
                No active or historical disciplinary actions found for this student.
              </div>
            ) : (
              <div className="space-y-3 max-h-80 overflow-y-auto">
                {disciplinaryHistory.map((act) => {
                  const isResolved = Boolean(act.resolvedAt);
                  return (
                    <div
                      key={act.id}
                      className="p-4 rounded-card border border-border-default bg-surface-base space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-bold uppercase px-2 py-0.5 rounded text-[10px] ${
                            act.type === "disqualification"
                              ? "bg-status-danger/15 text-status-danger"
                              : act.type === "suspension"
                              ? "bg-status-warning/15 text-status-warning"
                              : "bg-surface-subtle text-text-primary"
                          }`}
                        >
                          {act.type}
                        </span>
                        <span className="text-text-muted">
                          {new Date(act.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-text-primary">{act.reason}</p>
                      {isResolved ? (
                        <div className="pt-2 border-t border-border-default/50 text-[11px] text-status-success flex items-center gap-1.5">
                          <Check className="h-3.5 w-3.5" />
                          <span>Resolved: {act.resolutionNote}</span>
                        </div>
                      ) : (
                        <div className="flex justify-end pt-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setResolveActionId(act.id)}
                            className="text-xs gap-1"
                          >
                            <Check className="h-3 w-3 text-status-success" />
                            <span>Resolve Action</span>
                          </Button>
                        </div>
                      )}

                      {/* Inline resolve note input */}
                      {resolveActionId === act.id && (
                        <div className="p-3 mt-2 rounded bg-surface-subtle space-y-2">
                          <label className="block text-[11px] font-semibold text-text-muted">
                            Resolution Note *
                          </label>
                          <Input
                            placeholder="e.g. Remediation completed; resumed on academic probation."
                            value={resolutionNote}
                            onChange={(e) => setResolutionNote(e.target.value)}
                          />
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setResolveActionId(null)}
                            >
                              Cancel
                            </Button>
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={
                                !resolutionNote.trim() || resolveMutation.isPending
                              }
                              onClick={() =>
                                resolveMutation.mutate({
                                  enrollmentId: selectedEnrollment.enrollmentId,
                                  actionId: act.id,
                                  expectedUpdatedAt: act.updatedAt,
                                  note: resolutionNote.trim(),
                                })
                              }
                            >
                              {resolveMutation.isPending ? "Resolving..." : "Confirm Resolve"}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Issue Action Modal */}
      {issueModalOpen && selectedEnrollment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-card border border-border-default bg-surface-raised p-6 shadow-xl space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-border-default">
              <div className="flex items-center gap-2 text-status-danger">
                <AlertTriangle className="h-5 w-5" />
                <h3 className="text-base font-bold text-text-primary">
                  Issue Disciplinary Action
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIssueModalOpen(false)}
                className="text-text-muted hover:text-text-primary text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            <div className="p-3 rounded-card bg-surface-base text-xs space-y-1">
              <span className="text-text-muted">Target Learner:</span>
              <strong className="block text-text-primary text-sm">
                {selectedEnrollment.displayName} ({selectedEnrollment.enrollmentId})
              </strong>
            </div>

            {formError && (
              <div
                role="alert"
                className="p-3 rounded-control border border-status-danger/20 bg-status-danger/10 text-xs text-status-danger"
              >
                {formError}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!actionReason.trim()) {
                  setFormError("Reason is required.");
                  return;
                }
                issueMutation.mutate({
                  enrollmentId: selectedEnrollment.enrollmentId,
                  data: {
                    type: actionType,
                    reason: actionReason.trim(),
                  },
                });
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block font-semibold text-text-muted uppercase tracking-wider mb-1.5">
                  Action Order Severity *
                </label>
                <select
                  className="w-full rounded-control border border-border-default bg-surface-base px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-action-primary/20"
                  value={actionType}
                  onChange={(e) =>
                    setActionType(
                      e.target.value as "warning" | "probation" | "suspension" | "disqualification"
                    )
                  }
                >
                  <option value="warning">Warning — Formal academic notification</option>
                  <option value="probation">Probation — Conditional enrollment</option>
                  <option value="suspension">Suspension — Temporary learning freeze</option>
                  <option value="disqualification">Disqualification — Permanent expulsion</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-text-muted uppercase tracking-wider mb-1.5">
                  Administrative Reason & Evidence *
                </label>
                <textarea
                  className="w-full rounded-control border border-border-default bg-surface-base px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-action-primary/20 min-h-[90px]"
                  placeholder="State the observed policy violation, dates, and administrative findings..."
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-border-default">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setIssueModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="danger"
                  size="sm"
                  disabled={issueMutation.isPending}
                >
                  {issueMutation.isPending ? "Executing..." : "Enforce Disciplinary Action"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
