"use client";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listCohorts,
  listCohortCourses,
  listCourseCurricula,
  publishCourse,
  changeCourseAdmissions,
} from "@/lib/api/academy";
import { CoursePaymentOptions } from "./course-payment-options";
import { Dialog } from "@/components/ui/dialog";

export function CourseManagementActions({
  courseId,
  cohortId,
}: {
  courseId: string;
  cohortId: string;
}) {
  const client = useQueryClient();
  const [confirmation, setConfirmation] = useState<
    "publish" | "open" | "close" | null
  >(null);
  const [versionChoice, setVersionChoice] = useState("");
  const [notice, setNotice] = useState("");
  const courses = useQuery({
    queryKey: ["admin", "course-controls", cohortId],
    queryFn: async () => {
      const items: Awaited<ReturnType<typeof listCohortCourses>>["data"] = [];
      let offset = 0;
      while (true) {
        const page = await listCohortCourses(cohortId, { limit: 100, offset });
        items.push(...page.data);
        offset += page.data.length;
        if (!page.data.length || offset >= page.meta.total) break;
      }
      return items;
    },
  });
  const course = courses.data?.find((item) => item.id === courseId);
  const cohorts = useQuery({
    queryKey: ["admin", "course-controls-cohorts"],
    queryFn: async () => {
      const items: Awaited<ReturnType<typeof listCohorts>>["data"] = [];
      let offset = 0;
      while (true) {
        const page = await listCohorts({ limit: 100, offset });
        items.push(...page.data);
        offset += page.data.length;
        if (!page.data.length || offset >= page.meta.total) break;
      }
      return items;
    },
  });
  const cohort = cohorts.data?.find((item) => item.id === cohortId);
  const planning =
    cohort &&
    ["draft", "accepting_applications", "applications_closed"].includes(
      cohort.status,
    );
  const canOpen = Boolean(
    planning &&
    new Date() < new Date(cohort!.applicationsCloseAt) &&
    new Date() < new Date(cohort!.startsAt),
  );

  const versions = useQuery({
    queryKey: ["admin", "course", courseId, "publication-versions"],
    queryFn: async () => {
      const items: Awaited<ReturnType<typeof listCourseCurricula>>["data"] = [];
      let offset = 0;
      while (true) {
        const page = await listCourseCurricula(courseId, {
          limit: 100,
          offset,
        });
        items.push(...page.data);
        offset += page.data.length;
        if (!page.data.length || offset >= page.meta.total) break;
      }
      return items;
    },
    enabled: course?.status === "draft",
  });
  const approved = (versions.data || [])
    .filter((version) => version.status === "approved")
    .sort((a, b) => b.versionNumber - a.versionNumber);
  const versionId = approved.some((version) => version.id === versionChoice)
    ? versionChoice
    : approved[0]?.id || "";
  const mutation = useMutation({
    mutationFn: async (action: "publish" | "open" | "close") => {
      if (!course) throw new Error("Reload course details and try again.");
      if (action === "publish")
        return publishCourse(course.id, { curriculumVersionId: versionId });
      return changeCourseAdmissions(course.id, {
        expectedUpdatedAt: course.updatedAt,
        applicationsOpen: action === "open",
      });
    },
    onSuccess: async (_, action) => {
      setConfirmation(null);
      setNotice(
        action === "publish"
          ? "Course published. You can now open applications separately."
          : action === "open"
            ? "Applications enabled for this course. The intake dates and capacity still apply."
            : "Applications closed for this course. Publication and enrolled learner access are unchanged.",
      );
      await Promise.all([
        client.invalidateQueries({ queryKey: ["academy"] }),
        client.invalidateQueries({ queryKey: ["admin"] }),
      ]);
    },
  });
  function confirm(action: "publish" | "open" | "close") {
    mutation.reset();
    setNotice("");
    setConfirmation(action);
  }
  if (courses.isPending)
    return (
      <p role="status" className="small muted">
        Loading course controls…
      </p>
    );
  if (courses.isError || !course)
    return (
      <div role="alert" className="small">
        <p>We couldn’t load course controls.</p>
        <button className="btn" onClick={() => void courses.refetch()}>
          Try again
        </button>
      </div>
    );
  return (
    <section className="space-y-3" aria-label={`Manage ${course.name}`}>
      <div className="row wrap gap-2">
        <span
          className={`pill ${course.status === "published" ? "green" : "gold"}`}
        >
          {course.status}
        </span>
        <span className={`pill ${course.applicationsOpen ? "green" : ""}`}>
          {course.applicationsOpen
            ? "Applications enabled"
            : "Applications closed"}
        </span>
      </div>
      {course.status === "draft" ? (
        <>
          {approved.length > 1 && (
            <label className="formfield">
              Approved curriculum
              <select
                value={versionId}
                onChange={(event) => setVersionChoice(event.target.value)}
              >
                {approved.map((version) => (
                  <option key={version.id} value={version.id}>
                    Version {version.versionNumber}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            className="btn primary"
            disabled={
              versions.isPending ||
              versions.isError ||
              !versionId ||
              mutation.isPending ||
              !planning
            }
            onClick={() => confirm("publish")}
          >
            Publish course
          </button>
          {versions.isError ? (
            <p className="small muted">
              Couldn’t load curriculum approval.{" "}
              <button className="btn" onClick={() => void versions.refetch()}>
                Try again
              </button>
            </p>
          ) : (
            <p className="small muted">
              {versions.isPending
                ? "Checking curriculum approval…"
                : versionId
                  ? `Publishes approved curriculum version ${approved.find((version) => version.id === versionId)?.versionNumber}.`
                  : "An approved curriculum is required before publication."}{" "}
              <Link href="/academy/curricula" className="underline">
                View curriculum reviews
              </Link>
            </p>
          )}
        </>
      ) : course.status === "published" ? (
        <>
          <button
            className={`btn ${course.applicationsOpen ? "" : "primary"}`}
            disabled={
              mutation.isPending || (!course.applicationsOpen && !canOpen)
            }
            onClick={() => confirm(course.applicationsOpen ? "close" : "open")}
          >
            {course.applicationsOpen
              ? "Close applications"
              : "Open applications"}
          </button>
          <p className="small muted">
            {!canOpen && !course.applicationsOpen
              ? "Registration cannot open after the intake deadline or once teaching starts. "
              : ""}
            Publication and registration are separate. Intake dates and shared
            cohort capacity still apply.
          </p>
        </>
      ) : (
        <p className="small muted">
          Archived courses cannot accept new applications.
        </p>
      )}
      {cohorts.isError && (
        <p role="alert" className="small muted">
          Couldn’t check the intake schedule.{" "}
          <button className="btn" onClick={() => void cohorts.refetch()}>
            Try again
          </button>
        </p>
      )}
      {notice && (
        <p role="status" className="small">
          {notice}
        </p>
      )}
      <CoursePaymentOptions
        course={course}
        canEdit={Boolean(
          planning &&
          cohort &&
          new Date() < new Date(cohort.startsAt) &&
          course.status !== "archived",
        )}
      />
      <Dialog
        open={confirmation !== null}
        onClose={() => setConfirmation(null)}
        title={`${confirmation === "publish" ? "Publish" : confirmation === "open" ? "Open applications for" : "Close applications for"} ${course.name}`}
        busy={mutation.isPending}
      >
        <p>
          {confirmation === "publish"
            ? "Make this course publicly visible using its approved curriculum. Applications stay closed until you open them."
            : confirmation === "open"
              ? "Enable applications for this course within the cohort’s intake window. This will enable the intake gate if necessary; sibling courses keep their own admission settings."
              : "Stop new applications and new seat reservations for this course. Existing held payment journeys and enrolled learners retain their access."}
        </p>
        {mutation.isError && (
          <p role="alert" className="notice error mt-4">
            {mutation.error.message} Refresh the course if its settings have
            changed.
          </p>
        )}
        <div className="row wrap justify-end mt-5">
          <button
            className="btn"
            disabled={mutation.isPending}
            onClick={() => setConfirmation(null)}
          >
            Cancel
          </button>
          <button
            className="btn primary"
            disabled={mutation.isPending}
            onClick={() => confirmation && mutation.mutate(confirmation)}
          >
            {mutation.isPending
              ? "Saving…"
              : confirmation === "publish"
                ? "Publish course"
                : confirmation === "open"
                  ? "Open applications"
                  : "Close applications"}
          </button>
        </div>
      </Dialog>
    </section>
  );
}
