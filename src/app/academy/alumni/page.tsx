"use client";
import { QueryState } from "@/components/ui/query-state";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  listAlumni,
  unpublishAlumni,
  type AlumniProfile,
} from "@/lib/api/academy";
import { AcademyNav } from "@/components/academy/academy-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Users2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Code2,
  Globe,
  EyeOff,
  Search,
  Award,
} from "lucide-react";
import { isKybernApiError } from "@/lib/errors";

export default function AlumniManagementPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedProfileForUnpublish, setSelectedProfileForUnpublish] =
    React.useState<AlumniProfile | null>(null);
  const [unpublishReason, setUnpublishReason] = React.useState("");
  const [modalError, setModalError] = React.useState<string | null>(null);
  const [successBanner, setSuccessBanner] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push("/login?redirect=/academy/alumni");
    }
  }, [authLoading, isAuthenticated, router]);

  const {
    data: alumni,
    isLoading,
    error: fetchError,
    refetch,
  } = useQuery({
    queryKey: ["admin", "academy", "alumni"],
    queryFn: async () => {
      const res = await listAlumni();
      return res.data || [];
    },
    enabled: isAuthenticated,
  });

  const unpublishMutation = useMutation({
    mutationFn: async ({
      profileId,
      expectedUpdatedAt,
      reason,
    }: {
      profileId: string;
      expectedUpdatedAt: string;
      reason: string;
    }) => {
      return await unpublishAlumni(profileId, {
        expectedUpdatedAt,
        reason,
      });
    },
    onSuccess: () => {
      setSuccessBanner("Alumni profile unpublished successfully.");
      setSelectedProfileForUnpublish(null);
      setUnpublishReason("");
      queryClient.invalidateQueries({
        queryKey: ["admin", "academy", "alumni"],
      });
    },
    onError: (err) => {
      setModalError(
        isKybernApiError(err) ? err.message : "Failed to unpublish profile.",
      );
    },
  });

  const filteredAlumni = React.useMemo(() => {
    if (!alumni) return [];
    if (!searchQuery.trim()) return alumni;
    const q = searchQuery.toLowerCase();
    return alumni.filter(
      (a) =>
        a.displayName.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q) ||
        a.cohortName.toLowerCase().includes(q) ||
        a.capstoneTitle.toLowerCase().includes(q),
    );
  }, [alumni, searchQuery]);

  if (fetchError)
    return (
      <QueryState
        loading={false}
        error={fetchError}
        retry={() => void refetch()}
      />
    );

  return (
    <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <AcademyNav />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border-default">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary flex items-center gap-2.5">
            <Users2 className="h-6 w-6 text-action-primary" />
            <span>Alumni Directory & Verification Management</span>
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Manage public graduate directories, credentials verification, and
            alumni profile visibility.
          </p>
        </div>
      </div>

      {successBanner && (
        <div
          role="status"
          className="flex items-center justify-between p-4 rounded-card border border-status-success/30 bg-status-success/10 text-xs text-status-success"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessBanner(null)}
            className="text-status-success hover:opacity-75"
          >
            ✕
          </button>
        </div>
      )}

      {/* Search Bar */}
      <div className="p-4 rounded-card border border-border-default bg-surface-raised flex items-center gap-3">
        <Search className="h-4 w-4 text-text-muted shrink-0" />
        <input
          type="text"
          placeholder="Search by graduate name, slug, cohort, or capstone title..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-transparent text-sm text-text-primary focus:outline-none placeholder:text-text-muted"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="text-xs text-text-muted hover:text-text-primary"
          >
            Clear
          </button>
        )}
      </div>

      {/* Alumni Profiles List */}
      <div className="rounded-card border border-border-default bg-surface-raised shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-border-default flex items-center justify-between">
          <h2 className="text-base font-bold text-text-primary">
            Published Alumni Profiles ({filteredAlumni.length})
          </h2>
          <span className="text-xs text-text-muted">
            Graduates displayed in public directories
          </span>
        </div>

        {isLoading ? (
          <div className="p-12 text-center text-sm text-text-muted">
            Loading alumni records...
          </div>
        ) : filteredAlumni.length === 0 ? (
          <div className="p-16 text-center space-y-3">
            <Users2 className="h-10 w-10 text-text-muted mx-auto opacity-50" />
            <p className="text-sm text-text-muted">
              {searchQuery
                ? "No alumni found matching your search."
                : "No published alumni profiles found."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border-default">
            {filteredAlumni.map((profile) => (
              <div
                key={profile.id}
                className="p-6 hover:bg-surface-subtle/30 transition-colors flex flex-col md:flex-row md:items-start justify-between gap-6"
              >
                <div className="space-y-2.5 max-w-3xl">
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-base font-bold text-text-primary">
                      {profile.displayName}
                    </h3>
                    <span className="font-mono text-xs text-action-primary bg-action-primary/10 px-2 py-0.5 rounded">
                      @{profile.slug}
                    </span>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-status-success/15 text-status-success border border-status-success/30 uppercase text-[10px]">
                      Verified Graduate
                    </span>
                  </div>

                  <div className="text-xs text-text-muted flex items-center gap-2">
                    <span className="font-semibold text-text-primary">
                      {profile.cohortName}
                    </span>
                    <span>•</span>
                    <span>{profile.courseName}</span>
                  </div>

                  <div className="p-3 rounded-card bg-surface-base border border-border-default space-y-1 text-xs">
                    <span className="font-bold text-text-primary">
                      Capstone: {profile.capstoneTitle}
                    </span>
                    <p className="text-text-muted text-[11px] line-clamp-2">
                      {profile.capstoneDescription}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
                    {profile.repositoryUrl && (
                      <a
                        href={profile.repositoryUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-text-primary hover:text-action-primary transition-colors"
                      >
                        <Code2 className="h-3.5 w-3.5" />
                        <span>Code</span>
                        <ExternalLink className="h-3 w-3 opacity-60" />
                      </a>
                    )}
                    {profile.liveDemoUrl && (
                      <a
                        href={profile.liveDemoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-action-primary hover:underline transition-colors"
                      >
                        <Globe className="h-3.5 w-3.5" />
                        <span>Live Demo</span>
                        <ExternalLink className="h-3 w-3 opacity-60" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSelectedProfileForUnpublish(profile);
                      setModalError(null);
                      setUnpublishReason("");
                    }}
                    className="gap-1.5 text-status-danger hover:bg-status-danger/10"
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>Unpublish Profile</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Unpublish Confirmation Modal */}
      {selectedProfileForUnpublish && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-card border border-border-default bg-surface-raised p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-border-default">
              <div className="flex items-center gap-2 text-status-danger">
                <EyeOff className="h-5 w-5" />
                <h3 className="text-base font-bold text-text-primary">
                  Unpublish Alumni Profile
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProfileForUnpublish(null)}
                className="text-text-muted hover:text-text-primary text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-text-muted">
              Soft-unpublishing removes{" "}
              <strong className="text-text-primary">
                {selectedProfileForUnpublish.displayName} (@
                {selectedProfileForUnpublish.slug})
              </strong>{" "}
              from public directories while retaining full graduation history
              for audit verification.
            </p>

            {modalError && (
              <div
                role="alert"
                className="p-3 rounded-control border border-status-danger/20 bg-status-danger/10 text-xs text-status-danger"
              >
                {modalError}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!unpublishReason.trim()) {
                  setModalError("Please provide an administrative reason.");
                  return;
                }

                unpublishMutation.mutate({
                  profileId: selectedProfileForUnpublish.id,
                  expectedUpdatedAt:
                    selectedProfileForUnpublish.updatedAt ||
                    selectedProfileForUnpublish.createdAt,
                  reason: unpublishReason.trim(),
                });
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block font-semibold text-text-muted uppercase tracking-wider mb-1.5">
                  Administrative Reason *
                </label>
                <textarea
                  className="w-full rounded-control border border-border-default bg-surface-base px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-action-primary/20 min-h-[80px]"
                  placeholder="e.g. Graduate requested privacy; profile temporarily withdrawn."
                  value={unpublishReason}
                  onChange={(e) => setUnpublishReason(e.target.value)}
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-border-default">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setSelectedProfileForUnpublish(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="danger"
                  size="sm"
                  disabled={unpublishMutation.isPending}
                >
                  {unpublishMutation.isPending
                    ? "Unpublishing..."
                    : "Confirm Unpublish"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
