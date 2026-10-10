"use client";

import { ProfileEditor } from "@/components/account/profile-editor";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import {
  UserRound,
  ShieldCheck,
  LockKeyhole,
  Sun,
  Moon,
  Monitor,
  LoaderCircle,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useTheme, type Theme } from "@/providers/theme-provider";
import { requestPasswordReset } from "@/lib/api/auth";
import { isRateLimitError } from "@/lib/errors";
import { Dialog } from "@/components/ui/dialog";

type Section = "details" | "security" | "appearance";
const sections: { id: Section; label: string }[] = [
  { id: "details", label: "Account details" },
  { id: "security", label: "Security" },
  { id: "appearance", label: "Appearance" },
];
const date = (value?: string) =>
  value
    ? new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Africa/Lagos",
      }).format(new Date(value))
    : "Not available";

export default function AccountPage() {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const [section, setSection] = useState<Section>("details");
  const [dialog, setDialog] = useState<"reset" | "logout" | null>(null);
  const reset = useMutation({
    mutationFn: () => requestPasswordReset({ email: user!.email }),
    retry: false,
  });
  const signout = useMutation({
    mutationFn: logout,
    retry: false,
    onSuccess: () => router.replace("/login"),
  });
  if (!user) return null;
  const busy = reset.isPending || signout.isPending;
  function openDialog(kind: "reset" | "logout") {
    reset.reset();
    signout.reset();
    setDialog(kind);
  }
  return (
    <>
      <header className="pagehead">
        <div className="eyebrow">MY ACCOUNT</div>
        <h1>Profile & settings.</h1>
        <p>Your account details, security, and workspace preferences.</p>
      </header>
      <div className="account-tabs" role="group" aria-label="Account sections">
        {sections.map(({ id, label }) => (
          <button
            type="button"
            key={id}
            className={`btn ${section === id ? "primary" : ""}`}
            aria-pressed={section === id}
            onClick={() => setSection(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {section === "details" && (
        <div className="account-grid">
          <div className="stack">
            <ProfileEditor />
            <section className="card pad" aria-labelledby="identity-heading">
              <div className="row">
                <span className="account-avatar">
                  <UserRound />
                </span>
                <div className="min-w-0">
                  <div className="eyebrow">YOUR KYBERN ACCOUNT</div>
                  <h2 id="identity-heading" className="account-email">
                    {user.email}
                  </h2>
                  <span
                    className={`pill ${user.status === "active" ? "green" : "gold"}`}
                  >
                    {user.status}
                  </span>
                </div>
              </div>
              <dl className="detailgrid">
                <div className="full">
                  <dt>Email address</dt>
                  <dd>
                    {user.email}{" "}
                    <span
                      className={`pill ${user.emailVerifiedAt ? "green" : "gold"}`}
                    >
                      {user.emailVerifiedAt ? "Verified" : "Not verified"}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>Account created · WAT</dt>
                  <dd>{date(user.createdAt)}</dd>
                </div>
                <div>
                  <dt>Last account update · WAT</dt>
                  <dd>{date(user.updatedAt)}</dd>
                </div>
                <div className="full">
                  <dt>Account reference</dt>
                  <dd className="mono">{user.id}</dd>
                </div>
              </dl>
              <p className="small muted">
                Need to change your sign-in email? Contact the person
                responsible for managing your Kybern access to correct your
                sign-in email.
              </p>
            </section>
          </div>
          <aside className="card pad">
            <span className="tileicon">
              <ShieldCheck />
            </span>
            <h2 className="mt-5">Keep your account yours.</h2>
            <p className="small muted mt-3 mb-6">
              Manage your password and sign out when you finish on a shared
              device.
            </p>
            <button className="btn" onClick={() => setSection("security")}>
              Security settings
            </button>
          </aside>
        </div>
      )}
      {section === "security" && (
        <div className="account-grid">
          <section className="card pad">
            <h2>Account security</h2>
            <div className="account-setting">
              <div>
                <h3>Password recovery</h3>
                <p>
                  Request a private email link to choose a new password.
                  Resetting it ends all sessions.
                </p>
              </div>
              <button className="btn" onClick={() => openDialog("reset")}>
                Reset password
              </button>
            </div>
            <div className="account-setting">
              <div>
                <h3>Email verification</h3>
                <p>
                  {user.emailVerifiedAt
                    ? `Verified ${date(user.emailVerifiedAt)}`
                    : "Your email address has not been verified."}
                </p>
              </div>
              <span
                className={`pill ${user.emailVerifiedAt ? "green" : "gold"}`}
              >
                {user.emailVerifiedAt ? "Verified" : "Not verified"}
              </span>
            </div>
            <div className="account-setting">
              <div>
                <h3>Current session</h3>
                <p>Sign out of this browser when you finish working.</p>
              </div>
              <button
                className="btn danger"
                onClick={() => openDialog("logout")}
              >
                Sign out
              </button>
            </div>
          </section>
          <aside className="card pad">
            <span className="tileicon">
              <LockKeyhole />
            </span>
            <h2 className="mt-5">A private reset link</h2>
            <p className="small muted mt-3">
              Only use a password-reset email you requested. Never share your
              password or the link with anyone.
            </p>
          </aside>
        </div>
      )}
      {section === "appearance" && (
        <section className="card pad account-appearance">
          <h2>Make the workspace comfortable.</h2>
          <p className="small muted mt-2">
            Your colour preference is saved in this browser.
          </p>
          <div className="account-setting">
            <div>
              <h3>Colour theme</h3>
              <p>Choose a theme or follow your device setting.</p>
            </div>
            <div className="row wrap">
              {(
                [
                  { value: "light", label: "Light", icon: Sun },
                  { value: "dark", label: "Dark", icon: Moon },
                  { value: "system", label: "System", icon: Monitor },
                ] satisfies { value: Theme; label: string; icon: typeof Sun }[]
              ).map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  className={`btn ${theme === value ? "primary" : ""}`}
                  aria-pressed={theme === value}
                  onClick={() => setTheme(value)}
                >
                  <Icon />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
      <Dialog
        open={dialog !== null}
        busy={busy}
        onClose={() => setDialog(null)}
        title={
          dialog === "logout"
            ? "Sign out of this browser?"
            : reset.isSuccess
              ? "Check your inbox"
              : "Request a password reset"
        }
      >
        {dialog === "reset" &&
          (reset.isSuccess ? (
            <div role="status">
              <p>
                If your account is eligible, a reset link will be sent to{" "}
                {user.email}.
              </p>
              <p className="small muted mt-3">
                Check your spam folder too. Use the instructions in the email to
                choose a new password.
              </p>
            </div>
          ) : (
            <>
              <p>
                Request a reset link for{" "}
                <b className="account-email">{user.email}</b>.
              </p>
              <p className="small muted mt-3">
                Your current session stays active until a password reset is
                completed.
              </p>
            </>
          ))}
        {dialog === "logout" && (
          <p>Save any changes you want to keep before ending your session.</p>
        )}
        {(reset.isError || signout.isError) && (
          <p className="formerror" role="alert">
            {isRateLimitError(reset.error || signout.error)
              ? "Too many attempts. Wait a little before trying again."
              : "We couldn’t complete the request. Check your connection and try again."}
          </p>
        )}
        <div className="row wrap account-dialog-actions">
          <button
            className="btn"
            disabled={busy}
            onClick={() => setDialog(null)}
          >
            {reset.isSuccess ? "Done" : "Cancel"}
          </button>
          {!reset.isSuccess && (
            <button
              className={`btn ${dialog === "logout" ? "danger" : "primary"}`}
              disabled={busy}
              onClick={() =>
                dialog === "logout" ? signout.mutate() : reset.mutate()
              }
            >
              {busy && <LoaderCircle className="animate-spin" />}
              {busy
                ? "Please wait…"
                : dialog === "logout"
                  ? "Sign out"
                  : "Request reset email"}
            </button>
          )}
        </div>
      </Dialog>
    </>
  );
}
