"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import {
  issueInvitation,
  revokeInvitation,
  type Invitation,
} from "@/lib/api/auth";
import { isKybernApiError } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  BellRing,
  Check,
  Clock3,
  GraduationCap,
  Info,
  Mail,
  Shield,
  ShieldCheck,
  UserPlus,
  X,
} from "lucide-react";

type StaffRelationship = import("@/lib/api/workforce").WorkforceRelationship;

type InvitationTarget = "instructor" | "administrator";
type SessionInvitation = {
  invitation: Invitation;
  state: "issued" | "revoked";
};

const roleDetails: Record<
  InvitationTarget,
  { title: string; key: string; description: string; destination: string }
> = {
  instructor: {
    title: "Academy instructor",
    key: "academy.instructor",
    description:
      "Teach assigned courses, run live sessions, and review learner work.",
    destination: "Kybern Academy",
  },
  administrator: {
    title: "Platform administrator",
    key: "platform.admin",
    description: "Access platform operations and administrative controls.",
    destination: "Kybern Admin",
  },
};

function invitationDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function describeIssueError(error: unknown, target: InvitationTarget) {
  if (!isKybernApiError(error)) {
    return "We couldn’t reach the invitation service. Check your connection and try again.";
  }
  if (error.status === 403) {
    return `You don’t have permission to invite a ${target === "instructor" ? "Kybern Academy instructor" : "platform administrator"}.`;
  }
  if (error.status === 409) {
    return "This account already has the selected role, an unexpired invitation for that role, or is unavailable for invitations.";
  }
  if (error.status === 429) {
    return "Too many invitations were requested. Wait a moment, then try again.";
  }
  if (error.status === 503) {
    return "The identity service is temporarily unavailable. Your invitation wasn’t issued; try again shortly.";
  }
  return (
    error.message || "We couldn’t issue this invitation. Please try again."
  );
}

export default function StaffInvitationsPage() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [email, setEmail] = React.useState("");
  const [relationship, setRelationship] =
    React.useState<StaffRelationship>("employee");
  const [target, setTarget] = React.useState<InvitationTarget>("instructor");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [recentInvitations, setRecentInvitations] = React.useState<
    SessionInvitation[]
  >([]);
  const [lastIssued, setLastIssued] = React.useState<Invitation | null>(null);
  const [revokeTarget, setRevokeTarget] = React.useState<Invitation | null>(
    null,
  );
  const [revokeReason, setRevokeReason] = React.useState("");
  const [revokeError, setRevokeError] = React.useState<string | null>(null);
  const [isRevoking, setIsRevoking] = React.useState(false);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const reasonInput = React.useRef<HTMLInputElement>(null);
  const emailInput = React.useRef<HTMLInputElement>(null);
  const feedbackTimer = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  React.useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login?redirect=/invitations");
    }
  }, [authLoading, isAuthenticated, router]);

  React.useEffect(() => {
    if (revokeTarget) reasonInput.current?.focus();
  }, [revokeTarget]);

  React.useEffect(() => {
    if (!revokeTarget) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isRevoking) {
        setRevokeTarget(null);
        setRevokeReason("");
        setRevokeError(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [revokeTarget, isRevoking]);

  React.useEffect(
    () => () => {
      if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    },
    [],
  );

  function announce(message: string) {
    setFeedback(message);
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    feedbackTimer.current = setTimeout(() => setFeedback(null), 3200);
  }

  async function handleIssueInvitation(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setErrorMessage(null);
    setLastIssued(null);
    setIsSubmitting(true);
    try {
      const invitation = await issueInvitation({
        email: email.trim(),
        target,
        relationship,
      });
      setRecentInvitations((previous) => [
        { invitation, state: "issued" },
        ...previous,
      ]);
      setLastIssued(invitation);
      void queryClient.invalidateQueries({ queryKey: ["workforce"] });
      void queryClient.invalidateQueries({
        queryKey: ["admin", "instructors"],
      });
      setEmail("");
      emailInput.current?.focus();
    } catch (error) {
      setErrorMessage(describeIssueError(error, target));
    } finally {
      setIsSubmitting(false);
    }
  }

  function closeRevokeDialog() {
    if (isRevoking) return;
    setRevokeTarget(null);
    setRevokeReason("");
    setRevokeError(null);
  }

  async function confirmRevoke(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!revokeTarget) return;
    const reason = revokeReason.trim();
    if (!reason) {
      setRevokeError("Add a short reason for the audit record.");
      reasonInput.current?.focus();
      return;
    }
    setIsRevoking(true);
    setRevokeError(null);
    try {
      await revokeInvitation(revokeTarget.id, { reason });
      setRecentInvitations((previous) =>
        previous.map((item) =>
          item.invitation.id === revokeTarget.id
            ? { ...item, state: "revoked" }
            : item,
        ),
      );
      announce(`Invitation for ${revokeTarget.user.email} revoked.`);
      setRevokeTarget(null);
      setRevokeReason("");
    } catch (error) {
      setRevokeError(
        isKybernApiError(error)
          ? error.message
          : "We couldn’t revoke this invitation. Check your connection and try again.",
      );
    } finally {
      setIsRevoking(false);
    }
  }

  if (authLoading) {
    return (
      <div className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="animate-pulse border-b border-border-default pb-6">
          <div className="h-3 w-28 rounded bg-surface-subtle" />
          <div className="mt-4 h-7 w-56 rounded bg-surface-subtle" />
          <div className="mt-3 h-3 w-80 max-w-full rounded bg-surface-subtle" />
        </div>
        <div className="grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
          <div className="h-[420px] animate-pulse rounded-card border border-border-default bg-surface-raised" />
          <div className="h-[420px] animate-pulse rounded-card border border-border-default bg-surface-raised" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <header className="flex flex-col gap-4 border-b border-border-default pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs text-text-muted">
            <Link
              className="rounded hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              href="/"
            >
              Admin Portal
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-text-secondary">Staff invitations</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary sm:text-[28px]">
            Invite staff
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-text-muted">
            Start access for an Academy instructor or a platform administrator.
            They’ll complete setup from their invitation email.
          </p>
        </div>
        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-border-default bg-surface-raised px-3 py-1.5 text-xs text-text-secondary">
          <ShieldCheck
            className="h-3.5 w-3.5 text-status-success"
            aria-hidden="true"
          />
          Role-gated by the API
        </div>
      </header>

      <section className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.12fr)_minmax(320px,.88fr)]">
        <div className="rounded-card border border-border-default bg-surface-raised p-5 shadow-xs sm:p-6">
          <div className="mb-5 flex items-start gap-3 border-b border-border-default pb-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-control bg-action-primary/10 text-action-primary">
              <UserPlus className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold text-text-primary">
                New invitation
              </h2>
              <p className="mt-1 text-xs leading-5 text-text-muted">
                The recipient’s email determines where we send the secure setup
                link.
              </p>
            </div>
          </div>

          {lastIssued && (
            <div
              className="mb-5 flex items-start gap-3 rounded-control border border-status-success/25 bg-status-success/10 p-3.5"
              role="status"
              aria-live="polite"
            >
              <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-status-success/15 text-status-success">
                <Check className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-text-primary">
                  Invitation accepted for delivery
                </p>
                <p className="mt-1 break-all text-xs text-text-secondary">
                  {lastIssued.user.email}
                </p>
                <p className="mt-1 text-xs text-text-muted">
                  {lastIssued.role.name} · expires{" "}
                  {invitationDate(lastIssued.expiresAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLastIssued(null)}
                className="rounded p-1 text-text-muted transition hover:bg-surface-raised hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                aria-label="Dismiss invitation confirmation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {errorMessage && (
            <div
              className="mb-5 flex items-start gap-2.5 rounded-control border border-status-danger/25 bg-status-danger/10 p-3.5 text-sm text-status-danger"
              role="alert"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <p>{errorMessage}</p>
            </div>
          )}

          <form onSubmit={handleIssueInvitation} className="space-y-5">
            <div className="space-y-1.5">
              <label
                htmlFor="inviteEmail"
                className="text-xs font-semibold text-text-primary"
              >
                Work email
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
                  aria-hidden="true"
                />
                <Input
                  ref={emailInput}
                  id="inviteEmail"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  placeholder="name@company.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={isSubmitting}
                  className="pl-9"
                  aria-describedby="invite-email-hint"
                />
              </div>
              <p id="invite-email-hint" className="text-xs text-text-muted">
                We’ll email the invitation to this address.
              </p>
            </div>

            <fieldset>
              <legend className="mb-2 text-xs font-semibold text-text-primary">
                Access type
              </legend>
              <div
                className="grid gap-2 sm:grid-cols-2"
                role="radiogroup"
                aria-label="Invitation access type"
              >
                {(["instructor", "administrator"] as const).map((value) => {
                  const detail = roleDetails[value];
                  const selected = target === value;
                  const Icon = value === "instructor" ? GraduationCap : Shield;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setTarget(value)}
                      disabled={isSubmitting}
                      className={`rounded-control border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60 ${selected ? "border-action-primary/60 bg-action-primary/5 ring-1 ring-action-primary/20" : "border-border-default bg-surface-raised hover:border-text-muted/40 hover:bg-surface-subtle"}`}
                    >
                      <span className="flex items-start gap-3">
                        <span
                          className={`grid h-8 w-8 shrink-0 place-items-center rounded-control ${selected ? "bg-action-primary/10 text-action-primary" : "bg-surface-subtle text-text-muted"}`}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2 text-xs font-semibold text-text-primary">
                            {detail.title}
                            {selected && (
                              <BadgeCheck
                                className="h-4 w-4 shrink-0 text-action-primary"
                                aria-hidden="true"
                              />
                            )}
                          </span>
                          <span className="mt-1 block text-[11px] leading-4 text-text-muted">
                            {detail.description}
                          </span>
                          <span className="mt-2 block font-mono text-[10px] text-text-muted">
                            {detail.key}
                          </span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-text-muted">
                This invitation creates a pending staff record and grants the
                selected role when accepted. Course assignments remain separate.
              </p>
            </fieldset>

            <label className="block space-y-2 text-xs font-semibold text-text-primary">
              Staff relationship
              <select
                value={relationship}
                onChange={(event) =>
                  setRelationship(event.target.value as StaffRelationship)
                }
                disabled={isSubmitting}
                className="w-full rounded-control border border-border-default bg-surface-raised p-3 text-sm focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <option value="employee">Employee</option>
                <option value="contractor">Contractor</option>
              </select>
              <span className="block font-normal leading-5 text-text-muted">
                New staff appear as pending immediately, then become active when
                they accept. Existing staff keep their current relationship.
              </span>
            </label>
            <div className="rounded-control border border-border-default bg-surface-subtle/60 p-3.5">
              <div className="flex items-start gap-2.5">
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0 text-text-accent"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-semibold text-text-primary">
                    What the recipient should expect
                  </p>
                  <ul className="mt-2 space-y-1.5 text-xs leading-5 text-text-secondary">
                    <li className="flex gap-2">
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-success"
                        aria-hidden="true"
                      />
                      A private invitation link that works once and expires in 7
                      days.
                    </li>
                    <li className="flex gap-2">
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-success"
                        aria-hidden="true"
                      />
                      New users set an initial password and replace it at first
                      sign-in. Existing users confirm their current password to
                      add a role.
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full gap-2"
              disabled={isSubmitting || !email.trim()}
              isLoading={isSubmitting}
              loadingText="Sending invitation…"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              Send invitation
              <ArrowRight className="ml-auto h-4 w-4" aria-hidden="true" />
            </Button>
          </form>
        </div>

        <aside className="space-y-5">
          <section className="rounded-card border border-border-default bg-surface-raised p-5 shadow-xs sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-control bg-surface-subtle text-text-secondary">
                <BellRing className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-text-primary">
                  After you send
                </h2>
                <p className="text-xs text-text-muted">
                  A simple, secure handoff
                </p>
              </div>
            </div>
            <ol className="mt-5 space-y-4">
              <li className="flex gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-border-default text-[10px] font-semibold text-text-secondary">
                  1
                </span>
                <div>
                  <p className="text-xs font-semibold text-text-primary">
                    We email the invitation
                  </p>
                  <p className="mt-1 text-xs leading-5 text-text-muted">
                    The gateway accepts it for delivery to the address you
                    entered.
                  </p>
                </div>
              </li>
              <li className="flex gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-border-default text-[10px] font-semibold text-text-secondary">
                  2
                </span>
                <div>
                  <p className="text-xs font-semibold text-text-primary">
                    They accept in the right workspace
                  </p>
                  <p className="mt-1 text-xs leading-5 text-text-muted">
                    Instructors complete access setup in Kybern Academy. This
                    page doesn’t assign them to a course.
                  </p>
                </div>
              </li>
              <li className="flex gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-border-default text-[10px] font-semibold text-text-secondary">
                  3
                </span>
                <div>
                  <p className="text-xs font-semibold text-text-primary">
                    You can revoke an unused invite
                  </p>
                  <p className="mt-1 text-xs leading-5 text-text-muted">
                    Revocation requires a short reason for the audit record.
                  </p>
                </div>
              </li>
            </ol>
            <div className="mt-5 flex items-center gap-2 border-t border-border-default pt-4 text-xs text-text-muted">
              <Clock3
                className="h-4 w-4 shrink-0 text-text-accent"
                aria-hidden="true"
              />
              <span>
                Invitation link expires after{" "}
                <strong className="font-semibold text-text-primary">
                  7 days
                </strong>
                .
              </span>
            </div>
          </section>

          <section className="overflow-hidden rounded-card border border-border-default bg-surface-raised shadow-xs">
            <div className="flex items-start justify-between gap-3 border-b border-border-default p-5 sm:px-6">
              <div>
                <h2 className="text-sm font-bold text-text-primary">
                  Issued during this visit
                </h2>
                <p className="mt-1 text-xs text-text-muted">
                  {recentInvitations.length}{" "}
                  {recentInvitations.length === 1
                    ? "invitation"
                    : "invitations"}
                </p>
              </div>
              <span className="rounded-full border border-border-default bg-surface-subtle px-2.5 py-1 text-[10px] font-medium text-text-muted">
                Session only
              </span>
            </div>
            <div className="border-b border-border-default bg-surface-subtle/50 px-5 py-3 sm:px-6">
              <p className="text-[11px] leading-4 text-text-muted">
                This is a temporary record for this browser visit. Invitation
                history and resend aren’t available from the current API.
              </p>
            </div>
            {recentInvitations.length === 0 ? (
              <div className="px-5 py-8 text-center sm:px-6">
                <span className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-surface-subtle text-text-muted">
                  <Mail className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-3 text-xs font-semibold text-text-primary">
                  No invitations issued yet
                </p>
                <p className="mt-1 text-xs text-text-muted">
                  Invitations you create here will appear for this visit.
                </p>
              </div>
            ) : (
              <ul
                className="divide-y divide-border-default"
                aria-label="Invitations issued during this visit"
              >
                {recentInvitations.map(({ invitation, state }) => {
                  const isInstructor =
                    invitation.role.key === "academy.instructor";
                  return (
                    <li
                      key={invitation.id}
                      className="flex flex-col gap-3 px-5 py-4 sm:px-6 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span
                          className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${isInstructor ? "bg-status-success/10 text-status-success" : "bg-action-primary/10 text-action-primary"}`}
                        >
                          {isInstructor ? (
                            <GraduationCap
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                          ) : (
                            <Shield className="h-4 w-4" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="break-all text-xs font-semibold text-text-primary">
                            {invitation.user.email}
                          </p>
                          <p className="mt-1 text-[11px] text-text-muted">
                            {invitation.role.name}
                          </p>
                          <p className="mt-1 flex items-center gap-1 text-[10px] text-text-muted">
                            <Clock3 className="h-3 w-3" aria-hidden="true" />
                            Expires {invitationDate(invitation.expiresAt)}
                          </p>
                        </div>
                      </div>
                      {state === "issued" ? (
                        <Button
                          type="button"
                          variant="quiet"
                          size="sm"
                          className="self-start text-status-danger hover:bg-status-danger/10 hover:text-status-danger sm:self-center"
                          onClick={() => {
                            setRevokeTarget(invitation);
                            setRevokeError(null);
                            setRevokeReason("");
                          }}
                        >
                          Revoke
                        </Button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-status-danger/10 px-2.5 py-1 text-[10px] font-semibold text-status-danger sm:self-center">
                          <X className="h-3 w-3" aria-hidden="true" />
                          Revoked
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </aside>
      </section>

      <div
        className={`fixed bottom-5 left-1/2 z-40 -translate-x-1/2 rounded-control border border-border-default bg-surface-raised px-4 py-3 text-xs font-medium text-text-primary shadow-lg transition-all duration-200 ${feedback ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"}`}
        role="status"
        aria-live="polite"
      >
        {feedback}
      </div>

      {revokeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 cursor-default bg-black/40 backdrop-blur-[2px]"
            aria-label="Close revoke invitation dialog"
            onClick={closeRevokeDialog}
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="revoke-title"
            aria-describedby="revoke-copy"
            className="relative z-10 w-full max-w-md rounded-card border border-border-default bg-surface-raised p-5 shadow-xl sm:p-6"
          >
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-control bg-status-danger/10 text-status-danger">
                <Shield className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <h2
                  id="revoke-title"
                  className="text-base font-bold text-text-primary"
                >
                  Revoke this invitation?
                </h2>
                <p
                  id="revoke-copy"
                  className="mt-1 break-all text-xs leading-5 text-text-muted"
                >
                  The invitation for{" "}
                  <strong className="font-semibold text-text-primary">
                    {revokeTarget.user.email}
                  </strong>{" "}
                  will no longer be usable.
                </p>
              </div>
              <button
                type="button"
                onClick={closeRevokeDialog}
                disabled={isRevoking}
                className="rounded-control p-1.5 text-text-muted transition hover:bg-surface-subtle hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-50"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {revokeError && (
              <div
                className="mt-4 flex items-start gap-2 rounded-control border border-status-danger/25 bg-status-danger/10 p-3 text-xs text-status-danger"
                role="alert"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <p>{revokeError}</p>
              </div>
            )}
            <form onSubmit={confirmRevoke} className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="revoke-reason"
                  className="text-xs font-semibold text-text-primary"
                >
                  Reason for revocation
                </label>
                <Input
                  ref={reasonInput}
                  id="revoke-reason"
                  value={revokeReason}
                  onChange={(event) =>
                    setRevokeReason(event.target.value.slice(0, 160))
                  }
                  maxLength={160}
                  required
                  placeholder="e.g. Invitation sent to the wrong address"
                  aria-describedby="reason-hint"
                  disabled={isRevoking}
                />
                <div
                  id="reason-hint"
                  className="flex justify-between text-[10px] text-text-muted"
                >
                  <span>Recorded with the audit event</span>
                  <span>{revokeReason.length}/160</span>
                </div>
              </div>
              <div className="flex flex-col-reverse gap-2 border-t border-border-default pt-4 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={closeRevokeDialog}
                  disabled={isRevoking}
                >
                  Keep invitation
                </Button>
                <Button
                  type="submit"
                  variant="danger"
                  isLoading={isRevoking}
                  loadingText="Revoking…"
                  disabled={!revokeReason.trim()}
                >
                  Revoke invitation
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
