"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Layers, Users, Calendar, ArrowRight } from "lucide-react";
import {
  listCohorts,
  createCohort,
  type Cohort,
  type CreateCohortRequest,
} from "@/lib/api/academy";
import { isKybernApiError } from "@/lib/errors";
import { Dialog } from "@/components/ui/dialog";
import { QueryState } from "@/components/ui/query-state";
const labels: Record<Cohort["status"], string> = {
  draft: "Draft",
  accepting_applications: "Applications open",
  applications_closed: "Applications closed",
  active: "Active",
  completed: "Completed",
  cancelled: "Cancelled",
};
const date = (v: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Lagos",
  }).format(new Date(v));
export default function AcademyCohortsPage() {
  const cache = useQueryClient();
  const [offset, setOffset] = useState(0);
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState("");
  const query = useQuery({
    queryKey: ["academy", "cohorts", offset],
    queryFn: () => listCohorts({ limit: 24, offset }),
    retry: false,
  });
  const create = useMutation({
    mutationFn: createCohort,
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: ["academy", "cohorts"] });
      setOpen(false);
      setCreated("Cohort created. Add its courses and lead instructors next.");
    },
    onError: (e) =>
      setError(
        isKybernApiError(e)
          ? e.message
          : "We couldn’t create the cohort. Please try again.",
      ),
  });
  const rows = query.data?.data || [],
    total = query.data?.meta.total || 0;
  const visible = rows.filter((c) => filter === "all" || c.status === filter);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const f = new FormData(e.currentTarget);
    const value = (key: string) => String(f.get(key) || "").trim();
    const keys = [
      "applicationsOpenAt",
      "applicationsCloseAt",
      "startsAt",
      "endsAt",
    ] as const;
    const times = keys.map((k) => Date.parse(value(k) + "+01:00"));
    if (
      times.some((t) => !Number.isFinite(t)) ||
      times[1] <= times[0] ||
      times[2] < times[1] ||
      times[3] <= times[2]
    ) {
      setError(
        "Applications must close after opening, teaching must start on or after applications close, and the cohort must end after it starts.",
      );
      return;
    }
    const payload: CreateCohortRequest = {
      code: value("code"),
      name: value("name"),
      description: value("description"),
      capacity: Number(value("capacity")),
      applicationsOpenAt: new Date(times[0]).toISOString(),
      applicationsCloseAt: new Date(times[1]).toISOString(),
      startsAt: new Date(times[2]).toISOString(),
      endsAt: new Date(times[3]).toISOString(),
    };
    if (!payload.name || !payload.code) {
      setError("Complete the cohort name and code.");
      return;
    }
    if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(payload.code)) {
      setError(
        "Use a lowercase code starting with a letter, with numbers or single hyphens between words.",
      );
      return;
    }
    if (
      !Number.isInteger(payload.capacity) ||
      payload.capacity < 1 ||
      payload.capacity > 10000
    ) {
      setError("Seat capacity must be a whole number between 1 and 10,000.");
      return;
    }
    create.mutate(payload);
  }
  return (
    <div className="stack">
      <header className="pagehead between">
        <div>
          <div className="eyebrow">ACADEMY OPERATIONS</div>
          <h1>Make room for the next builders.</h1>
          <p>
            Manage cohort readiness and oversee the live learning experience.
          </p>
        </div>
        <button
          className="btn primary"
          onClick={() => {
            setError("");
            setOpen(true);
          }}
        >
          <Plus />
          Create cohort
        </button>
      </header>
      {created && (
        <p className="notice success" role="status">
          {created}
        </p>
      )}
      {query.isPending || query.isError ? (
        <QueryState
          loading={query.isPending}
          error={query.error}
          retry={() => void query.refetch()}
        />
      ) : (
        <>
          <div className="stats">
            {[
              {
                name: "Total cohorts",
                value: total,
                note: "Across lifecycle stages",
                icon: Layers,
              },
              {
                name: "Active on this page",
                value: rows.filter((c) => c.status === "active").length,
                note: "Teaching in progress",
                icon: Users,
              },
              {
                name: "Applications open",
                value: rows.filter((c) => c.status === "accepting_applications")
                  .length,
                note: "On this page",
                icon: Calendar,
              },
              {
                name: "Drafts on this page",
                value: rows.filter((c) => c.status === "draft").length,
                note: "Preparing for launch",
                icon: Layers,
              },
            ].map(({ name, value, note, icon: Icon }) => (
              <article className="card stat" key={name}>
                <div className="between">
                  <span className="small muted">{name}</span>
                  <Icon />
                </div>
                <div className="value">{value}</div>
                <div className="description">{note}</div>
              </article>
            ))}
          </div>
          <section className="card">
            <div
              className="tabbar"
              role="group"
              aria-label="Filter cohorts on this page"
            >
              {[["all", "All cohorts"], ...Object.entries(labels)].map(
                ([v, l]) => (
                  <button
                    key={v}
                    className={`tab ${filter === v ? "active" : ""}`}
                    aria-pressed={filter === v}
                    onClick={() => setFilter(v)}
                  >
                    {l}
                    <span>
                      {rows.filter((c) => v === "all" || c.status === v).length}
                    </span>
                  </button>
                ),
              )}
            </div>
            <div className="pad">
              {visible.length ? (
                <div className="cohortgrid">
                  {visible.map((c) => (
                    <article className="card cohortcard" key={c.id}>
                      <div className="between">
                        <span
                          className={`pill ${c.status === "active" ? "green" : c.status === "accepting_applications" ? "gold" : ""}`}
                        >
                          {labels[c.status]}
                        </span>
                        <span className="tileicon">
                          <Layers />
                        </span>
                      </div>
                      <h2>{c.name}</h2>
                      <p>{c.description}</p>
                      <div className="divider" />
                      <div className="between small">
                        <span className="muted">Capacity</span>
                        <b>{c.capacity} seats</b>
                      </div>
                      <div className="between small mt-3">
                        <span className="muted">Teaching starts</span>
                        <b>{date(c.startsAt)}</b>
                      </div>
                      <p className="small muted mt-3">
                        Applications: {date(c.applicationsOpenAt)} –{" "}
                        {date(c.applicationsCloseAt)}
                      </p>
                      <Link
                        className="btn mt-5 w-full"
                        href={`/academy/cohorts/${c.id}`}
                      >
                        Manage cohort <ArrowRight />
                      </Link>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="empty">
                  <h2>
                    {total
                      ? "No matching cohorts on this page."
                      : "Plan your first cohort."}
                  </h2>
                  <p>
                    {total
                      ? "Choose another status or page to find a cohort."
                      : "Create a cohort, add courses, and assign their lead instructors."}
                  </p>
                  <button
                    className="btn primary"
                    onClick={() => (total ? setFilter("all") : setOpen(true))}
                  >
                    {total ? "Show all statuses" : "Create cohort"}
                  </button>
                </div>
              )}
            </div>
            {total > 0 && (
              <div className="tablefooter">
                <span>
                  {offset + 1}–{offset + rows.length} of {total} · filters apply
                  to this page
                </span>
                <div className="row">
                  <button
                    className="btn"
                    disabled={!offset}
                    onClick={() => {
                      setOffset(offset - 24);
                      setFilter("all");
                    }}
                  >
                    Previous
                  </button>
                  <button
                    className="btn"
                    disabled={offset + rows.length >= total}
                    onClick={() => {
                      setOffset(offset + 24);
                      setFilter("all");
                    }}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        busy={create.isPending}
        title="Create a cohort"
      >
        <p className="small muted mb-5">
          Set the application and teaching windows. All times are Lagos (WAT,
          UTC+1).
        </p>
        <form onSubmit={submit} aria-busy={create.isPending}>
          <fieldset disabled={create.isPending} className="border-0 p-0 m-0">
            <label className="formfield">
              Cohort name
              <input
                name="name"
                required
                maxLength={160}
                placeholder="e.g. Builders · Cohort 02"
              />
            </label>
            <div className="formgrid">
              <label className="formfield">
                Cohort code
                <input
                  name="code"
                  required
                  maxLength={64}
                  pattern="[a-z][a-z0-9]*(?:-[a-z0-9]+)*"
                  placeholder="kyb-27-c02"
                  aria-describedby="cohort-code-hint"
                />
                <span className="small muted" id="cohort-code-hint">
                  Lowercase letters, numbers, and single hyphens. Start with a
                  letter.
                </span>
              </label>
              <label className="formfield">
                Seat capacity
                <input
                  name="capacity"
                  type="number"
                  required
                  min={1}
                  max={10000}
                  step={1}
                  defaultValue={24}
                />
              </label>
            </div>
            <label className="formfield">
              Description (optional)
              <textarea
                name="description"
                maxLength={4000}
                rows={3}
                placeholder="Who is this intake for? What will they build?"
              />
            </label>
            <div className="formgrid">
              {[
                ["applicationsOpenAt", "Applications open"],
                ["applicationsCloseAt", "Applications close"],
                ["startsAt", "Teaching starts"],
                ["endsAt", "Teaching ends"],
              ].map(([key, label]) => (
                <label key={key} className="formfield">
                  {label}
                  <input type="datetime-local" name={key} required />
                </label>
              ))}
            </div>
            {error && (
              <p className="formerror" role="alert">
                {error}
              </p>
            )}
            <p className="notice small mb-5">
              Created as a draft. Publish at least one course before opening
              applications.
            </p>
            <div className="row wrap justify-end">
              <button
                type="button"
                className="btn"
                onClick={() => setOpen(false)}
              >
                Cancel
              </button>
              <button className="btn primary">
                {create.isPending ? "Creating cohort…" : "Create draft cohort"}
              </button>
            </div>
          </fieldset>
        </form>
      </Dialog>
    </div>
  );
}
