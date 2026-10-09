"use client";
import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { isKybernApiError } from "@/lib/errors";
import { AuthFrame, PasswordField } from "@/components/auth/auth-frame";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const destination = params.get("redirect") || "/";
  const safeDestination =
    destination.startsWith("/") &&
    !destination.startsWith("//") &&
    !/[\\\x00-\x20]/.test(destination) &&
    !destination.startsWith("/login")
      ? destination
      : "/";
  const { login, isAuthenticated } = useAuth();
  const submitting = useRef(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (isAuthenticated && params.get("reauth") !== "1" && !submitting.current)
      router.replace(safeDestination);
  }, [isAuthenticated, params, router, safeDestination]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (Array.from(password).length > 1024) {
      setError("Your password is too long.");
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await login({ email: email.trim(), password });
      setPassword("");
      router.replace(
        result.mustChangePassword ? "/first-login-password" : safeDestination,
      );
    } catch (err) {
      submitting.current = false;
      setBusy(false);
      setError(
        isKybernApiError(err) && err.status === 401
          ? "The email or password is incorrect. Check your details and try again."
          : isKybernApiError(err) && err.status === 429
            ? "Too many attempts. Wait a little before trying again."
            : "We couldn’t sign you in. Check your connection and try again.",
      );
    }
  }
  return (
    <AuthFrame
      title="Welcome back."
      description="Enter your details to continue to the admin workspace."
    >
      <form onSubmit={submit} aria-busy={busy}>
        {error && (
          <p className="notice error mb-5" role="alert">
            {error}
          </p>
        )}
        <label className="formfield">
          Email address
          <input
            type="email"
            required
            autoComplete="username"
            maxLength={254}
            value={email}
            disabled={busy}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <PasswordField
          current
          label="Password"
          value={password}
          onChange={setPassword}
          disabled={busy}
        />
        <div className="between mb-5">
          <span className="small muted">Your Kybern account</span>
          <Link href="/forgot-password" className="arrowlink">
            Forgot password?
          </Link>
        </div>
        <button className="btn primary w-full" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="auth-hint">
        Invited recently? Open the link in your invitation email to set up your
        account first.
      </p>
      <Link href="/password-setup" className="auth-return">
        Already have access but no password?
      </Link>
    </AuthFrame>
  );
}
export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <p className="p-8" role="status">
          Opening sign-in…
        </p>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
