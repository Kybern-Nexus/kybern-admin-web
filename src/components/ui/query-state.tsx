"use client";
import Link from "next/link";
import { isAuthError, isForbiddenError, isKybernApiError } from "@/lib/errors";
export function QueryState({
  loading,
  error,
  retry,
}: {
  loading: boolean;
  error: unknown;
  retry: () => void;
}) {
  if (loading)
    return (
      <section className="card pad" role="status" aria-busy="true">
        <p>Loading the latest information…</p>
        <div className="skeleton mt-6" />
        <div className="skeleton mt-4" />
      </section>
    );
  return (
    <section className="card pad" role="alert">
      <h2>
        {isAuthError(error)
          ? "Please sign in again."
          : isForbiddenError(error)
            ? "You don’t have access to this workspace."
            : "We couldn’t load this information."}
      </h2>
      <p className="small muted mt-3 mb-5">
        {isForbiddenError(error)
          ? "Contact the person managing your access if you need this workspace."
          : "Check your connection or try again."}
      </p>
      {isKybernApiError(error) && (
        <p className="small muted mb-5">
          Reference: {error.code}
          {error.requestId ? ` · ${error.requestId}` : ""}
        </p>
      )}
      {isAuthError(error) ? (
        <Link className="btn primary" href="/login?reauth=1">
          Sign in
        </Link>
      ) : (
        !isForbiddenError(error) && (
          <button className="btn" onClick={retry}>
            Try again
          </button>
        )
      )}
      {isForbiddenError(error) && (
        <Link className="btn" href="/login?reauth=1">
          Sign in with another account
        </Link>
      )}
    </section>
  );
}
