"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { acceptInvitation } from "@/lib/api/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MailCheck, AlertCircle, CheckCircle2 } from "lucide-react";
import { isKybernApiError } from "@/lib/errors";

export default function AcceptInvitationPage() {
  const router = useRouter();
  const [token, setToken] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const hash = window.location.hash.replace(/^#/, "");
      const params = new URLSearchParams(hash);
      const hashToken = params.get("token");
      if (hashToken) {
        setToken(hashToken);
      }
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    if (!token) {
      setErrorMessage("No invitation token detected. Please use the exact link sent to your email.");
      return;
    }

    if (password.length < 15) {
      setErrorMessage("Password must be at least 15 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setIsLoading(true);

    try {
      await acceptInvitation({
        token,
        password,
      });
      setSuccess(true);
      setTimeout(() => {
        router.push("/login?accepted=true");
      }, 2500);
    } catch (err) {
      if (isKybernApiError(err)) {
        if (err.status === 400) {
          setErrorMessage("This invitation token is invalid, expired, or already used.");
        } else {
          setErrorMessage(err.message || "Failed to accept invitation.");
        }
      } else {
        setErrorMessage("An unexpected network error occurred. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-panel bg-action-primary/10 text-action-primary border border-action-primary/20 mb-2">
            <MailCheck className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            Accept Kybern Invitation
          </h1>
          <p className="text-sm text-text-muted">
            Configure your account credential to activate your privileged access.
          </p>
        </div>

        <div className="rounded-card border border-border-default bg-surface-raised p-6 sm:p-8 shadow-xs">
          {success ? (
            <div className="text-center space-y-3 py-4">
              <CheckCircle2 className="h-10 w-10 text-status-success mx-auto" />
              <h2 className="text-base font-semibold text-text-primary">
                Invitation Accepted!
              </h2>
              <p className="text-xs text-text-muted">
                Your account is now activated. Redirecting you to sign in...
              </p>
            </div>
          ) : (
            <>
              {errorMessage && (
                <div
                  role="alert"
                  className="mb-6 flex items-start gap-3 rounded-control border border-status-danger/20 bg-status-danger/10 p-3.5 text-xs text-status-danger"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {!token && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="manualToken"
                      className="text-xs font-semibold text-text-secondary"
                    >
                      Invitation Token
                    </label>
                    <Input
                      id="manualToken"
                      type="text"
                      required
                      placeholder="Paste your invitation token here"
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="password"
                    className="text-xs font-semibold text-text-secondary"
                  >
                    Create Initial Password (min. 15 characters)
                  </label>
                  <Input
                    id="password"
                    type="password"
                    required
                    minLength={15}
                    placeholder="•••••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isLoading}
                  />
                  <p className="text-[11px] text-text-muted">
                    Must be at least 15 Unicode characters.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="confirmPassword"
                    className="text-xs font-semibold text-text-secondary"
                  >
                    Confirm Initial Password
                  </label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    required
                    minLength={15}
                    placeholder="•••••••••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={isLoading}
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full mt-2"
                  isLoading={isLoading}
                  loadingText="Activating Account..."
                >
                  Accept & Activate Account
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
