"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  acceptInvitation,
  acceptStaffInvitation,
  changeFirstLoginPassword,
  confirmRecovery,
  requestRecovery,
  type RecoveryKind,
} from "@/lib/api/auth";
import { useAuth } from "@/hooks/use-auth";
import { isKybernApiError } from "@/lib/errors";
import { AuthFrame, PasswordField } from "./auth-frame";

type Flow = RecoveryKind | "invitation" | "staff-invitation" | "first-login";
export function AccountFlow({
  kind,
  request = false,
}: {
  kind: Flow;
  request?: boolean;
}) {
  const queryClient = useQueryClient();
  const { logout } = useAuth();
  const isInvitation = kind === "invitation" || kind === "staff-invitation";
  const token = useRef("");
  const loaded = useRef(false);
  const [ready, setReady] = useState(request || kind === "first-login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [existingAccount, setExistingAccount] = useState(false);
  const [current, setCurrent] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    if (request || kind === "first-login" || loaded.current) return;
    loaded.current = true;
    token.current =
      new URLSearchParams(window.location.hash.slice(1)).get("token") || "";
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname + window.location.search,
    );
    setInvalid(!token.current);
    setReady(true);
  }, [kind, request]);
  const labels = {
    reset: "Choose a new password.",
    setup: "Create your first password.",
    verification: "Confirm your email.",
    invitation: "You’re invited to Kybern.",
    "staff-invitation": "Join the Kybern team.",
    "first-login": "One last account setup step.",
  };
  const requestTitle =
    kind === "reset"
      ? "Forgot your password?"
      : kind === "setup"
        ? "Set up your first password."
        : "Verify your email address.";
  const requestHref =
    kind === "reset"
      ? "/forgot-password"
      : kind === "setup"
        ? "/password-setup"
        : "/email-verification";
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    if (!request && kind !== "verification") {
      const length = Array.from(password).length;
      if (
        length < (existingAccount && kind === "invitation" ? 1 : 15) ||
        length > (existingAccount ? 4096 : 1024)
      ) {
        setError("Use between 15 and 1,024 characters for your new password.");
        return;
      }
      if (
        !(existingAccount && kind === "invitation") &&
        password !== confirmation
      ) {
        setError(
          "The passwords don’t match. Enter the same password in both fields.",
        );
        return;
      }
      if (Array.from(current).length > 1024) {
        setError("Your current password is too long.");
        return;
      }
    }
    setBusy(true);
    try {
      if (request) await requestRecovery(kind as RecoveryKind, email.trim());
      else if (kind === "staff-invitation")
        await acceptStaffInvitation({ token: token.current, password });
      else if (kind === "invitation")
        await acceptInvitation(
          existingAccount
            ? { token: token.current, currentPassword: password }
            : { token: token.current, password },
        );
      else if (kind === "first-login")
        await changeFirstLoginPassword({
          currentPassword: current,
          newPassword: password,
        });
      else await confirmRecovery(kind, token.current, password);
      if (!request && (kind === "reset" || kind === "first-login")) {
        queryClient.removeQueries({
          predicate: (query) =>
            query.queryKey[0] !== "auth" || query.queryKey[1] !== "me",
        });
        queryClient.setQueryData(["auth", "me"], null);
      }
      token.current = "";
      setPassword("");
      setConfirmation("");
      setCurrent("");
      setSuccess(true);
    } catch (err) {
      if (isKybernApiError(err) && err.status === 429)
        setError("Too many attempts. Wait a little before trying again.");
      else if (
        kind === "invitation" &&
        existingAccount &&
        isKybernApiError(err) &&
        err.status === 400
      )
        setError(
          "Check your current password and invitation. If your first-login password change is still required, sign in and complete it before accepting this role.",
        );
      else if (
        !request &&
        kind !== "first-login" &&
        isKybernApiError(err) &&
        [400, 404, 409, 410].includes(err.status)
      )
        setInvalid(true);
      else if (
        kind === "first-login" &&
        isKybernApiError(err) &&
        [400, 401].includes(err.status)
      )
        setError(
          "We couldn’t verify your current password or session. Check your password, or sign in again.",
        );
      else
        setError(
          "We couldn’t complete the request. Check your connection and try again.",
        );
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthFrame
      staff={kind === "staff-invitation"}
      title={
        success
          ? request
            ? "Check your inbox."
            : isInvitation
              ? "Invitation accepted."
              : kind === "verification"
                ? "Email verified."
                : "Your password is ready."
          : invalid
            ? "This link can’t be used."
            : request
              ? requestTitle
              : labels[kind]
      }
      description={
        success
          ? request
            ? "If your account is eligible, you’ll receive an email with the next step."
            : isInvitation
              ? existingAccount
                ? "Your additional role is ready. Sign in with your existing password."
                : "Sign in with your initial password to complete the required password change."
              : kind === "first-login" || kind === "reset"
                ? "All sessions have ended. Sign in again with your new password."
                : "You can now continue to sign in."
          : invalid
            ? "The link is missing, invalid, expired, or already used."
            : request
              ? kind === "setup"
                ? "Request a first-password link for an existing account with a verified email address."
                : "Enter your email address to request a private link."
              : isInvitation
                ? kind === "invitation"
                  ? "New to Kybern? Set your initial password. Already have an account? Confirm your current password to add this role. Complete any required first-login password change first."
                  : "Set an initial password. You’ll replace it during your first sign-in."
                : kind === "first-login"
                  ? "Replace the initial password you used to sign in. This ends all existing sessions."
                  : kind === "verification"
                    ? "Confirm the email address associated with this link."
                    : "Choose a memorable password you haven’t used elsewhere."
      }
    >
      {!ready ? (
        <p role="status">Opening your secure link…</p>
      ) : success ? (
        <div className="stack">
          <p role="status" className="small muted">
            {request
              ? `Check the inbox and spam folder for ${email}.`
              : kind === "staff-invitation"
                ? "Your staff relationship is active. Application access is granted separately by an administrator."
                : "Your request is complete."}
          </p>
          <Link className="btn primary" href="/login?reauth=1">
            Continue to sign in
          </Link>
          {request && (
            <button
              className="btn"
              onClick={() => {
                setSuccess(false);
                setError("");
              }}
            >
              Use a different email
            </button>
          )}
        </div>
      ) : invalid ? (
        <div className="stack">
          {isInvitation ? (
            <p className="small muted">
              Ask the administrator who invited you to issue a new invitation if
              needed.
            </p>
          ) : (
            <Link className="btn primary" href={requestHref}>
              Request a new link
            </Link>
          )}
          <Link className="btn" href="/login">
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} aria-busy={busy}>
          {error && (
            <p className="notice error mb-5" role="alert">
              {error}
            </p>
          )}
          {request ? (
            <label className="formfield">
              Email address
              <input
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
              />
            </label>
          ) : (
            kind !== "verification" && (
              <>
                {kind === "invitation" && (
                  <label className="flex items-center gap-3 mb-5 text-sm">
                    <input
                      type="checkbox"
                      checked={existingAccount}
                      disabled={busy}
                      onChange={(e) => {
                        setExistingAccount(e.target.checked);
                        setPassword("");
                        setConfirmation("");
                        setError("");
                      }}
                    />
                    I already have a Kybern account
                  </label>
                )}
                {kind === "first-login" && (
                  <PasswordField
                    label="Current password"
                    current
                    value={current}
                    onChange={setCurrent}
                    disabled={busy}
                  />
                )}
                <PasswordField
                  label={
                    existingAccount && kind === "invitation"
                      ? "Current password"
                      : isInvitation
                        ? "Initial password"
                        : "New password"
                  }
                  current={existingAccount && kind === "invitation"}
                  value={password}
                  onChange={setPassword}
                  disabled={busy}
                />
                <p className="small muted mb-5">
                  {existingAccount && kind === "invitation"
                    ? "Your password and existing roles will be preserved."
                    : "Use 15–1,024 characters. A memorable phrase works well."}
                </p>
                {!(existingAccount && kind === "invitation") && (
                  <PasswordField
                    label="Confirm password"
                    value={confirmation}
                    onChange={setConfirmation}
                    disabled={busy}
                  />
                )}
              </>
            )
          )}
          <button className="btn primary w-full" disabled={busy}>
            {busy
              ? "Please wait…"
              : request
                ? "Send link"
                : kind === "verification"
                  ? "Verify email"
                  : isInvitation
                    ? "Accept invitation"
                    : "Save password"}
          </button>
          {kind === "first-login" && (
            <button
              type="button"
              className="btn w-full mt-4"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await logout();
                  window.location.assign("/login?reauth=1");
                } catch {
                  setError("We couldn’t end your session. Try again.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Sign out
            </button>
          )}
          <Link className="auth-return" href="/login?reauth=1">
            Back to sign in
          </Link>
        </form>
      )}
    </AuthFrame>
  );
}
