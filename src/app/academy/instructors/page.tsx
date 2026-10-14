"use client";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Users,
  Search,
  ArrowRight,
  UserMinus,
  RefreshCw,
  Plus,
} from "lucide-react";
import {
  listInstructors,
  listInstructorAssignments,
  changeInstructor,
  type Instructor,
  type InstructorAssignment,
  type InstructorChange,
} from "@/lib/api/instructors";
import { listWorkforceMembers } from "@/lib/api/workforce";
import { listCohorts, listCohortCourses } from "@/lib/api/academy";
import { Dialog } from "@/components/ui/dialog";
import { QueryState } from "@/components/ui/query-state";
import { isKybernApiError } from "@/lib/errors";
import { useAuth } from "@/hooks/use-auth";

export default function InstructorsPage() {
  const [search, setSearch] = useState(""),
    [draftSearch, setDraftSearch] = useState(""),
    [offset, setOffset] = useState(0),
    [selected, setSelected] = useState<Instructor | null>(null);
  const [notice, setNotice] = useState("");
  const { isAuthenticated } = useAuth();
  const query = useQuery({
    queryKey: ["admin", "instructors", search, offset],
    queryFn: () => listInstructors(search, offset),
    enabled: isAuthenticated,
    retry: false,
  });
  const staff = useQuery({
    queryKey: ["workforce", "directory-people"],
    queryFn: () => listWorkforceMembers({ limit: 100 }),
    enabled: isAuthenticated,
    retry: false,
  });
  const staffName = (userId: string) => {
    const profile = staff.data?.data.find(
      (member) => member.identityUserId === userId,
    )?.identity;
    return (
      profile?.displayName ||
      [profile?.firstName, profile?.lastName].filter(Boolean).join(" ")
    );
  };
  return (
    <div className="stack">
      <header className="pagehead between">
        <div>
          <div className="eyebrow">ACADEMY MANAGEMENT · PEOPLE</div>
          <h1>The people behind the learning.</h1>
          <p>
            Manage instructor access, course assignments, and teaching
            handovers.
          </p>
        </div>
        <Link className="btn primary" href="/invitations">
          <Plus />
          Invite instructor
        </Link>
      </header>
      {notice && (
        <p className="notice success" role="status">
          {notice}
        </p>
      )}
      <section className="card pad">
        <div className="between wrap">
          <div className="row">
            <Users />
            <div>
              <h2>Instructor directory</h2>
              <p className="small muted">
                Instructor accounts, including those without a course.
              </p>
            </div>
          </div>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              setOffset(0);
              setSearch(draftSearch.trim());
            }}
          >
            <label className="sr-only" htmlFor="instructor-search">
              Search instructors by email
            </label>
            <input
              id="instructor-search"
              type="search"
              className="input"
              maxLength={200}
              placeholder="Search by email…"
              value={draftSearch}
              onChange={(e) => setDraftSearch(e.target.value)}
            />
            <button className="btn" aria-label="Search instructors">
              <Search />
            </button>
          </form>
        </div>
      </section>
      {query.isPending || query.isError ? (
        <QueryState
          loading={query.isPending}
          error={query.error}
          retry={() => void query.refetch()}
        />
      ) : (
        <section className="card">
          <div className="cardhead between">
            <h2>{query.data.meta.total} instructors</h2>
            <span className="small muted">
              Access and assignments are managed separately
            </span>
          </div>
          {query.data.data.length ? (
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>Instructor</th>
                    <th>Account</th>
                    <th>Instructor access</th>
                    <th>Current assignments</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {query.data.data.map((i) => (
                    <tr key={i.userId}>
                      <td>
                        <strong>{staffName(i.userId) || i.email}</strong>
                        {staffName(i.userId) && <small>{i.email}</small>}
                      </td>
                      <td>{i.status}</td>
                      <td>
                        <span
                          className={`pill ${i.accessActive ? "green" : ""}`}
                        >
                          {i.accessActive ? "Granted" : "Removed / expired"}
                        </span>
                      </td>
                      <td>{i.assignments}</td>
                      <td>
                        <button
                          className="btn quiet"
                          onClick={() => setSelected(i)}
                        >
                          Manage
                          <ArrowRight />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty">
              <Users />
              <h2>
                {search ? "No matching instructors." : "No instructors yet."}
              </h2>
              <p>
                {search
                  ? "Try another email address."
                  : "Invite your first instructor to start staffing courses."}
              </p>
            </div>
          )}
          <div className="tablefooter">
            <span>
              {query.data.meta.total
                ? `${offset + 1}–${offset + query.data.data.length} of ${query.data.meta.total}`
                : "No results"}
            </span>
            <div className="row">
              <button
                className="btn"
                disabled={!offset}
                onClick={() => setOffset(offset - 20)}
              >
                Previous
              </button>
              <button
                className="btn"
                disabled={offset + 20 >= query.data.meta.total}
                onClick={() => setOffset(offset + 20)}
              >
                Next
              </button>
            </div>
          </div>
        </section>
      )}
      {selected && (
        <InstructorManager
          instructor={selected}
          onClose={() => setSelected(null)}
          onRemoved={() => {
            setNotice(
              "Instructor access removed. Teaching history and unrelated roles are retained.",
            );
            setSelected(null);
          }}
        />
      )}
    </div>
  );
}
function InstructorManager({
  instructor,
  onClose,
  onRemoved,
}: {
  instructor: Instructor;
  onClose: () => void;
  onRemoved: () => void;
}) {
  const { user } = useAuth();
  const cache = useQueryClient();
  const [offset, setOffset] = useState(0),
    [action, setAction] = useState<InstructorChange["operation"] | null>(null),
    [assignment, setAssignment] = useState<InstructorAssignment | null>(null),
    [reason, setReason] = useState(""),
    [replacement, setReplacement] = useState(""),
    [course, setCourse] = useState(""),
    [message, setMessage] = useState("");
  const [replacementSearch, setReplacementSearch] = useState(""),
    [replacementOffset, setReplacementOffset] = useState(0);
  const query = useQuery({
    queryKey: ["admin", "instructor-assignments", instructor.userId, offset],
    queryFn: () => listInstructorAssignments(instructor.userId, offset),
    retry: false,
  });
  const [cohortId, setCohortId] = useState("");
  const [cohortOffset, setCohortOffset] = useState(0);
  const [courseOffset, setCourseOffset] = useState(0);
  const cohorts = useQuery({
    queryKey: ["academy", "staffing-cohorts", cohortOffset],
    queryFn: () => listCohorts({ limit: 20, offset: cohortOffset }),
    enabled: action === "assign-assistant",
    retry: false,
  });
  const courses = useQuery({
    queryKey: ["academy", "staffing-courses", cohortId, courseOffset],
    queryFn: () =>
      listCohortCourses(cohortId, { limit: 20, offset: courseOffset }),
    enabled: action === "assign-assistant" && !!cohortId,
    retry: false,
  });
  const replacements = useQuery({
    queryKey: [
      "admin",
      "instructor-replacements",
      replacementSearch,
      replacementOffset,
    ],
    queryFn: () => listInstructors(replacementSearch, replacementOffset),
    enabled: action === "replace-lead",
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: (change: InstructorChange) =>
      changeInstructor(instructor.userId, change),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ["admin"] });
      await cache.invalidateQueries({ queryKey: ["academy"] });
      setMessage(
        action === "revoke-access"
          ? "Instructor access removed. Other account roles and teaching history are retained."
          : "Course staffing updated.",
      );
      setAction(null);
      if (action === "revoke-access") onRemoved();
    },
  });
  const start = (
    next: InstructorChange["operation"],
    item: InstructorAssignment | null = null,
  ) => {
    setAction(next);
    setAssignment(item);
    setReason("");
    setReplacement("");
    setCourse("");
    setMessage("");
    mutation.reset();
  };
  const hasLead = query.data?.data.some(
    (a) => !a.revokedAt && a.role === "lead" && a.courseStatus !== "archived",
  );
  const replacementOptions =
    replacements.data?.data.filter(
      (i) =>
        i.userId !== instructor.userId &&
        i.accessActive &&
        i.status === "active",
    ) || [];
  return (
    <Dialog
      open
      onClose={onClose}
      busy={mutation.isPending}
      title={instructor.email}
    >
      {message && (
        <p className="notice success" role="status">
          {message}
        </p>
      )}
      {!action ? (
        <>
          <p className="small muted mb-5">
            Review teaching responsibilities before changing access. Assignment
            history stays available after removal.
          </p>
          <div className="between wrap mb-5">
            <h3>Course assignments</h3>
            <button
              className="btn"
              disabled={
                !instructor.accessActive || instructor.status !== "active"
              }
              onClick={() => start("assign-assistant")}
            >
              <Plus />
              Assign assistant
            </button>
          </div>
          {query.isPending || query.isError ? (
            <QueryState
              loading={query.isPending}
              error={query.error}
              retry={() => void query.refetch()}
            />
          ) : (
            <>
              {query.data.data.length ? (
                query.data.data.map((a) => (
                  <article className="card pad mb-3" key={a.id}>
                    <div className="between wrap">
                      <div>
                        <strong>{a.courseName}</strong>
                        <p className="small muted">
                          {a.role === "lead"
                            ? "Lead instructor"
                            : "Assistant instructor"}{" "}
                          ·{" "}
                          {a.revokedAt
                            ? "Assignment ended"
                            : a.courseStatus === "archived"
                              ? "Archived course"
                              : "Current assignment"}
                        </p>
                      </div>
                      {!a.revokedAt && a.courseStatus !== "archived" && (
                        <button
                          className="btn"
                          onClick={() =>
                            start(
                              a.role === "lead"
                                ? "replace-lead"
                                : "remove-assignment",
                              a,
                            )
                          }
                        >
                          {a.role === "lead" ? <RefreshCw /> : <UserMinus />}
                          {a.role === "lead" ? "Replace lead" : "Remove"}
                        </button>
                      )}
                    </div>
                    {a.revokedAt && (
                      <p className="small muted">
                        Ended {new Date(a.revokedAt).toLocaleDateString()}
                      </p>
                    )}
                  </article>
                ))
              ) : (
                <div className="empty">
                  <h3>No course assignments.</h3>
                  <p>This instructor has not been assigned to a course.</p>
                </div>
              )}
              <div className="row justify-end mb-5">
                <button
                  className="btn"
                  disabled={!offset}
                  onClick={() => setOffset(offset - 20)}
                >
                  Previous
                </button>
                <span className="small muted">
                  {offset + query.data.data.length} of {query.data.meta.total}
                </span>
                <button
                  className="btn"
                  disabled={offset + 20 >= query.data.meta.total}
                  onClick={() => setOffset(offset + 20)}
                >
                  Next
                </button>
              </div>
            </>
          )}
          <section className="card pad">
            <h3>Remove instructor access</h3>
            <p className="small muted mt-3 mb-5">
              Ends Academy instructor permissions and assistant assignments.
              Replace leads on all current courses first. Archived course
              history, student access, and other roles are retained.
            </p>
            {hasLead && (
              <p className="notice mb-3">
                Replace the current course leads before removing access.
              </p>
            )}
            <button
              className="btn danger"
              disabled={
                !instructor.accessActive ||
                user?.id === instructor.userId ||
                hasLead ||
                query.isPending ||
                query.isError
              }
              onClick={() => start("revoke-access")}
            >
              <UserMinus />
              Remove instructor access
            </button>
          </section>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!action || !reason.trim()) return;
            mutation.mutate({
              operation: action,
              reason: reason.trim(),
              ...(assignment
                ? { assignmentId: assignment.id, courseId: assignment.courseId }
                : {}),
              ...(action === "replace-lead"
                ? { replacementUserId: replacement }
                : {}),
              ...(action === "assign-assistant"
                ? { courseId: course.trim() }
                : {}),
            });
          }}
        >
          <h3>
            {action === "replace-lead"
              ? "Hand over course leadership"
              : action === "remove-assignment"
                ? "Remove course assignment"
                : action === "assign-assistant"
                  ? "Assign to a course"
                  : "Remove instructor access"}
          </h3>
          <p className="small muted mt-3 mb-5">
            {assignment?.courseName || instructor.email}
          </p>
          <fieldset disabled={mutation.isPending} className="border-0 p-0 m-0">
            {action === "remove-assignment" && (
              <p className="notice mb-5">
                This ends the instructor’s teaching access to this course. Their
                other course assignments and existing teaching history are
                retained.
              </p>
            )}
            {action === "replace-lead" && (
              <>
                <p className="notice mb-5">
                  The new lead takes over immediately. Existing curriculum and
                  submission history remain with the course.
                </p>
                <label className="formfield">
                  Find replacement
                  <input
                    type="search"
                    maxLength={200}
                    value={replacementSearch}
                    onChange={(e) => {
                      setReplacementSearch(e.target.value);
                      setReplacementOffset(0);
                      setReplacement("");
                    }}
                    placeholder="Search instructor email"
                  />
                </label>
                {replacements.isPending ? (
                  <p role="status">Loading instructors…</p>
                ) : replacements.isError ? (
                  <QueryState
                    loading={false}
                    error={replacements.error}
                    retry={() => void replacements.refetch()}
                  />
                ) : (
                  <>
                    <label className="formfield">
                      New lead
                      <select
                        required
                        value={replacement}
                        onChange={(e) => setReplacement(e.target.value)}
                      >
                        <option value="">Select an active instructor</option>
                        {replacementOptions.map((i) => (
                          <option key={i.userId} value={i.userId}>
                            {i.email}
                          </option>
                        ))}
                      </select>
                    </label>
                    {replacementOptions.length === 0 && (
                      <p className="notice mb-5" role="status">
                        No eligible replacement on this page. Search for another
                        instructor or check the next page. If nobody is
                        available, invite an instructor and complete their
                        account setup first.
                      </p>
                    )}
                    <div className="row mb-5">
                      <button
                        type="button"
                        className="btn"
                        disabled={!replacementOffset}
                        onClick={() => {
                          setReplacement("");
                          setReplacementOffset(replacementOffset - 20);
                        }}
                      >
                        Previous instructors
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={
                          replacementOffset + 20 >=
                          (replacements.data?.meta.total || 0)
                        }
                        onClick={() => {
                          setReplacement("");
                          setReplacementOffset(replacementOffset + 20);
                        }}
                      >
                        More instructors
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
            {action === "assign-assistant" && (
              <>
                {cohorts.isError ? (
                  <QueryState
                    loading={false}
                    error={cohorts.error}
                    retry={() => void cohorts.refetch()}
                  />
                ) : (
                  <>
                    <label className="formfield">
                      Cohort
                      <select
                        required
                        value={cohortId}
                        onChange={(e) => {
                          setCohortId(e.target.value);
                          setCourse("");
                          setCourseOffset(0);
                        }}
                      >
                        <option value="">
                          {cohorts.isPending
                            ? "Loading cohorts…"
                            : "Select a cohort"}
                        </option>
                        {cohorts.data?.data.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="row mb-5">
                      <button
                        type="button"
                        className="btn"
                        disabled={!cohortOffset}
                        onClick={() => {
                          setCohortOffset(cohortOffset - 20);
                          setCohortId("");
                          setCourse("");
                        }}
                      >
                        Previous cohorts
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={
                          cohortOffset + 20 >= (cohorts.data?.meta.total || 0)
                        }
                        onClick={() => {
                          setCohortOffset(cohortOffset + 20);
                          setCohortId("");
                          setCourse("");
                        }}
                      >
                        More cohorts
                      </button>
                    </div>
                  </>
                )}
                {cohortId &&
                  (courses.isError ? (
                    <QueryState
                      loading={false}
                      error={courses.error}
                      retry={() => void courses.refetch()}
                    />
                  ) : (
                    <>
                      <label className="formfield">
                        Course
                        <select
                          required
                          value={course}
                          onChange={(e) => setCourse(e.target.value)}
                        >
                          <option value="">
                            {courses.isPending
                              ? "Loading courses…"
                              : "Select a course"}
                          </option>
                          {courses.data?.data
                            .filter((c) => c.status !== "archived")
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                        </select>
                      </label>
                      <div className="row mb-5">
                        <button
                          type="button"
                          className="btn"
                          disabled={!courseOffset}
                          onClick={() => {
                            setCourseOffset(courseOffset - 20);
                            setCourse("");
                          }}
                        >
                          Previous courses
                        </button>
                        <button
                          type="button"
                          className="btn"
                          disabled={
                            courseOffset + 20 >= (courses.data?.meta.total || 0)
                          }
                          onClick={() => {
                            setCourseOffset(courseOffset + 20);
                            setCourse("");
                          }}
                        >
                          More courses
                        </button>
                      </div>
                    </>
                  ))}
              </>
            )}
            {action === "revoke-access" && (
              <p className="notice mb-5">
                This removes instructor access from Kybern Academy. It does not
                delete the person’s account or their historical work. Restoring
                access requires a separate administrator review; this removal
                does not create a new invitation.
              </p>
            )}
            <label className="formfield">
              Reason
              <textarea
                required
                maxLength={500}
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Record why this change is being made…"
              />
            </label>
            {mutation.isError && (
              <p className="formerror" role="alert">
                {isKybernApiError(mutation.error) &&
                mutation.error.status === 409
                  ? "The change conflicts with current access or staffing. Refresh the directory, replace remaining course leads, and check for separate administrator access."
                  : mutation.error.message}
              </p>
            )}
            <div className="row justify-end">
              <button
                className="btn"
                type="button"
                onClick={() => setAction(null)}
              >
                Back
              </button>
              <button
                className={`btn ${action === "revoke-access" || action === "remove-assignment" ? "danger" : "primary"}`}
                disabled={
                  mutation.isPending ||
                  !reason.trim() ||
                  (action === "replace-lead" && !replacement) ||
                  (action === "assign-assistant" && !course)
                }
              >
                {mutation.isPending
                  ? "Saving…"
                  : action === "revoke-access"
                    ? "Confirm removal"
                    : action === "remove-assignment"
                      ? "Remove assignment"
                      : "Save staffing change"}
              </button>
            </div>
          </fieldset>
        </form>
      )}
    </Dialog>
  );
}
