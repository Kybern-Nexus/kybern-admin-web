"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog } from "@/components/ui/dialog";
import { changeCoursePaymentOptions } from "@/lib/api/academy";
import { KybernApiError } from "@/lib/errors";
import type { components } from "@/lib/api/schema";
type Course = components["schemas"]["Course"];
const money = (minor: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(
    minor / 100,
  );
export function CoursePaymentOptions({
  course,
  canEdit,
}: {
  course: Course;
  canEdit: boolean;
}) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editingVersion, setEditingVersion] = useState(course.updatedAt);
  const [enabled, setEnabled] = useState(Boolean(course.installmentTerms));
  const [initial, setInitial] = useState(
    String(
      (course.installmentTerms?.initialAmountMinor ??
        Math.floor(course.tuitionAmountMinor / 2)) / 100,
    ),
  );
  const [count, setCount] = useState(
    String(course.installmentTerms?.count ?? 3),
  );
  const [interval, setInterval] = useState(
    String(course.installmentTerms?.intervalDays ?? 30),
  );
  const [grace, setGrace] = useState(
    String(course.installmentTerms?.graceDays ?? 3),
  );
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const initialMinor = Math.round(Number(initial) * 100),
    payments = Number(count),
    days = Number(interval),
    graceDays = Number(grace);
  const valid =
    Number.isSafeInteger(initialMinor) &&
    initialMinor > 0 &&
    initialMinor < course.tuitionAmountMinor &&
    Math.abs(Number(initial) * 100 - initialMinor) < 0.000001 &&
    Number.isInteger(payments) &&
    payments >= 2 &&
    payments <= 12 &&
    course.tuitionAmountMinor - initialMinor >= payments - 1 &&
    Number.isInteger(days) &&
    days >= 7 &&
    days <= 90 &&
    Number.isInteger(graceDays) &&
    graceDays >= 0 &&
    graceDays <= 30;
  const amounts = valid
    ? Array.from({ length: payments }, (_, index) =>
        index === 0
          ? initialMinor
          : Math.floor(
              (course.tuitionAmountMinor - initialMinor) / (payments - 1),
            ) +
            (index <=
            (course.tuitionAmountMinor - initialMinor) % (payments - 1)
              ? 1
              : 0),
      )
    : [];
  const mutation = useMutation({
    mutationFn: () =>
      changeCoursePaymentOptions(course.id, {
        expectedUpdatedAt: editingVersion,
        installmentTerms: enabled
          ? {
              initialAmountMinor: initialMinor,
              count: payments,
              intervalDays: days,
              graceDays,
            }
          : null,
      }),
    onSuccess: async () => {
      setOpen(false);
      setNotice(
        "Payment options saved. Existing learner schedules are unchanged.",
      );
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin"] }),
        client.invalidateQueries({ queryKey: ["academy"] }),
      ]);
    },
  });
  function edit() {
    setEditingVersion(course.updatedAt);
    mutation.reset();
    setError("");
    setNotice("");
    setEnabled(Boolean(course.installmentTerms));
    setInitial(
      String(
        (course.installmentTerms?.initialAmountMinor ??
          Math.floor(course.tuitionAmountMinor / 2)) / 100,
      ),
    );
    setCount(String(course.installmentTerms?.count ?? 3));
    setInterval(String(course.installmentTerms?.intervalDays ?? 30));
    setGrace(String(course.installmentTerms?.graceDays ?? 3));
    setOpen(true);
  }
  return (
    <div className="space-y-3 border-t border-border-default pt-4">
      <div className="between wrap gap-3">
        <div>
          <h3 className="font-semibold">Payment options</h3>
          <p className="small muted">
            Tuition {money(course.tuitionAmountMinor)} ·{" "}
            {course.installmentTerms
              ? `${course.installmentTerms.count} payments, starting with ${money(course.installmentTerms.initialAmountMinor)}`
              : "Full payment only"}
          </p>
        </div>
        <button
          className="btn"
          disabled={!canEdit || mutation.isPending}
          onClick={edit}
        >
          Configure installments
        </button>
      </div>
      {!canEdit && (
        <p className="small muted">
          Payment options can be configured before teaching starts.
        </p>
      )}
      {notice && (
        <p role="status" className="small">
          {notice}
        </p>
      )}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Payment options · ${course.name}`}
        busy={mutation.isPending}
      >
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (enabled && !valid) {
              setError(
                "Enter a valid initial amount below tuition, 2–12 payments, a 7–90 day interval, and 0–30 grace days.",
              );
              return;
            }
            setError("");
            mutation.mutate();
          }}
        >
          <p className="small muted">
            Full payment remains available. Installment settings apply to future
            applications; tuition stays {money(course.tuitionAmountMinor)}.
          </p>
          <label className="row gap-3">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)}
              disabled={mutation.isPending}
            />
            <span>Allow payment by installments</span>
          </label>
          {enabled && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="field">
                  Initial payment (NGN)
                  <input
                    className="input"
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={initial}
                    onChange={(event) => setInitial(event.target.value)}
                    disabled={mutation.isPending}
                  />
                  <span className="small muted">
                    Paid at checkout to secure the learner’s seat.
                  </span>
                </label>
                <label className="field">
                  Total number of payments
                  <input
                    className="input"
                    type="number"
                    min="2"
                    max="12"
                    step="1"
                    required
                    value={count}
                    onChange={(event) => setCount(event.target.value)}
                    disabled={mutation.isPending}
                  />
                  <span className="small muted">
                    Includes the initial payment.
                  </span>
                </label>
                <label className="field">
                  Days between remaining payments
                  <input
                    className="input"
                    type="number"
                    min="7"
                    max="90"
                    step="1"
                    required
                    value={interval}
                    onChange={(event) => setInterval(event.target.value)}
                    disabled={mutation.isPending}
                  />
                </label>
                <label className="field">
                  Grace period (days)
                  <input
                    className="input"
                    type="number"
                    min="0"
                    max="30"
                    step="1"
                    required
                    value={grace}
                    onChange={(event) => setGrace(event.target.value)}
                    disabled={mutation.isPending}
                  />
                  <span className="small muted">
                    Time after a due date before an overdue payment can lock
                    learning access.
                  </span>
                </label>
              </div>
              {!valid && (
                <p role="status" className="small text-status-warning">
                  Use an initial payment below tuition, 2–12 total payments, an
                  interval of 7–90 days, and 0–30 grace days.
                </p>
              )}
              {valid && (
                <div className="card pad space-y-3">
                  <h4 className="font-semibold">Payment breakdown</h4>
                  <ol className="space-y-2">
                    {amounts.map((amount, index) => (
                      <li key={index} className="between wrap">
                        <span>
                          {index === 0
                            ? "Initial payment"
                            : `Payment ${index + 1}`}
                        </span>
                        <strong>{money(amount)}</strong>
                      </li>
                    ))}
                  </ol>
                  <p className="small muted">
                    Remaining payments are due every {days} days, beginning{" "}
                    {days} days after the cohort starts (or after the initial
                    payment, if later). {graceDays} grace days follow each due
                    date.
                  </p>
                </div>
              )}
            </>
          )}
          <p className="notice small">
            Settings cannot change while installment applicants have pending
            payments. Existing learner payment schedules are preserved.
          </p>
          {(error || mutation.isError) && (
            <p role="alert" className="notice error">
              {error ||
                (mutation.error instanceof KybernApiError &&
                mutation.error.code === "COURSE_PAYMENT_OPTIONS_LOCKED"
                  ? "Some applicants have already committed to these installment terms. Complete or resolve their pending applications before changing the settings."
                  : mutation.error?.message)}{" "}
              {mutation.error instanceof KybernApiError &&
              mutation.error.code === "ACADEMY_CONFLICT"
                ? "Refresh the course and check that teaching has not started."
                : ""}
            </p>
          )}
          <div className="row justify-end gap-3">
            <button
              type="button"
              className="btn"
              disabled={mutation.isPending}
              onClick={() => setOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn primary"
              disabled={mutation.isPending || (enabled && !valid)}
            >
              {mutation.isPending ? "Saving…" : "Save payment options"}
            </button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
