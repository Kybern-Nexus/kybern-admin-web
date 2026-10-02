"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ShieldCheck, AlertCircle } from "lucide-react";
import { isKybernApiError } from "@/lib/errors";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/";

  const { login, isAuthenticated } = useAuth();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (isAuthenticated) {
      router.push(redirect);
    }
  }, [isAuthenticated, redirect, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const result = await login({ email, password });
      if (result.mustChangePassword) {
        router.push("/first-login-password");
      } else {
        router.push(redirect);
      }
    } catch (err) {
      if (isKybernApiError(err)) {
        if (err.status === 401) {
          setErrorMessage("Invalid administrator email or password.");
        } else if (err.status === 403) {
          setErrorMessage("Access denied. This portal is restricted to authorized platform administrators.");
        } else {
          setErrorMessage(err.message || "Authentication failed. Please verify your credentials.");
        }
      } else {
        setErrorMessage("An unexpected network error occurred. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-panel bg-action-primary/10 text-action-primary border border-action-primary/20 mb-2">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">
          Kybern Admin Portal
        </h1>
        <p className="text-sm text-text-muted">
          Authorized platform operations and administration sign-in.
        </p>
      </div>

      {/* Card */}
      <div className="rounded-card border border-border-default bg-surface-raised p-6 sm:p-8 shadow-xs">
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
              htmlFor="email"
              className="text-xs font-semibold text-text-secondary"
            >
              Administrator Email
            </label>
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="admin@kybernnexus.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isLoading}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="text-xs font-semibold text-text-secondary"
            >
              Password
            </label>
            <Input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isLoading}
            />
          </div>

          <Button
            type="submit"
            className="w-full mt-2"
            isLoading={isLoading}
            loadingText="Authenticating..."
          >
            Sign In to Platform Admin
          </Button>
        </form>
      </div>

      <div className="text-center text-xs text-text-muted">
        <p>
          Privileged sessions are monitored and authenticated via Gateway HttpOnly cookies.
        </p>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
      <React.Suspense
        fallback={
          <div className="text-sm text-text-muted animate-pulse">
            Loading sign-in...
          </div>
        }
      >
        <LoginForm />
      </React.Suspense>
    </div>
  );
}
