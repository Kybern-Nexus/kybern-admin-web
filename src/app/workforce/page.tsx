"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { isKybernApiError } from "@/lib/errors";
import {
  getWorkforceMember,
  listWorkforceMembers,
  offboardWorkforceMember,
  reactivateWorkforceMember,
  suspendWorkforceMember,
  type WorkforceMember,
  type WorkforceMemberStatus,
  type WorkforceRelationship,
} from "@/lib/api/workforce";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertCircle,
  ArrowDownUp,
  ArrowRight,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  CircleHelp,
  Copy,
  FileClock,
  Filter,
  Loader2,
  MoreHorizontal,
  Search,
  Shield,
  ShieldAlert,
  UserRound,
  UserRoundX,
  Users,
  X,
} from "lucide-react";

type FilterStatus = "all" | WorkforceMemberStatus;
type ActionKind = "suspend" | "reactivate" | "offboard";

const statusOptions: { value: FilterStatus; label: string }[] = [
  { value: "all", label: "All staff" },
  { value: "active", label: "Active" },
  { value: "pending", label: "Pending" },
  { value: "suspended", label: "Suspended" },
  { value: "ended", label: "Ended" },
];

function prettyDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("en-NG", { dateStyle: "medium" }).format(date);
}

function shortId(value: string) {
  return `${value.slice(0, 8)}…${value.slice(-4)}`;
}

function StatusPill({ status }: { status: WorkforceMemberStatus }) {
  const classes: Record<WorkforceMemberStatus, string> = {
    active:
      "bg-emerald-500/10 text-emerald-700 ring-emerald-600/20 dark:text-emerald-300",
    pending:
      "bg-amber-500/10 text-amber-800 ring-amber-600/20 dark:text-amber-300",
    suspended:
      "bg-rose-500/10 text-rose-700 ring-rose-600/20 dark:text-rose-300",
    ended: "bg-zinc-500/10 text-zinc-600 ring-zinc-500/20 dark:text-zinc-300",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ring-1 ring-inset ${classes[status]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}

function Field({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-medium uppercase tracking-[.08em] text-text-muted">
        {label}
      </p>
      <div
        className={`text-sm text-text-primary ${mono ? "break-all font-mono text-xs" : "font-medium"}`}
      >
        {value}
      </div>
    </div>
  );
}

function SkeletonRows() {
  return (
    <div className="divide-y divide-border-default animate-pulse">
      {Array.from({ length: 6 }, (_, index) => (
        <div
          key={index}
          className="grid grid-cols-[1.5fr_1fr_1fr_1fr_36px] items-center gap-4 px-5 py-4"
        >
          <div className="space-y-2">
            <div className="h-3 w-32 rounded bg-surface-subtle" />
            <div className="h-2.5 w-24 rounded bg-surface-subtle" />
          </div>
          <div className="h-6 w-20 rounded-full bg-surface-subtle" />
          <div className="h-3 w-24 rounded bg-surface-subtle" />
          <div className="h-3 w-20 rounded bg-surface-subtle" />
          <div className="h-8 w-8 rounded-control bg-surface-subtle" />
        </div>
      ))}
    </div>
  );
}

export default function WorkforcePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [status, setStatus] = React.useState<FilterStatus>("all");
  const [relationship, setRelationship] = React.useState<
    "all" | WorkforceRelationship
  >("all");
  const [search, setSearch] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [action, setAction] = React.useState<{
    member: WorkforceMember;
    kind: ActionKind;
  } | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState<string | null>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (!authLoading && !isAuthenticated)
      router.replace("/login?redirect=/workforce");
  }, [authLoading, isAuthenticated, router]);

  const listQuery = useQuery({
    queryKey: ["admin", "workforce", "members", status, relationship],
    queryFn: () =>
      listWorkforceMembers({
        limit: 100,
        offset: 0,
        ...(status === "all" ? {} : { status }),
        ...(relationship === "all" ? {} : { relationship }),
      }),
    enabled: isAuthenticated,
  });

  const detailQuery = useQuery({
    queryKey: ["admin", "workforce", "member", selectedId],
    queryFn: () => getWorkforceMember(selectedId!),
    enabled: isAuthenticated && Boolean(selectedId),
  });

  const actionMutation = useMutation({
    mutationFn: async ({
      member,
      kind,
    }: {
      member: WorkforceMember;
      kind: ActionKind;
    }) => {
      const request = { expectedVersion: member.version };
      if (kind === "suspend") return suspendWorkforceMember(member.id, request);
      if (kind === "reactivate")
        return reactivateWorkforceMember(member.id, request);
      return offboardWorkforceMember(member.id, request);
    },
    onSuccess: async (_, variables) => {
      const labels: Record<ActionKind, string> = {
        suspend: "Staff access suspended",
        reactivate: "Staff access restored",
        offboard: "Workforce relationship ended",
      };
      setNotice(labels[variables.kind]);
      setAction(null);
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ["admin", "workforce"] });
    },
    onError: (error) =>
      setActionError(
        isKybernApiError(error)
          ? error.message
          : "That change couldn’t be saved. Please try again.",
      ),
  });

  const members = listQuery.data?.data ?? [];
  const filtered = members.filter((member) =>
    `${member.id} ${member.identityUserId} ${member.identity?.email ?? ""} ${member.identity?.displayName ?? ""} ${member.identity?.firstName ?? ""} ${member.identity?.lastName ?? ""} ${member.identity?.roles.map((role) => role.name).join(" ") ?? ""} ${member.relationship} ${member.status}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const total = listQuery.data?.meta.total ?? 0;
  const detail = detailQuery.data?.data;

  React.useEffect(() => {
    if (selectedId) closeRef.current?.focus();
  }, [selectedId]);

  React.useEffect(() => {
    if (!selectedId && !action) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !actionMutation.isPending) {
        setSelectedId(null);
        setAction(null);
        setActionError(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, action, actionMutation.isPending]);

  async function copyValue(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      window.setTimeout(() => setCopied(null), 1400);
    } catch {
      setNotice("Clipboard access is unavailable in this browser.");
    }
  }

  if (authLoading)
    return (
      <div className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="h-8 w-64 animate-pulse rounded bg-surface-subtle" />
        <div className="h-[460px] animate-pulse rounded-card border border-border-default bg-surface-raised" />
      </div>
    );
  if (!isAuthenticated) return null;

  const actionCopy: Record<
    ActionKind,
    { title: string; body: string; cta: string; icon: typeof ShieldAlert }
  > = {
    suspend: {
      title: "Suspend this staff member?",
      body: "Staff-only application access will be revoked while the relationship is suspended. Their Identity account and unrelated roles remain intact.",
      cta: "Suspend access",
      icon: ShieldAlert,
    },
    reactivate: {
      title: "Restore staff access?",
      body: "This reactivates the Workforce relationship. Access within individual applications remains governed by that application’s own permissions.",
      cta: "Restore access",
      icon: Check,
    },
    offboard: {
      title: "End this Workforce relationship?",
      body: "This is permanent. Staff-only application access is revoked; the Identity account and unrelated roles are not deleted.",
      cta: "End relationship",
      icon: UserRoundX,
    },
  };

  return (
    <div className="mx-auto w-full max-w-7xl flex-1 space-y-7 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <header className="flex flex-col gap-5 border-b border-border-default pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs text-text-muted">
            <Link
              href="/"
              className="rounded hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              Admin Portal
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-text-secondary">Workforce</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-control bg-action-primary/10 text-action-primary">
              <Users className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-text-primary sm:text-[28px]">
                Workforce
              </h1>
              <p className="mt-1 text-sm text-text-muted">
                Manage staff relationships and their active status.
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-border-default bg-surface-raised px-3 py-2 text-xs text-text-secondary">
            <Shield className="h-3.5 w-3.5 text-action-primary" />
            Authorized staff directory
          </span>
          <Link href="/invitations">
            <Button size="sm" className="gap-2">
              <Users className="h-4 w-4" />
              Invite staff
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </header>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="rounded-card border border-border-default bg-surface-raised p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-text-primary">
                Staff relationships
              </p>
              <p className="mt-1 text-xs leading-5 text-text-muted">
                A workforce record is separate from a person’s Identity account
                and application roles.
              </p>
            </div>
            <span className="rounded-full bg-surface-subtle px-2.5 py-1 text-[11px] font-medium text-text-secondary">
              {total} records
            </span>
          </div>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Search names, emails or roles</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search names, emails or roles"
                className="workforce-directory-control h-10 pl-10"
              />
            </label>
            <label className="relative sm:w-44">
              <span className="sr-only">Filter by status</span>
              <Filter className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
              <select
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as FilterStatus)
                }
                className="workforce-directory-control h-10 w-full appearance-none [&>option]:text-text-primary rounded-control border border-border-default bg-surface-raised pl-10 pr-10 text-sm text-text-primary outline-none transition focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                {statusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            </label>
            <label className="relative sm:w-44">
              <span className="sr-only">Filter by relationship</span>
              <BriefcaseBusiness className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
              <select
                value={relationship}
                onChange={(event) =>
                  setRelationship(
                    event.target.value as "all" | WorkforceRelationship,
                  )
                }
                className="workforce-directory-control h-10 w-full appearance-none [&>option]:text-text-primary rounded-control border border-border-default bg-surface-raised pl-10 pr-10 text-sm text-text-primary outline-none transition focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <option value="all">All relationships</option>
                <option value="employee">Employee</option>
                <option value="contractor">Contractor</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            </label>
          </div>
        </div>
        <aside className="flex items-start gap-3 rounded-card border border-action-primary/15 bg-action-primary/[.04] p-5">
          <CircleHelp className="mt-0.5 h-4 w-4 shrink-0 text-action-primary" />
          <div>
            <p className="text-xs font-semibold text-text-primary">
              Relationships and roles
            </p>
            <p className="mt-1.5 text-xs leading-5 text-text-muted">
              Employee or contractor describes the staff relationship. Role
              badges show assigned application access, such as administrator or
              instructor. A person can hold more than one role.
            </p>
          </div>
        </aside>
      </section>

      {notice && (
        <div
          className="flex items-center gap-2 rounded-control border border-emerald-600/20 bg-emerald-500/10 px-4 py-3 text-sm text-text-primary"
          role="status"
        >
          <Check className="h-4 w-4 text-emerald-600" />
          {notice}
          <button
            onClick={() => setNotice(null)}
            className="ml-auto rounded p-1 text-text-muted transition hover:bg-surface-raised hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            aria-label="Dismiss notice"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <section className="overflow-hidden rounded-card border border-border-default bg-surface-raised shadow-xs">
        <div className="flex flex-col gap-2 border-b border-border-default px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold text-text-primary">Directory</h2>
            <p className="mt-0.5 text-xs text-text-muted">
              Newest records first · up to 100 per result page
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs text-text-muted">
            <ArrowDownUp className="h-3.5 w-3.5" />
            Newest first
          </div>
        </div>
        {listQuery.isLoading ? (
          <SkeletonRows />
        ) : listQuery.isError ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-rose-500/10 text-rose-600">
              <AlertCircle className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-sm font-semibold text-text-primary">
              We couldn’t load the workforce
            </h3>
            <p className="mt-1 max-w-sm text-xs leading-5 text-text-muted">
              {isKybernApiError(listQuery.error) &&
              listQuery.error.status === 403
                ? "This directory requires an active staff relationship and permission to read staff records. Ask your administrator to check your staff access."
                : "Check your connection, then try loading the directory again."}
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-4"
              onClick={() => void listQuery.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-surface-subtle text-text-muted">
              <Users className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-sm font-semibold text-text-primary">
              {search
                ? "No matching staff records"
                : "No workforce records yet"}
            </h3>
            <p className="mt-1 max-w-sm text-xs leading-5 text-text-muted">
              {search
                ? "Try a name, email or role, or clear your search."
                : "When an invitation is accepted, the new staff relationship appears here."}
            </p>
            {search ? (
              <Button
                variant="quiet"
                size="sm"
                className="mt-2"
                onClick={() => setSearch("")}
              >
                Clear search
              </Button>
            ) : (
              <Link href="/invitations" className="mt-4">
                <Button size="sm">
                  Invite your first staff member
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            )}
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[minmax(160px,1.2fr)_minmax(200px,1.5fr)_minmax(150px,1fr)_100px_100px_40px] items-center gap-4 border-b border-border-default bg-surface-subtle/40 px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[.09em] text-text-muted xl:grid">
              <span>Staff member</span>
              <span>Email address</span>
              <span>Application roles</span>
              <span>Status</span>
              <span>Relationship</span>
              <span />
            </div>
            <div className="divide-y divide-border-default">
              {filtered.map((member) => (
                <div
                  key={member.id}
                  className="group flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-surface-subtle/35 sm:px-5 xl:grid xl:grid-cols-[minmax(160px,1.2fr)_minmax(200px,1.5fr)_minmax(150px,1fr)_100px_100px_40px] xl:items-center xl:gap-4"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(member.id)}
                    className="flex min-w-0 items-center gap-3 rounded-control text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border-default bg-surface-subtle text-text-secondary">
                      <UserRound className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-text-primary">
                        {member.identity?.displayName ||
                          [
                            member.identity?.firstName,
                            member.identity?.lastName,
                          ]
                            .filter(Boolean)
                            .join(" ") ||
                          "Name not added"}
                      </span>
                      <span className="mt-1 block text-[10px] text-text-muted">
                        {member.identity?.displayName
                          ? [
                              member.identity.firstName,
                              member.identity.lastName,
                            ]
                              .filter(Boolean)
                              .join(" ")
                          : "Staff profile"}
                      </span>
                    </span>
                  </button>
                  <div className="min-w-0 break-words text-xs text-text-secondary">
                    <span className="mr-2 text-[10px] uppercase tracking-wide text-text-muted xl:hidden">
                      Email
                    </span>
                    {member.identity?.email ?? "Identity details unavailable"}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] uppercase tracking-wide text-text-muted xl:hidden">
                      Roles
                    </span>
                    {member.identity?.roles.length ? (
                      member.identity.roles.map((role) => (
                        <span
                          key={role.key}
                          className="rounded-full border border-border-default bg-surface-subtle px-2 py-1 text-[10px] font-medium text-text-primary"
                        >
                          {role.name}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-text-muted">
                        No assigned roles
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between sm:justify-start">
                    <span className="text-[10px] uppercase tracking-wide text-text-muted xl:hidden">
                      Status
                    </span>
                    <StatusPill status={member.status} />
                  </div>
                  <div className="flex items-center justify-between text-xs capitalize text-text-secondary sm:justify-start">
                    <span className="text-[10px] uppercase tracking-wide text-text-muted xl:hidden">
                      Relationship
                    </span>
                    {member.relationship}
                  </div>
                  <div className="flex justify-end">
                    <Button
                      variant="quiet"
                      size="icon"
                      aria-label={`View staff details for ${member.identity?.email ?? shortId(member.id)}`}
                      onClick={() => setSelectedId(member.id)}
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            {listQuery.data && (
              <div className="flex flex-col gap-2 border-t border-border-default bg-surface-subtle/25 px-5 py-3 text-[11px] text-text-muted sm:flex-row sm:items-center sm:justify-between">
                <span>
                  Showing {filtered.length} of {total} records in this result
                  set
                </span>
                <span>
                  Staff details are visible to authorized administrators
                </span>
              </div>
            )}
          </>
        )}
      </section>

      <footer className="flex flex-col gap-2 border-t border-border-default pt-4 text-[11px] leading-5 text-text-muted sm:flex-row sm:items-center sm:justify-between">
        <span className="inline-flex items-center gap-1.5">
          <FileClock className="h-3.5 w-3.5" />
          Lifecycle updates are version-checked to prevent overwriting a newer
          change.
        </span>
        <span>Directory data supplied by Kybern Workforce</span>
      </footer>

      {selectedId && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-zinc-950/35 backdrop-blur-[2px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedId(null);
          }}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="member-detail-title"
            className="flex h-full w-full max-w-lg flex-col border-l border-border-default bg-surface-raised shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-border-default px-6 py-5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[.12em] text-action-primary">
                  Workforce record
                </p>
                <h2
                  id="member-detail-title"
                  className="mt-1 text-lg font-bold text-text-primary"
                >
                  Member details
                </h2>
                <p className="mt-1 text-xs text-text-muted">
                  Staff profile, relationship and access
                </p>
              </div>
              <Button
                ref={closeRef}
                variant="quiet"
                size="icon"
                aria-label="Close member details"
                onClick={() => setSelectedId(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-6">
              {detailQuery.isLoading ? (
                <div className="space-y-4 animate-pulse">
                  {Array.from({ length: 6 }, (_, i) => (
                    <div
                      key={i}
                      className="h-12 rounded-control bg-surface-subtle"
                    />
                  ))}
                </div>
              ) : detailQuery.isError ? (
                <div className="rounded-control border border-rose-600/20 bg-rose-500/10 p-4 text-sm text-text-primary">
                  <div className="flex gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                    Couldn’t load the latest record details.
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-3"
                    onClick={() => void detailQuery.refetch()}
                  >
                    Retry
                  </Button>
                </div>
              ) : (
                detail && (
                  <>
                    {detail.identity && (
                      <div className="mb-5 space-y-2 rounded-card border border-border-default bg-surface-subtle/35 p-4">
                        <p className="text-sm font-semibold text-text-primary">
                          {detail.identity.displayName ||
                            [
                              detail.identity.firstName,
                              detail.identity.lastName,
                            ]
                              .filter(Boolean)
                              .join(" ") ||
                            "Name not added"}
                        </p>
                        <p className="break-words text-sm text-text-secondary">
                          {detail.identity.email}
                        </p>
                        <p className="text-[10px] uppercase tracking-wide text-text-muted">
                          Application roles
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {detail.identity.roles.map((role) => (
                            <span
                              key={role.key}
                              className="rounded-full border border-border-default bg-surface-raised px-2 py-1 text-xs text-text-primary"
                            >
                              {role.name}
                            </span>
                          ))}
                          {!detail.identity.roles.length && (
                            <span className="text-xs text-text-muted">
                              No assigned roles
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                    <div className="flex items-center justify-between rounded-card border border-border-default bg-surface-subtle/35 p-4">
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 place-items-center rounded-full border border-border-default bg-surface-raised text-text-secondary">
                          <UserRound className="h-4 w-4" />
                        </span>
                        <div>
                          <div className="text-sm font-semibold capitalize text-text-primary">
                            {detail.relationship}
                          </div>
                          <p className="mt-0.5 text-xs text-text-muted">
                            Workforce relationship
                          </p>
                        </div>
                      </div>
                      <StatusPill status={detail.status} />
                    </div>
                    <div className="mt-6 grid gap-5 sm:grid-cols-2">
                      <Field
                        label="Workforce record ID"
                        mono
                        value={
                          <span className="inline-flex items-center gap-1.5">
                            {detail.id}
                            <button
                              onClick={() => void copyValue(detail.id)}
                              className="rounded p-1 text-text-muted transition hover:bg-surface-subtle hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                              aria-label="Copy workforce record ID"
                            >
                              {copied === detail.id ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </span>
                        }
                      />
                      <Field
                        label="Identity user ID"
                        mono
                        value={
                          <span className="inline-flex items-center gap-1.5">
                            {detail.identityUserId}
                            <button
                              onClick={() =>
                                void copyValue(detail.identityUserId)
                              }
                              className="rounded p-1 text-text-muted transition hover:bg-surface-subtle hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                              aria-label="Copy Identity user ID"
                            >
                              {copied === detail.identityUserId ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </span>
                        }
                      />
                      <Field
                        label="Created"
                        value={prettyDate(detail.createdAt)}
                      />
                      <Field
                        label="Last updated"
                        value={prettyDate(detail.updatedAt)}
                      />
                      <Field
                        label="Activated"
                        value={prettyDate(detail.activatedAt)}
                      />
                      <Field
                        label="Status changed"
                        value={prettyDate(detail.statusChangedAt)}
                      />
                      {detail.suspendedAt && (
                        <Field
                          label="Suspended"
                          value={prettyDate(detail.suspendedAt)}
                        />
                      )}
                      {detail.endedAt && (
                        <Field
                          label="Relationship ended"
                          value={prettyDate(detail.endedAt)}
                        />
                      )}
                      <Field
                        label="Record version"
                        value={`v${detail.version}`}
                      />
                    </div>
                    <div className="mt-6 rounded-control border border-border-default bg-surface-subtle/30 p-4">
                      <div className="flex gap-2">
                        <CircleHelp className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
                        <p className="text-xs leading-5 text-text-muted">
                          Private Identity profile fields aren’t part of this
                          response. Use this stable ID when coordinating with a
                          trusted identity support workflow.
                        </p>
                      </div>
                    </div>
                    <div className="mt-6">
                      <h3 className="text-xs font-semibold uppercase tracking-[.08em] text-text-muted">
                        Relationship activity
                      </h3>
                      <div className="mt-3 space-y-3 border-l border-border-default pl-4">
                        <div className="relative">
                          <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-surface-raised bg-action-primary" />
                          <p className="text-xs font-medium text-text-primary">
                            {detail.status === "ended"
                              ? "Relationship ended"
                              : detail.status === "suspended"
                                ? "Access suspended"
                                : detail.status === "active"
                                  ? "Workforce relationship active"
                                  : "Invitation accepted"}
                          </p>
                          <p className="mt-1 text-[11px] text-text-muted">
                            {prettyDate(detail.statusChangedAt)}
                          </p>
                        </div>
                        <div className="relative">
                          <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-surface-raised bg-text-muted/50" />
                          <p className="text-xs font-medium text-text-primary">
                            Workforce record created
                          </p>
                          <p className="mt-1 text-[11px] text-text-muted">
                            {prettyDate(detail.createdAt)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </>
                )
              )}
            </div>
            {detail && detail.status !== "ended" && (
              <div className="space-y-3 border-t border-border-default bg-surface-subtle/20 px-6 py-4">
                <p className="text-[10px] font-semibold uppercase tracking-[.1em] text-text-muted">
                  Access controls
                </p>
                <div className="flex flex-wrap gap-2">
                  {detail.status === "active" && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="text-amber-700 dark:text-amber-300"
                      onClick={() => {
                        setAction({ member: detail, kind: "suspend" });
                        setActionError(null);
                      }}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Suspend access
                    </Button>
                  )}
                  {detail.status === "suspended" && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setAction({ member: detail, kind: "reactivate" });
                        setActionError(null);
                      }}
                    >
                      <Check className="h-3.5 w-3.5" />
                      Restore access
                    </Button>
                  )}
                  <Button
                    variant="quiet"
                    size="sm"
                    className="text-status-danger hover:bg-status-danger/10"
                    onClick={() => {
                      setAction({ member: detail, kind: "offboard" });
                      setActionError(null);
                    }}
                  >
                    <UserRoundX className="h-3.5 w-3.5" />
                    End relationship
                  </Button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {action && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center bg-zinc-950/45 p-4 backdrop-blur-[2px]"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !actionMutation.isPending
            ) {
              setAction(null);
              setActionError(null);
            }
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="workforce-action-title"
            className="w-full max-w-md rounded-card border border-border-default bg-surface-raised p-6 shadow-2xl"
          >
            <div
              className={`grid h-10 w-10 place-items-center rounded-full ${action.kind === "reactivate" ? "bg-emerald-500/10 text-emerald-700" : "bg-rose-500/10 text-rose-700"}`}
            >
              {React.createElement(actionCopy[action.kind].icon, {
                className: "h-5 w-5",
              })}
            </div>
            <h2
              id="workforce-action-title"
              className="mt-4 text-base font-bold text-text-primary"
            >
              {actionCopy[action.kind].title}
            </h2>
            <p className="mt-2 text-sm leading-6 text-text-muted">
              {actionCopy[action.kind].body}
            </p>
            <div className="mt-4 rounded-control border border-border-default bg-surface-subtle/35 p-3 text-xs text-text-secondary">
              <span className="font-medium">Record:</span>{" "}
              {shortId(action.member.id)}{" "}
              <span className="mx-1 text-text-muted">·</span> version{" "}
              {action.member.version}
            </div>
            {actionError && (
              <div
                className="mt-4 flex items-start gap-2 rounded-control border border-status-danger/20 bg-status-danger/10 p-3 text-xs text-status-danger"
                role="alert"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {actionError}
              </div>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={actionMutation.isPending}
                onClick={() => {
                  setAction(null);
                  setActionError(null);
                }}
              >
                Cancel
              </Button>
              <Button
                variant={action.kind === "reactivate" ? "primary" : "danger"}
                size="sm"
                isLoading={actionMutation.isPending}
                loadingText="Saving…"
                onClick={() => actionMutation.mutate(action)}
              >
                {actionCopy[action.kind].cta}
              </Button>
            </div>
          </section>
        </div>
      )}
      {actionMutation.isPending && (
        <div className="sr-only" role="status">
          <Loader2 className="animate-spin" />
          Saving workforce update
        </div>
      )}
    </div>
  );
}
