"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import {
  issueInvitation,
  revokeInvitation,
  type Invitation,
} from "@/lib/api/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  UserPlus,
  Mail,
  Shield,
  GraduationCap,
  Clock,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Copy,
} from "lucide-react";
import { isKybernApiError } from "@/lib/errors";

export default function StaffInvitationsPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [email, setEmail] = React.useState("");
  const [target, setTarget] = React.useState<"instructor" | "administrator">("instructor");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [recentInvitations, setRecentInvitations] = React.useState<Invitation[]>([]);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push("/login?redirect=/invitations");
    }
  }, [authLoading, isAuthenticated, router]);

  async function handleIssueInvitation(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const inv = await issueInvitation({
        email,
        target,
      });
      setRecentInvitations((prev) => [inv, ...prev]);
      setEmail("");
    } catch (err) {
      if (isKybernApiError(err)) {
        if (err.status === 403) {
          setErrorMessage("Permission denied. You lack the authority to issue this invitation.");
        } else if (err.status === 409) {
          setErrorMessage("An account or active invitation already exists for this email.");
        } else {
          setErrorMessage(err.message || "Failed to issue invitation.");
        }
      } else {
        setErrorMessage("An unexpected network error occurred.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRevoke(invitationId: string) {
    const reason = window.prompt("Reason for revoking this invitation (required for audit log):");
    if (!reason) return;

    try {
      await revokeInvitation(invitationId, { reason });
      setRecentInvitations((prev) => prev.filter((i) => i.id !== invitationId));
    } catch (err) {
      alert(isKybernApiError(err) ? err.message : "Failed to revoke invitation.");
    }
  }

  if (authLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="flex items-center gap-3 text-text-muted text-sm">
          <div className="h-4 w-4 rounded-full border-2 border-action-primary border-t-transparent animate-spin" />
          <span>Loading invitation management...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border-default">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            Staff & Privileged Invitations
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Issue cryptographically bound one-time invitation tokens for new Administrators and Academy Instructors.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Issue Form */}
        <div className="rounded-card border border-border-default bg-surface-raised p-6 shadow-xs space-y-6">
          <div className="flex items-center gap-2.5 pb-4 border-b border-border-default">
            <div className="h-8 w-8 rounded-control bg-action-primary/10 text-action-primary flex items-center justify-center">
              <UserPlus className="h-4 w-4" />
            </div>
            <h2 className="text-base font-bold text-text-primary">
              Issue New Invitation
            </h2>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-control border border-status-danger/20 bg-status-danger/10 p-3 text-xs text-status-danger"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleIssueInvitation} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="inviteEmail"
                className="text-xs font-semibold text-text-secondary"
              >
                Recipient Email
              </label>
              <Input
                id="inviteEmail"
                type="email"
                required
                placeholder="colleague@kybernnexus.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isSubmitting}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="inviteTarget"
                className="text-xs font-semibold text-text-secondary"
              >
                Target Privileged Role
              </label>
              <select
                id="inviteTarget"
                value={target}
                onChange={(e) =>
                  setTarget(e.target.value as "instructor" | "administrator")
                }
                disabled={isSubmitting}
                className="flex h-10 w-full rounded-control border border-border-default bg-surface-raised px-3 py-2 text-sm text-text-primary shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
              >
                <option value="instructor">Academy Instructor (academy.instructor)</option>
                <option value="administrator">Platform Administrator (platform.admin)</option>
              </select>
            </div>

            <div className="p-3 rounded-control bg-surface-subtle text-[11px] text-text-muted space-y-1">
              <p className="font-semibold text-text-secondary">Security Policy:</p>
              <ul className="list-disc pl-4 space-y-0.5">
                <li>Issues a 256-bit opaque one-time secret via email.</li>
                <li>Expires strictly after 72 hours.</li>
                <li>Requires immediate password replacement on first login.</li>
              </ul>
            </div>

            <Button
              type="submit"
              className="w-full"
              isLoading={isSubmitting}
              loadingText="Issuing Invitation..."
            >
              Send Secure Invitation
            </Button>
          </form>
        </div>

        {/* Recent Issued List */}
        <div className="lg:col-span-2 rounded-card border border-border-default bg-surface-raised p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-border-default">
            <h2 className="text-base font-bold text-text-primary">
              Session Issued Invitations ({recentInvitations.length})
            </h2>
            <span className="text-xs text-text-muted">
              Live Gateway Dispatch
            </span>
          </div>

          {recentInvitations.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <Mail className="h-10 w-10 text-text-muted mx-auto opacity-50" />
              <p className="text-sm text-text-muted">
                No invitations issued in this browser session yet.
              </p>
              <p className="text-xs text-text-muted">
                Use the form on the left to invite instructors or administrators.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentInvitations.map((inv) => {
                const isInstructor = inv.role.key === "academy.instructor";
                return (
                  <div
                    key={inv.id}
                    className="p-4 rounded-control border border-border-default bg-surface-subtle/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-text-primary">
                          {inv.user.email}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                            isInstructor
                              ? "bg-status-success/15 text-status-success"
                              : "bg-action-primary/15 text-action-primary"
                          }`}
                        >
                          {isInstructor ? (
                            <GraduationCap className="h-3 w-3" />
                          ) : (
                            <Shield className="h-3 w-3" />
                          )}
                          <span>{inv.role.name}</span>
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-text-muted">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          Expires: {new Date(inv.expiresAt).toLocaleDateString()}
                        </span>
                        <span className="font-mono text-[11px] text-text-muted">
                          ID: {inv.id.substring(0, 8)}...
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRevoke(inv.id)}
                        className="p-1.5 rounded-control text-text-muted hover:text-status-danger hover:bg-status-danger/10 transition-colors cursor-pointer"
                        title="Revoke invitation"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
