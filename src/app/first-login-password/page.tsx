"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { changeFirstLoginPassword } from "@/lib/api/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KeyRound, AlertCircle, CheckCircle2 } from "lucide-react";
import { isKybernApiError } from "@/lib/errors";

export default function FirstLoginPasswordPage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    if (newPassword.length < 15) {
      setErrorMessage("New password must be at least 15 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setIsLoading(true);

    try {
      await changeFirstLoginPassword({
        currentPassword,
        newPassword,
      });
      setSuccess(true);
      setTimeout(() => {
        router.push("/login?passwordChanged=true");
      }, 2000);
    } catch (err) {
      if (isKybernApiError(err)) {
        setErrorMessage(err.message || "Failed to update temporary password.");
      } else {
        setErrorMessage("An unexpected error occurred. Please try again.");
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
            <KeyRound className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            Set Permanent Password
          </h1>
          <p className="text-sm text-text-muted">
            You signed in with a temporary invitation credential. Please choose your permanent account password.
          </p>
        </div>

        <div className="rounded-card border border-border-default bg-surface-raised p-6 sm:p-8 shadow-xs">
          {success ? (
            <div className="text-center space-y-3 py-4">
              <CheckCircle2 className="h-10 w-10 text-status-success mx-auto" />
              <h2 className="text-base font-semibold text-text-primary">
                Password Successfully Updated
              </h2>
              <p className="text-xs text-text-muted">
                Temporary sessions have been revoked. Redirecting you to sign in with your permanent password...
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
                <div className="space-y-1.5">
                  <label
                    htmlFor="currentPassword"
                    className="text-xs font-semibold text-text-secondary"
                  >
                    Temporary / Current Password
                  </label>
                  <Input
                    id="currentPassword"
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    disabled={isLoading}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="newPassword"
                    className="text-xs font-semibold text-text-secondary"
                  >
                    New Permanent Password (min. 15 characters)
                  </label>
                  <Input
                    id="newPassword"
                    type="password"
                    required
                    minLength={15}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={isLoading}
                  />
                  <p className="text-[11px] text-text-muted">
                    Must be 15–1024 Unicode characters. Stored securely with Argon2id.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="confirmPassword"
                    className="text-xs font-semibold text-text-secondary"
                  >
                    Confirm Permanent Password
                  </label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    required
                    minLength={15}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={isLoading}
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full mt-2"
                  isLoading={isLoading}
                  loadingText="Updating Password..."
                >
                  Save & Activate Account
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
