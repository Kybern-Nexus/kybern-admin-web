"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  listSubmittedCapstones,
  requestCapstoneChanges,
  approveCapstoneGraduation,
  type Capstone,
} from "@/lib/api/academy";
import { AcademyNav } from "@/components/academy/academy-nav";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import {
  Award,
  ExternalLink,
  Code2,
  Globe,
  FileCode2,
  Check,
  X,
  Sparkles,
} from "lucide-react";
import { isKybernApiError } from "@/lib/errors";

export default function CapstoneGraduationPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [offset, setOffset] = React.useState(0);
  const pageSize = 20;
  const [selectedCapstone, setSelectedCapstone] =
    React.useState<Capstone | null>(null);
  const [reviewFeedback, setReviewFeedback] = React.useState("");
  const [decisionModalType, setDecisionModalType] = React.useState<
    "approve" | "changes" | null
  >(null);
  const [modalError, setModalError] = React.useState<string | null>(null);
  const [successBanner, setSuccessBanner] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push("/login?redirect=/academy/capstones");
    }
  }, [authLoading, isAuthenticated, router]);

  const {
    data: page,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["admin", "academy", "capstones", offset],
    queryFn: async () => {
      return listSubmittedCapstones({ limit: pageSize, offset });
    },
    enabled: isAuthenticated,
  });

  const capstones = page?.data ?? [];

  // Approve and Graduate Mutation
  const approveMutation = useMutation({
    mutationFn: async ({
      capstoneId,
      expectedUpdatedAt,
      feedback,
    }: {
      capstoneId: string;
      expectedUpdatedAt: string;
      feedback: string;
    }) => {
      return await approveCapstoneGraduation(capstoneId, {
        expectedUpdatedAt,
        feedback,
      });
    },
    onSuccess: (res) => {
      setSuccessBanner(
        `Graduation approved. The learner can download their certificate, and alumni profile ${res.data.alumni.slug} is published.`,
      );
      setDecisionModalType(null);
      setSelectedCapstone(null);
      setReviewFeedback("");
      queryClient.invalidateQueries({
        queryKey: ["admin", "academy", "capstones"],
      });
    },
    onError: (err) => {
      setModalError(
        isKybernApiError(err)
          ? err.message
          : "Failed to approve capstone graduation.",
      );
    },
  });

  // Request Changes Mutation
  const requestChangesMutation = useMutation({
    mutationFn: async ({
      capstoneId,
      expectedUpdatedAt,
      feedback,
    }: {
      capstoneId: string;
      expectedUpdatedAt: string;
      feedback: string;
    }) => {
      return await requestCapstoneChanges(capstoneId, {
        expectedUpdatedAt,
        feedback,
      });
    },
    onSuccess: () => {
      setSuccessBanner(
        "Your feedback has been saved. The learner can submit an updated revision.",
      );
      setDecisionModalType(null);
      setSelectedCapstone(null);
      setReviewFeedback("");
      queryClient.invalidateQueries({
        queryKey: ["admin", "academy", "capstones"],
      });
    },
    onError: (err) => {
      setModalError(
        isKybernApiError(err) ? err.message : "Failed to request changes.",
      );
    },
  });

  return (
    <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      <AcademyNav />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border-default">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary flex items-center gap-2.5">
            <Award className="h-6 w-6 text-action-primary" />
            <span>Capstone Projects & Graduation Decisions</span>
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Record graduation decisions for submitted capstones and publish
            approved graduates.
          </p>
        </div>
      </div>

      {successBanner && (
        <div
          role="status"
          className="flex items-center justify-between p-4 rounded-card border border-status-success/30 bg-status-success/10 text-xs text-status-success"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>{successBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessBanner(null)}
            aria-label="Dismiss confirmation"
            className="text-status-success hover:opacity-75"
          >
            ✕
          </button>
        </div>
      )}

      {/* Capstones List */}
      <div className="rounded-card border border-border-default bg-surface-raised shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-border-default flex items-center justify-between">
          <h2 className="text-base font-bold text-text-primary">
            Awaiting Graduation Decision ({page?.meta.total ?? 0})
          </h2>
          <span className="text-xs text-text-muted">
            Ordered oldest submitted revision first
          </span>
        </div>

        {isLoading ? (
          <div
            role="status"
            className="p-12 text-center text-sm text-text-muted"
          >
            Loading submitted capstone projects...
          </div>
        ) : error ? (
          <div role="alert" className="p-8 text-center space-y-3">
            <h3 className="text-sm font-semibold">
              {isKybernApiError(error) && error.status === 403
                ? "Graduation access unavailable"
                : "Unable to load graduation requests"}
            </h3>
            <p className="text-sm text-text-muted">
              {isKybernApiError(error) && error.status === 403
                ? "Your account does not have permission to manage graduation decisions."
                : "Please try again. A failed request does not mean the queue is empty."}
            </p>
            <Button variant="secondary" onClick={() => void refetch()}>
              Try again
            </Button>
          </div>
        ) : capstones.length === 0 ? (
          <div className="p-16 text-center space-y-3">
            <Award className="h-10 w-10 text-text-muted mx-auto opacity-50" />
            <p className="text-sm text-text-muted">
              No capstone submissions currently awaiting graduation review.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border-default">
            {capstones.map((cap) => (
              <div
                key={cap.id}
                className="p-6 hover:bg-surface-subtle/30 transition-colors flex flex-col md:flex-row md:items-start justify-between gap-6"
              >
                <div className="space-y-3 max-w-3xl">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-surface-subtle text-action-primary border border-border-default">
                      Rev #{cap.revisionCount}
                    </span>
                    <h3 className="text-lg font-bold text-text-primary">
                      {cap.title}
                    </h3>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider ${
                        cap.status === "approved"
                          ? "bg-status-success/15 text-status-success border border-status-success/30"
                          : cap.status === "submitted"
                            ? "bg-status-info/15 text-status-info border border-status-info/30"
                            : "bg-status-warning/15 text-status-warning border border-status-warning/30"
                      }`}
                    >
                      {cap.status.replace("_", " ")}
                    </span>
                  </div>

                  <p className="text-xs text-text-muted leading-relaxed">
                    {cap.description}
                  </p>

                  {/* Project Links */}
                  <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
                    {cap.repositoryUrl && (
                      <a
                        href={cap.repositoryUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-text-primary hover:text-action-primary transition-colors"
                      >
                        <Code2 className="h-3.5 w-3.5" />
                        <span>Code Repository</span>
                        <ExternalLink className="h-3 w-3 opacity-60" />
                      </a>
                    )}
                    {cap.liveDemoUrl && (
                      <a
                        href={cap.liveDemoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-action-primary hover:underline transition-colors"
                      >
                        <Globe className="h-3.5 w-3.5" />
                        <span>Live Deployment</span>
                        <ExternalLink className="h-3 w-3 opacity-60" />
                      </a>
                    )}
                    {cap.architectureDiagramUrl && (
                      <a
                        href={cap.architectureDiagramUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-text-muted hover:text-text-primary transition-colors"
                      >
                        <FileCode2 className="h-3.5 w-3.5" />
                        <span>Architecture Spec</span>
                        <ExternalLink className="h-3 w-3 opacity-60" />
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-4 text-[11px] text-text-muted">
                    <span>
                      Submitted:{" "}
                      {cap.submittedAt
                        ? new Date(cap.submittedAt).toLocaleDateString()
                        : "Pending"}
                    </span>
                    <span>Enrollment ID: {cap.enrollmentId}</span>
                  </div>
                </div>

                {/* Review Actions */}
                <div className="flex flex-row md:flex-col gap-2 shrink-0">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setSelectedCapstone(cap);
                      setModalError(null);
                      setReviewFeedback("");
                      setDecisionModalType("approve");
                    }}
                    className="gap-1.5"
                  >
                    <Check className="h-4 w-4" />
                    <span>Approve & Graduate</span>
                  </Button>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSelectedCapstone(cap);
                      setModalError(null);
                      setReviewFeedback("");
                      setDecisionModalType("changes");
                    }}
                    className="gap-1.5"
                  >
                    <X className="h-4 w-4 text-status-warning" />
                    <span>Request Changes</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {page && page.meta.total > pageSize && (
        <nav
          aria-label="Graduation queue pages"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-xs text-text-muted">
            Page {Math.floor(offset / pageSize) + 1} of{" "}
            {Math.ceil(page.meta.total / pageSize)}
          </p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              disabled={offset === 0 || isLoading}
              onClick={() => setOffset(Math.max(0, offset - pageSize))}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              disabled={offset + pageSize >= page.meta.total || isLoading}
              onClick={() => setOffset(offset + pageSize)}
            >
              Next
            </Button>
          </div>
        </nav>
      )}
      {/* Decision Review Modal */}
      {decisionModalType && selectedCapstone && (
        <Dialog
          open
          onClose={() => setDecisionModalType(null)}
          busy={approveMutation.isPending || requestChangesMutation.isPending}
          title={
            decisionModalType === "approve"
              ? "Approve graduation"
              : "Request a capstone revision"
          }
        >
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-border-default">
              <div className="flex items-center gap-2">
                <Award
                  className={`h-5 w-5 ${
                    decisionModalType === "approve"
                      ? "text-status-success"
                      : "text-status-warning"
                  }`}
                />
                <h3 className="text-base font-bold text-text-primary">
                  {decisionModalType === "approve"
                    ? "Approve Capstone & Issue Graduation"
                    : "Request Capstone Revision"}
                </h3>
              </div>
            </div>

            <div className="p-3.5 rounded-card bg-surface-base space-y-1 text-xs">
              <span className="text-text-muted">Target Project:</span>
              <strong className="block text-text-primary text-sm font-bold">
                {selectedCapstone.title}
              </strong>
              <div className="text-[11px] text-text-muted">
                Revision #{selectedCapstone.revisionCount} • ID:{" "}
                {selectedCapstone.id}
              </div>
            </div>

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
                if (!reviewFeedback.trim()) {
                  setModalError("Review feedback is required.");
                  return;
                }

                if (decisionModalType === "approve") {
                  approveMutation.mutate({
                    capstoneId: selectedCapstone.id,
                    expectedUpdatedAt: selectedCapstone.updatedAt,
                    feedback: reviewFeedback.trim(),
                  });
                } else {
                  requestChangesMutation.mutate({
                    capstoneId: selectedCapstone.id,
                    expectedUpdatedAt: selectedCapstone.updatedAt,
                    feedback: reviewFeedback.trim(),
                  });
                }
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label
                  htmlFor="graduation-feedback"
                  className="block font-semibold text-text-muted uppercase tracking-wider mb-1.5"
                >
                  {decisionModalType === "approve"
                    ? "Commendation & Academic Citation *"
                    : "Detailed Required Improvements *"}
                </label>
                <textarea
                  id="graduation-feedback"
                  disabled={
                    approveMutation.isPending ||
                    requestChangesMutation.isPending
                  }
                  className="w-full rounded-control border border-border-default bg-surface-base px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-action-primary/20 min-h-[100px]"
                  placeholder={
                    decisionModalType === "approve"
                      ? "Outstanding demonstration of distributed system design, clean commit discipline, and comprehensive integration testing."
                      : "Please add integration tests covering database disconnection failover and document the caching layer in README.md."
                  }
                  value={reviewFeedback}
                  onChange={(e) => setReviewFeedback(e.target.value)}
                  required
                />
              </div>

              {decisionModalType === "approve" && (
                <div className="p-3 rounded bg-status-success/10 border border-status-success/20 text-[11px] text-status-success space-y-1">
                  <strong>Graduation approval</strong>
                  <p>
                    Approving completes this enrollment, records the graduation,
                    makes the completion certificate available, and publishes
                    the graduate’s alumni profile.
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-border-default">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setDecisionModalType(null)}
                  disabled={
                    approveMutation.isPending ||
                    requestChangesMutation.isPending
                  }
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant={
                    decisionModalType === "approve" ? "primary" : "danger"
                  }
                  size="sm"
                  disabled={
                    approveMutation.isPending ||
                    requestChangesMutation.isPending
                  }
                >
                  {approveMutation.isPending || requestChangesMutation.isPending
                    ? "Submitting Decision..."
                    : decisionModalType === "approve"
                      ? "Approve Graduation"
                      : "Submit Change Requests"}
                </Button>
              </div>
            </form>
          </div>
        </Dialog>
      )}
    </div>
  );
}
