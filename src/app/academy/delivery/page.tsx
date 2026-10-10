"use client";
import { QueryState } from "@/components/ui/query-state";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  getAcademyOverviewReport,
  listCourseClassSessions,
  listCourseCurricula,
  getCurriculumContent,
  createClassSession,
  rescheduleClassSession,
  cancelClassSession,
  addClassSessionRecording,
} from "@/lib/api/academy";
import type { components } from "@/lib/api/schema";
import { isKybernApiError } from "@/lib/errors";
import {
  Video,
  Calendar,
  Check,
  Plus,
  ArrowRight,
  X,
  AlertCircle,
  Clock,
  ExternalLink,
  Users,
  BookOpen,
  Loader2,
  RefreshCw,
  AlertTriangle,
  History,
} from "lucide-react";

type ClassSession = components["schemas"]["ClassSession"];
type CurriculumWeek = components["schemas"]["CurriculumWeek"];

export default function DeliveryOperationsPage() {
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();

  const [courseChoice, setSelectedCourseId] = React.useState<string>("");
  const [filter, setFilter] = React.useState<
    "all" | "scheduled" | "live" | "completed" | "cancelled"
  >("all");

  // Detail Modal
  const [activeSession, setActiveSession] = React.useState<ClassSession | null>(
    null,
  );
  const [detailTab, setDetailTab] = React.useState<
    "details" | "recordings" | "history"
  >("details");

  // Form Modals
  const [scheduleModalOpen, setScheduleModalOpen] = React.useState(false);
  const [rescheduleModalOpen, setRescheduleModalOpen] = React.useState(false);
  const [actionModal, setActionModal] = React.useState<{
    session: ClassSession;
    kind: "cancel" | "recording";
  } | null>(null);

  // Form Fields - Schedule
  const [weekChoice, setNewWeekId] = React.useState("");
  const [newTitle, setNewTitle] = React.useState("");
  const [newUrl, setNewUrl] = React.useState("");
  const [newStart, setNewStart] = React.useState("");
  const [newEnd, setNewEnd] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);

  // Form Fields - Reschedule
  const [rescheduleStart, setRescheduleStart] = React.useState("");
  const [rescheduleEnd, setRescheduleEnd] = React.useState("");
  const [rescheduleReason, setRescheduleReason] = React.useState("");
  const [rescheduleError, setRescheduleError] = React.useState<string | null>(
    null,
  );

  // Action fields
  const [actionReason, setActionReason] = React.useState("");
  const [recordingTitle, setRecordingTitle] = React.useState("");
  const [recordingUrl, setRecordingUrl] = React.useState("");
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  // Query: Academy overview courses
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
    : (courses[0]?.course.id ?? "");

  const activeCourseItem = courses.find(
    (c) => c.course.id === selectedCourseId,
  );
  const selectedCourse = activeCourseItem?.course;

  // Query: Sessions for selected course
  const {
    data: sessionsData,
    isLoading: sessionsLoading,
    error: sessionsError,
  } = useQuery({
    queryKey: ["course-sessions", selectedCourseId],
    queryFn: () => listCourseClassSessions(selectedCourseId),
    enabled: !!selectedCourseId,
  });

  const sessions: ClassSession[] = sessionsData?.data || [];

  // Query: Curricula to get approved version for week selection
  const { data: curriculaData } = useQuery({
    queryKey: ["curricula", selectedCourseId],
    queryFn: () => listCourseCurricula(selectedCourseId),
    enabled: !!selectedCourseId,
  });

  const approvedVersion =
    curriculaData?.data?.find((c) => c.status === "approved") ||
    curriculaData?.data?.[0];

  // Query: Curriculum content to get weeks
  const { data: contentData } = useQuery({
    queryKey: ["curriculum-content", approvedVersion?.id],
    queryFn: () => getCurriculumContent(approvedVersion!.id),
    enabled: !!approvedVersion?.id,
  });

  const weeks: CurriculumWeek[] = contentData?.data?.weeks || [];

  const newWeekId = weeks.some((w) => w.id === weekChoice)
    ? weekChoice
    : (weeks[0]?.id ?? "");

  const formatDateWAT = (v: string) => {
    try {
      const d = new Date(v);
      return d.toLocaleString("en-GB", {
        timeZone: "Africa/Lagos",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return v;
    }
  };

  const filteredSessions = sessions
    .filter((s) => (filter === "all" ? true : s.status === filter))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  const scheduledCount = sessions.filter(
    (s) => s.status === "scheduled",
  ).length;
  const liveCount = sessions.filter((s) => s.status === "live").length;
  const completedCount = sessions.filter(
    (s) => s.status === "completed",
  ).length;
  const cancelledCount = sessions.filter(
    (s) => s.status === "cancelled",
  ).length;
  const recordingLinksCount = sessions.reduce(
    (acc, s) => acc + (s.recordings?.length || 0),
    0,
  );

  // Mutation: Create Class Session
  const createMutation = useMutation({
    mutationFn: async (vars: {
      curriculumWeekId: string;
      title: string;
      meetingUrl: string;
      startsAt: string;
      endsAt: string;
    }) => {
      return createClassSession(selectedCourseId, vars);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["course-sessions", selectedCourseId],
      });
      queryClient.invalidateQueries({ queryKey: ["academy-overview"] });
      setScheduleModalOpen(false);
      setNewTitle("");
      setNewUrl("");
      setNewStart("");
      setNewEnd("");
      setToastMessage("Class session scheduled successfully.");
      setTimeout(() => setToastMessage(null), 4000);
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        setFormError(err.message);
      } else {
        setFormError(
          "Failed to schedule class session. Please check your inputs.",
        );
      }
    },
  });

  // Mutation: Reschedule Class Session
  const rescheduleMutation = useMutation({
    mutationFn: async (vars: {
      sessionId: string;
      expectedUpdatedAt: string;
      startsAt: string;
      endsAt: string;
      reason: string;
    }) => {
      return rescheduleClassSession(vars.sessionId, {
        expectedUpdatedAt: vars.expectedUpdatedAt,
        startsAt: vars.startsAt,
        endsAt: vars.endsAt,
        reason: vars.reason,
      });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["course-sessions", selectedCourseId],
      });
      setActiveSession(data.data);
      setRescheduleModalOpen(false);
      setRescheduleReason("");
      setToastMessage("Class session rescheduled.");
      setTimeout(() => setToastMessage(null), 4000);
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        setRescheduleError(err.message);
      } else {
        setRescheduleError("Failed to reschedule session.");
      }
    },
  });

  // Mutation: Cancel Class Session
  const cancelMutation = useMutation({
    mutationFn: async (vars: {
      sessionId: string;
      expectedUpdatedAt: string;
      reason: string;
    }) => {
      return cancelClassSession(vars.sessionId, {
        expectedUpdatedAt: vars.expectedUpdatedAt,
        reason: vars.reason,
      });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["course-sessions", selectedCourseId],
      });
      setActiveSession(data.data);
      setActionModal(null);
      setActionReason("");
      setToastMessage("Class session cancelled.");
      setTimeout(() => setToastMessage(null), 4000);
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        setActionError(err.message);
      } else {
        setActionError("Failed to cancel session.");
      }
    },
  });

  // Mutation: Add Session Recording
  const recordingMutation = useMutation({
    mutationFn: async (vars: {
      sessionId: string;
      expectedUpdatedAt: string;
      title: string;
      url: string;
    }) => {
      return addClassSessionRecording(vars.sessionId, {
        expectedUpdatedAt: vars.expectedUpdatedAt,
        title: vars.title,
        url: vars.url,
      });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["course-sessions", selectedCourseId],
      });
      setActiveSession(data.data);
      setActionModal(null);
      setRecordingTitle("");
      setRecordingUrl("");
      setToastMessage("Session recording published.");
      setTimeout(() => setToastMessage(null), 4000);
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        setActionError(err.message);
      } else {
        setActionError("Failed to publish recording.");
      }
    },
  });

  const handleCreateSession = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!newWeekId) {
      setFormError("Please select a curriculum week for this session.");
      return;
    }
    if (!newTitle.trim()) {
      setFormError("Please enter a session title.");
      return;
    }
    if (!newUrl.trim()) {
      setFormError("Please enter a meeting link.");
      return;
    }

    const startMs = Date.parse(newStart);
    const endMs = Date.parse(newEnd);

    if (isNaN(startMs) || isNaN(endMs) || endMs <= startMs) {
      setFormError("The session end time must be after the start time.");
      return;
    }

    const durationMinutes = (endMs - startMs) / 60000;
    if (durationMinutes < 15 || durationMinutes > 720) {
      setFormError("A live class must last between 15 minutes and 12 hours.");
      return;
    }

    createMutation.mutate({
      curriculumWeekId: newWeekId,
      title: newTitle.trim(),
      meetingUrl: newUrl.trim(),
      startsAt: new Date(newStart).toISOString(),
      endsAt: new Date(newEnd).toISOString(),
    });
  };

  const handleRescheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRescheduleError(null);

    if (!activeSession) return;
    if (!rescheduleReason.trim()) {
      setRescheduleError("Please provide a reason for rescheduling.");
      return;
    }

    const startMs = Date.parse(rescheduleStart);
    const endMs = Date.parse(rescheduleEnd);

    if (isNaN(startMs) || isNaN(endMs) || endMs <= startMs) {
      setRescheduleError("The end time must be after the start time.");
      return;
    }

    rescheduleMutation.mutate({
      sessionId: activeSession.id,
      expectedUpdatedAt: activeSession.updatedAt,
      startsAt: new Date(rescheduleStart).toISOString(),
      endsAt: new Date(rescheduleEnd).toISOString(),
      reason: rescheduleReason.trim(),
    });
  };

  const handleActionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);

    if (!actionModal) return;

    if (actionModal.kind === "cancel") {
      if (!actionReason.trim()) {
        setActionError("Please provide a cancellation reason.");
        return;
      }
      cancelMutation.mutate({
        sessionId: actionModal.session.id,
        expectedUpdatedAt: actionModal.session.updatedAt,
        reason: actionReason.trim(),
      });
    } else {
      if (!recordingTitle.trim() || !recordingUrl.trim()) {
        setActionError("Both recording title and URL are required.");
        return;
      }
      recordingMutation.mutate({
        sessionId: actionModal.session.id,
        expectedUpdatedAt: actionModal.session.updatedAt,
        title: recordingTitle.trim(),
        url: recordingUrl.trim(),
      });
    }
  };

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
          <span className="eyebrow">ACADEMY MANAGEMENT · DELIVERY</span>
          <h1>Keep every live class on track.</h1>
          <p>
            Coordinate the schedule, publish recordings, and review live
            delivery sessions.
          </p>
        </div>
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            setFormError(null);
            setScheduleModalOpen(true);
          }}
          disabled={!selectedCourseId}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Schedule a class</span>
        </button>
      </div>

      {/* Course Selector Top Card */}
      <section className="card p-4 mb-6">
        <div className="between wrap gap-4">
          <label className="formfield m-0 min-w-[280px]">
            Active Course
            {overviewLoading ? (
              <div className="row text-sm text-muted mt-2">
                <Loader2 className="w-4 h-4 animate-spin text-accent" />
                <span>Loading courses...</span>
              </div>
            ) : courses.length === 0 ? (
              <p className="text-sm text-muted mt-2">No courses available.</p>
            ) : (
              <select
                value={selectedCourseId}
                onChange={(e) => {
                  setSelectedCourseId(e.target.value);
                  setFilter("all");
                  setActiveSession(null);
                }}
              >
                {courses.map((item) => (
                  <option key={item.course.id} value={item.course.id}>
                    {item.course.code} — {item.course.name} (
                    {item.course.status})
                  </option>
                ))}
              </select>
            )}
          </label>

          {selectedCourse && (
            <div>
              <div className="row gap-2">
                <span
                  className={`pill ${
                    selectedCourse.status === "published"
                      ? "green"
                      : selectedCourse.status === "draft"
                        ? "gold"
                        : ""
                  }`}
                >
                  {selectedCourse.status}
                </span>
                <span className="pill quiet">
                  {weeks.length} syllabus weeks
                </span>
              </div>
              <p className="small muted mt-2">
                Times formatted in West Africa Time (WAT)
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Stats */}
      <div className="stats">
        <div className="card stat">
          <div className="between">
            <span className="eyebrow">SCHEDULED</span>
            <Calendar className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{scheduledCount}</div>
          <div className="description">Upcoming live classes</div>
        </div>

        <div className="card stat">
          <div className="between">
            <span className="eyebrow">LIVE NOW</span>
            <Clock className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{liveCount}</div>
          <div className="description">Active sessions in progress</div>
        </div>

        <div className="card stat">
          <div className="between">
            <span className="eyebrow">COMPLETED</span>
            <Check className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{completedCount}</div>
          <div className="description">Delivered classes</div>
        </div>

        <div className="card stat">
          <div className="between">
            <span className="eyebrow">RECORDINGS</span>
            <Video className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{recordingLinksCount}</div>
          <div className="description">Published recordings</div>
        </div>
      </div>

      {/* Sessions Card */}
      <section className="card">
        <div className="toolbar between wrap">
          <div className="row wrap gap-2">
            {(
              ["all", "scheduled", "live", "completed", "cancelled"] as const
            ).map((f) => (
              <button
                key={f}
                type="button"
                className={`btn ${filter === f ? "primary" : "quiet"}`}
                onClick={() => setFilter(f)}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
          <span className="small muted">
            {filteredSessions.length} sessions
          </span>
        </div>

        {sessionsLoading ? (
          <div className="p-12 text-center text-muted row justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-accent" />
            <span>Loading class delivery sessions...</span>
          </div>
        ) : sessionsError ? (
          <div className="p-8 text-center text-red-600 space-y-2">
            <AlertCircle className="w-6 h-6 mx-auto text-red-500" />
            <p>Could not load sessions for this course.</p>
          </div>
        ) : filteredSessions.length === 0 ? (
          <div className="empty">
            <span className="tileicon">
              <Calendar className="w-6 h-6" />
            </span>
            <h2>No sessions found</h2>
            <p>
              {filter === "all"
                ? "No live classes scheduled for this course yet. Use the button above to schedule a session."
                : `No sessions found with status "${filter}".`}
            </p>
          </div>
        ) : (
          filteredSessions.map((s) => {
            const weekObj = weeks.find((w) => w.id === s.curriculumWeekId);
            return (
              <article
                key={s.id}
                className="pad between wrap border-t border-border-default gap-6"
              >
                <div className="row gap-4">
                  <span className="tileicon">
                    <Video className="w-4 h-4" />
                  </span>
                  <div>
                    <span className="eyebrow">
                      {weekObj
                        ? `WEEK ${String(weekObj.position).padStart(2, "0")} · ${weekObj.title}`
                        : "LIVE CLASS"}
                    </span>
                    <h3 className="my-1 text-sm font-semibold">{s.title}</h3>
                    <p className="small muted">
                      {formatDateWAT(s.startsAt)} – {formatDateWAT(s.endsAt)} ·{" "}
                      {s.recordings?.length || 0} recording
                      {s.recordings?.length === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>

                <div className="row gap-3">
                  <span
                    className={`pill ${
                      s.status === "completed"
                        ? "green"
                        : s.status === "cancelled"
                          ? "red"
                          : s.status === "live"
                            ? "gold"
                            : ""
                    }`}
                  >
                    {s.status}
                  </span>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setActiveSession(s);
                      setDetailTab("details");
                    }}
                  >
                    <span>Inspect</span>
                    <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </button>
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Session Details Modal */}
      {activeSession && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setActiveSession(null)}
        >
          <div
            className="card modal wide max-h-[90vh] overflow-y-auto p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="between">
              <div>
                <h2>{activeSession.title}</h2>
                <span className="small muted mt-1 block">
                  {selectedCourse?.name || "Course"} · Session ID:{" "}
                  <code className="mono">{activeSession.id}</code>
                </span>
              </div>
              <div className="row gap-3">
                <span
                  className={`pill ${
                    activeSession.status === "completed"
                      ? "green"
                      : activeSession.status === "cancelled"
                        ? "red"
                        : activeSession.status === "live"
                          ? "gold"
                          : ""
                  }`}
                >
                  {activeSession.status}
                </span>
                <button
                  type="button"
                  className="iconbtn"
                  onClick={() => setActiveSession(null)}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Tab navigation */}
            <div className="tabbar">
              <button
                type="button"
                className={`tab ${detailTab === "details" ? "active" : ""}`}
                onClick={() => setDetailTab("details")}
              >
                Session details
              </button>
              <button
                type="button"
                className={`tab ${detailTab === "recordings" ? "active" : ""}`}
                onClick={() => setDetailTab("recordings")}
              >
                Recordings ({activeSession.recordings?.length || 0})
              </button>
              <button
                type="button"
                className={`tab ${detailTab === "history" ? "active" : ""}`}
                onClick={() => setDetailTab("history")}
              >
                Reschedule history ({activeSession.reschedules?.length || 0})
              </button>
            </div>

            {/* Tab 1: Details */}
            {detailTab === "details" && (
              <div className="space-y-4">
                <dl className="detailgrid">
                  <div>
                    <dt>Course</dt>
                    <dd>{selectedCourse?.name || "—"}</dd>
                  </div>
                  <div>
                    <dt>Curriculum Week</dt>
                    <dd>
                      {weeks.find(
                        (w) => w.id === activeSession.curriculumWeekId,
                      )?.title || activeSession.curriculumWeekId}
                    </dd>
                  </div>
                  <div>
                    <dt>Starts</dt>
                    <dd>{formatDateWAT(activeSession.startsAt)}</dd>
                  </div>
                  <div>
                    <dt>Ends</dt>
                    <dd>{formatDateWAT(activeSession.endsAt)}</dd>
                  </div>
                  <div className="full">
                    <dt>Meeting Link</dt>
                    <dd className="break-all font-mono text-xs flex items-center gap-2">
                      {activeSession.meetingUrl ? (
                        <>
                          <a
                            href={activeSession.meetingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-accent hover:underline flex items-center gap-1"
                          >
                            <span>{activeSession.meetingUrl}</span>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          </a>
                        </>
                      ) : (
                        "—"
                      )}
                    </dd>
                  </div>
                </dl>

                {activeSession.status === "cancelled" && (
                  <div className="notice error">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>
                      Cancelled:{" "}
                      {activeSession.cancellationReason ||
                        "No reason specified."}
                    </span>
                  </div>
                )}

                <div className="row wrap gap-3 pt-3 border-t border-border-default">
                  {activeSession.status !== "cancelled" &&
                    activeSession.status !== "completed" && (
                      <>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            setRescheduleStart(
                              activeSession.startsAt.slice(0, 16),
                            );
                            setRescheduleEnd(activeSession.endsAt.slice(0, 16));
                            setRescheduleReason("");
                            setRescheduleError(null);
                            setRescheduleModalOpen(true);
                          }}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Reschedule session</span>
                        </button>
                        <button
                          type="button"
                          className="btn danger"
                          onClick={() =>
                            setActionModal({
                              session: activeSession,
                              kind: "cancel",
                            })
                          }
                        >
                          Cancel session
                        </button>
                      </>
                    )}
                </div>
              </div>
            )}

            {/* Tab 2: Recordings */}
            {detailTab === "recordings" && (
              <div className="space-y-4">
                <div className="between wrap">
                  <h3>Published recordings</h3>
                  {activeSession.status !== "cancelled" && (
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() =>
                        setActionModal({
                          session: activeSession,
                          kind: "recording",
                        })
                      }
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Publish recording</span>
                    </button>
                  )}
                </div>

                {!activeSession.recordings ||
                activeSession.recordings.length === 0 ? (
                  <div className="empty p-8 text-center text-muted">
                    <Video className="w-6 h-6 mx-auto mb-2 text-muted/50" />
                    <p className="text-sm font-medium">
                      No recordings published for this class yet.
                    </p>
                    <p className="text-xs mt-1">
                      Once the live recording is processed, publish the link for
                      learners.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {activeSession.recordings.map((rec) => (
                      <div
                        key={rec.id}
                        className="card pad between wrap border border-border-default"
                      >
                        <div>
                          <strong>{rec.title}</strong>
                          <span className="small muted block font-mono text-xs mt-1 truncate max-w-md">
                            {rec.url}
                          </span>
                        </div>
                        <a
                          href={rec.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn quiet"
                        >
                          <span>Open link</span>
                          <ExternalLink className="w-3.5 h-3.5 ml-1" />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: History */}
            {detailTab === "history" && (
              <div className="space-y-4">
                <h3>Schedule Modifications</h3>
                {!activeSession.reschedules ||
                activeSession.reschedules.length === 0 ? (
                  <div className="empty p-8 text-center text-muted">
                    <History className="w-6 h-6 mx-auto mb-2 text-muted/50" />
                    <p className="text-sm">Session has not been rescheduled.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {activeSession.reschedules.map((item, idx) => (
                      <div
                        key={item.id || idx}
                        className="card pad border border-border-default space-y-1 text-xs"
                      >
                        <div className="between">
                          <span className="font-semibold text-ink">
                            Modification #{idx + 1}
                          </span>
                          <span className="text-muted">
                            Actor: {item.actorUserId}
                          </span>
                        </div>
                        <p className="text-muted">
                          Originally scheduled from{" "}
                          {formatDateWAT(item.previousStartsAt)} to{" "}
                          {formatDateWAT(item.previousEndsAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Schedule Class Modal */}
      {scheduleModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setScheduleModalOpen(false)}
        >
          <div
            className="card modal p-6 space-y-4 max-w-lg w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="between">
              <h2>Schedule a class session</h2>
              <button
                type="button"
                className="iconbtn"
                onClick={() => setScheduleModalOpen(false)}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {weeks.length === 0 ? (
              <div className="p-4 rounded-lg bg-surface-subtle text-muted text-xs space-y-2">
                <AlertTriangle className="w-5 h-5 text-gold-text" />
                <p>
                  This course does not have an approved curriculum with weekly
                  modules yet. Please approve a curriculum version before
                  scheduling class sessions.
                </p>
              </div>
            ) : (
              <form onSubmit={handleCreateSession} className="space-y-4">
                <label className="formfield">
                  Syllabus Week
                  <select
                    value={newWeekId}
                    onChange={(e) => setNewWeekId(e.target.value)}
                    required
                  >
                    {weeks.map((w) => (
                      <option key={w.id} value={w.id}>
                        Week {w.position}: {w.title}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="formfield">
                  Session Title
                  <input
                    type="text"
                    placeholder="e.g. Distributed Consensus & Raft Deep Dive"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    required
                  />
                </label>

                <label className="formfield">
                  Meeting URL
                  <input
                    type="url"
                    placeholder="https://meet.google.com/..."
                    value={newUrl}
                    onChange={(e) => setNewUrl(e.target.value)}
                    required
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="formfield">
                    Starts (Local Time)
                    <input
                      type="datetime-local"
                      value={newStart}
                      onChange={(e) => setNewStart(e.target.value)}
                      required
                    />
                  </label>
                  <label className="formfield">
                    Ends (Local Time)
                    <input
                      type="datetime-local"
                      value={newEnd}
                      onChange={(e) => setNewEnd(e.target.value)}
                      required
                    />
                  </label>
                </div>

                {formError && (
                  <p className="formerror" role="alert">
                    {formError}
                  </p>
                )}

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setScheduleModalOpen(false)}
                    disabled={createMutation.isPending}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn primary"
                    disabled={createMutation.isPending}
                  >
                    {createMutation.isPending ? (
                      <span className="row gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Scheduling...</span>
                      </span>
                    ) : (
                      "Schedule session"
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleModalOpen && activeSession && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setRescheduleModalOpen(false)}
        >
          <div
            className="card modal p-6 space-y-4 max-w-md w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <h2>Reschedule Session</h2>
            <form onSubmit={handleRescheduleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="formfield">
                  New Start Time
                  <input
                    type="datetime-local"
                    value={rescheduleStart}
                    onChange={(e) => setRescheduleStart(e.target.value)}
                    required
                  />
                </label>
                <label className="formfield">
                  New End Time
                  <input
                    type="datetime-local"
                    value={rescheduleEnd}
                    onChange={(e) => setRescheduleEnd(e.target.value)}
                    required
                  />
                </label>
              </div>

              <label className="formfield">
                Reason for Rescheduling
                <textarea
                  rows={2}
                  placeholder="e.g. Instructor power outage or schedule adjustment"
                  value={rescheduleReason}
                  onChange={(e) => setRescheduleReason(e.target.value)}
                  required
                />
              </label>

              {rescheduleError && (
                <p className="formerror" role="alert">
                  {rescheduleError}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setRescheduleModalOpen(false)}
                  disabled={rescheduleMutation.isPending}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn primary"
                  disabled={rescheduleMutation.isPending}
                >
                  {rescheduleMutation.isPending
                    ? "Rescheduling..."
                    : "Confirm reschedule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Action Modal (Cancel or Publish Recording) */}
      {actionModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setActionModal(null)}
        >
          <div
            className="card modal p-6 space-y-4 max-w-md w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <h2>
              {actionModal.kind === "cancel"
                ? "Cancel class session"
                : "Publish session recording"}
            </h2>

            <form onSubmit={handleActionSubmit} className="space-y-4">
              {actionModal.kind === "cancel" ? (
                <label className="formfield">
                  Cancellation Reason
                  <textarea
                    rows={3}
                    placeholder="Explain to enrolled learners why this class session is cancelled."
                    value={actionReason}
                    onChange={(e) => setActionReason(e.target.value)}
                    required
                  />
                </label>
              ) : (
                <>
                  <label className="formfield">
                    Recording Title
                    <input
                      type="text"
                      placeholder="e.g. Week 1 Clinic · Architecture & Code Review"
                      value={recordingTitle}
                      onChange={(e) => setRecordingTitle(e.target.value)}
                      required
                    />
                  </label>
                  <label className="formfield">
                    Recording URL
                    <input
                      type="url"
                      placeholder="https://media.kybern.org/..."
                      value={recordingUrl}
                      onChange={(e) => setRecordingUrl(e.target.value)}
                      required
                    />
                  </label>
                </>
              )}

              {actionError && (
                <p className="formerror" role="alert">
                  {actionError}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setActionModal(null)}
                  disabled={
                    cancelMutation.isPending || recordingMutation.isPending
                  }
                >
                  Back
                </button>
                <button
                  type="submit"
                  className={`btn ${actionModal.kind === "cancel" ? "danger" : "primary"}`}
                  disabled={
                    cancelMutation.isPending || recordingMutation.isPending
                  }
                >
                  {cancelMutation.isPending || recordingMutation.isPending
                    ? "Submitting..."
                    : actionModal.kind === "cancel"
                      ? "Cancel session"
                      : "Publish recording"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
