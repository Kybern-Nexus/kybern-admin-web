"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { getWorkspaceAccess, type WorkspaceAccess } from "@/lib/api/auth";
import { env } from "@/lib/env";

const accessKey = ["auth", "workspaces"] as const;
const labels = {
  learner: "Student portal",
  instructor: "Instructor workspace",
  admin: "Admin portal",
};
export function workspaceHref(key: keyof WorkspaceAccess): string {
  const local =
    env.NEXT_PUBLIC_APP_ENV === "development" ||
    env.NEXT_PUBLIC_APP_ENV === "test";
  const staging = env.NEXT_PUBLIC_APP_ENV === "staging";
  const academy = local
    ? "http://localhost:3000"
    : staging
      ? "https://academy-staging.kybernnexus.com"
      : "https://academy.kybernnexus.com";
  const admin = local
    ? "http://localhost:3001"
    : staging
      ? "https://admin-staging.kybernnexus.com"
      : "https://admin.kybernnexus.com";
  return key === "admin"
    ? admin
    : academy + (key === "learner" ? "/learn" : "/instructor");
}
export function useWorkspaceAccess() {
  const auth = useAuth();
  return useQuery({
    queryKey: accessKey,
    queryFn: getWorkspaceAccess,
    enabled: auth.isAuthenticated && !auth.mustChangePassword,
    staleTime: 30_000,
    refetchOnWindowFocus: "always",
    retry: false,
  });
}
export function WorkspaceSwitcher({
  current,
}: {
  current: keyof WorkspaceAccess;
}) {
  const access = useWorkspaceAccess();
  const others = (Object.keys(labels) as (keyof WorkspaceAccess)[]).filter(
    (key) =>
      key !== current &&
      key !== "admin" &&
      current !== "admin" &&
      access.data?.[key],
  );
  if (!others.length) return null;
  return (
    <nav
      aria-label="Switch workspace"
      className="my-4 space-y-2 border-t border-border-default pt-4"
    >
      <p className="text-xs font-semibold text-text-muted">Switch workspace</p>
      {others.map((key) => (
        <Link
          key={key}
          href={workspaceHref(key)}
          className="block rounded-lg px-3 py-2 text-sm text-text-primary transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-action-primary"
        >
          {labels[key]} →
        </Link>
      ))}
    </nav>
  );
}
export function WorkspaceGate({
  workspace,
  children,
}: {
  workspace: keyof WorkspaceAccess;
  children: ReactNode;
}) {
  const auth = useAuth(),
    router = useRouter(),
    path = usePathname();
  const access = useWorkspaceAccess();
  const [signingOut, setSigningOut] = useState(false),
    [logoutError, setLogoutError] = useState("");
  useEffect(() => {
    if (auth.isLoading || auth.sessionError) return;
    if (!auth.isAuthenticated)
      router.replace(`/login?redirect=${encodeURIComponent(path)}`);
    else if (auth.mustChangePassword)
      router.replace(
        `/first-login-password?redirect=${encodeURIComponent(path)}`,
      );
  }, [
    auth.isLoading,
    auth.sessionError,
    auth.isAuthenticated,
    auth.mustChangePassword,
    router,
    path,
  ]);
  async function signOut() {
    setSigningOut(true);
    setLogoutError("");
    try {
      await auth.logout();
      router.replace("/login?reauth=1");
    } catch {
      setLogoutError(
        "We couldn’t sign out. Check your connection and try again.",
      );
    } finally {
      setSigningOut(false);
    }
  }
  if (
    !auth.sessionError &&
    (auth.isLoading ||
      !auth.isAuthenticated ||
      auth.mustChangePassword ||
      access.isPending)
  )
    return (
      <p role="status" className="p-8 text-sm text-text-muted">
        Checking workspace access…
      </p>
    );
  if (!auth.sessionError && !access.isError && access.data?.[workspace])
    return <>{children}</>;
  const failed = Boolean(auth.sessionError || access.isError);
  return (
    <main
      id="main"
      className="mx-auto flex min-h-[75vh] w-full max-w-xl flex-col justify-center gap-4 p-6 text-text-primary"
    >
      <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
        {labels[workspace]}
      </p>
      <h1 className="text-2xl font-semibold">
        {failed
          ? "We couldn’t check your access"
          : "This workspace isn’t available to this account"}
      </h1>
      <p className="text-sm text-text-muted">
        {failed
          ? "Please retry. We’ll keep this workspace closed until your access is confirmed."
          : workspace === "learner"
            ? "The student portal requires a learner enrollment. An instructor or admin role alone does not grant student access."
            : workspace === "instructor"
              ? "The instructor workspace requires an instructor role and an active staff relationship."
              : "The admin portal requires administrator access and an active staff relationship."}
      </p>
      {auth.user?.email && (
        <p className="break-all text-sm">Signed in as {auth.user.email}</p>
      )}
      {!failed && <WorkspaceSwitcher current={workspace} />}
      {failed && (
        <button
          className="rounded-lg border border-border-default px-4 py-3 text-sm hover:bg-surface-subtle"
          onClick={() => {
            void auth.refetchUser();
            void access.refetch();
          }}
        >
          Try again
        </button>
      )}
      <button
        disabled={signingOut}
        className="rounded-lg border border-border-default px-4 py-3 text-sm hover:bg-surface-subtle disabled:opacity-50"
        onClick={() => void signOut()}
      >
        {signingOut ? "Signing out…" : "Sign out and use another account"}
      </button>
      {logoutError && (
        <p role="alert" className="text-sm text-status-danger">
          {logoutError}
        </p>
      )}
      <p className="text-xs text-text-muted">
        Sign-out ends this app’s session. Your session in the other app stays
        signed in.
      </p>
    </main>
  );
}
