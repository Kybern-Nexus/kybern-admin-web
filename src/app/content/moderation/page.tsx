"use client";
import { QueryState } from "@/components/ui/query-state";

import * as React from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  listAdminBlogComments,
  moderateBlogComment,
  type AdminBlogComment,
  type BlogCommentStatus,
} from "@/lib/api/content";
import { isKybernApiError } from "@/lib/errors";
import {
  Shield,
  Check,
  X,
  EyeOff,
  Eye,
  ArrowRight,
  MessageSquare,
  AlertCircle,
  Loader2,
} from "lucide-react";

export default function CommentModerationPage() {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const [filter, setFilter] = React.useState<
    "pending" | "approved" | "rejected" | "hidden" | "all"
  >("pending");
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  // Reason modal for rejection or hiding
  const [reasonModal, setReasonModal] = React.useState<{
    comment: AdminBlogComment;
    action: "approve" | "reject" | "hide" | "restore";
  } | null>(null);
  const [reasonText, setReasonText] = React.useState("");
  const [modalError, setModalError] = React.useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Query
  const {
    data: commentsData,
    isLoading,
    error: fetchError,
    refetch,
  } = useQuery({
    queryKey: ["content", "comments", filter],
    queryFn: async () => {
      const statusParam =
        filter === "all" || filter === "hidden"
          ? undefined
          : (filter as BlogCommentStatus);
      const res = await listAdminBlogComments({
        status: statusParam,
        includeHidden: true,
        limit: 100,
      });
      return res.data || [];
    },
    enabled: isAuthenticated,
  });

  const comments = commentsData || [];

  // Mutation
  const moderateMutation = useMutation({
    mutationFn: async ({
      commentId,
      expectedVersion,
      decision,
      reason,
    }: {
      commentId: string;
      expectedVersion: number;
      decision: "approve" | "reject" | "hide" | "restore";
      reason: string;
    }) => {
      return await moderateBlogComment(commentId, {
        expectedVersion,
        decision,
        reason,
      });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["content", "comments"] });
      setReasonModal(null);
      setReasonText("");
      const actionText =
        variables.decision === "approve"
          ? "approved"
          : variables.decision === "reject"
            ? "rejected"
            : variables.decision === "hide"
              ? "hidden"
              : "restored";
      showToast(`Comment ${actionText} successfully.`);
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        setModalError(err.message || "Failed to moderate comment.");
      } else {
        setModalError("An unexpected error occurred.");
      }
    },
  });

  const handleOpenModal = (
    comment: AdminBlogComment,
    action: "approve" | "reject" | "hide" | "restore",
  ) => {
    setModalError(null);
    setReasonText("");
    if (action === "approve") {
      // Quick approve with standard audit note
      moderateMutation.mutate({
        commentId: comment.id,
        expectedVersion: comment.version,
        decision: "approve",
        reason: "Approved by administrator review",
      });
    } else {
      setReasonModal({ comment, action });
    }
  };

  const handleConfirmDecision = (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    if (!reasonModal) return;

    if (!reasonText.trim()) {
      setModalError("A reason is required for moderation records.");
      return;
    }

    moderateMutation.mutate({
      commentId: reasonModal.comment.id,
      expectedVersion: reasonModal.comment.version,
      decision: reasonModal.action,
      reason: reasonText.trim(),
    });
  };

  const filteredComments = comments.filter((c) => {
    if (filter === "hidden") return Boolean(c.hiddenAt);
    if (filter === "all") return true;
    return c.status === filter;
  });

  const pendingCount = comments.filter((c) => c.status === "pending").length;
  const approvedCount = comments.filter(
    (c) => c.status === "approved" && !c.hiddenAt,
  ).length;
  const hiddenCount = comments.filter((c) => Boolean(c.hiddenAt)).length;

  if (fetchError)
    return (
      <QueryState
        loading={false}
        error={fetchError}
        retry={() => void refetch()}
      />
    );

  return (
    <div className="stack">
      {toastMessage && (
        <div className="toast" role="status">
          {toastMessage}
        </div>
      )}

      {/* Page Header */}
      <div className="between wrap pagehead">
        <div>
          <span className="eyebrow">
            CONTENT MANAGEMENT &middot; MODERATION
          </span>
          <h1>Reader comments & discussions.</h1>
          <p>
            Review reader submissions, preserve respectful discourse, and
            maintain discussion evidence.
          </p>
        </div>
        <div className="row wrap">
          <Link href="/content/blog" className="btn quiet">
            <span>&larr; Back to articles</span>
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="stats">
        <div className="card stat">
          <div className="between">
            <span className="eyebrow">AWAITING REVIEW</span>
            <Shield className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{pendingCount}</div>
          <div className="description">Submitted reader comments</div>
        </div>

        <div className="card stat">
          <div className="between">
            <span className="eyebrow">APPROVED PUBLIC</span>
            <Check className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{approvedCount}</div>
          <div className="description">Visible on published articles</div>
        </div>

        <div className="card stat">
          <div className="between">
            <span className="eyebrow">HIDDEN OR REJECTED</span>
            <EyeOff className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{hiddenCount}</div>
          <div className="description">Withdrawn for policy breach</div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="card pad">
        <div className="row wrap gap-2">
          {[
            { id: "pending", label: "Pending approval", count: pendingCount },
            { id: "approved", label: "Approved" },
            { id: "rejected", label: "Rejected" },
            { id: "hidden", label: "Hidden", count: hiddenCount },
            { id: "all", label: "All comments" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`btn quiet small ${filter === tab.id ? "active font-bold" : ""}`}
              onClick={() => setFilter(tab.id as typeof filter)}
            >
              <span>{tab.label}</span>
              {typeof tab.count === "number" && tab.count > 0 && (
                <span className="pill gold small text-[10px] ml-1">
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Comments List */}
      <div className="card pad space-y-4">
        {isLoading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
            <span className="small text-muted">
              Loading moderation queue...
            </span>
          </div>
        ) : filteredComments.length === 0 ? (
          <div className="py-12 text-center text-muted small">
            No comments found in this view.
          </div>
        ) : (
          filteredComments.map((c) => (
            <div
              key={c.id}
              className="p-4 rounded-card border border-border-default bg-surface-subtle space-y-3"
            >
              <div className="between wrap gap-2">
                <div className="row gap-2 items-center">
                  <strong>{c.displayName}</strong>
                  <span className="small muted block">
                    on <code className="mono text-xs">/{c.slug}</code>
                  </span>
                  <span
                    className={`pill small text-[10px] ${
                      c.status === "approved"
                        ? "green"
                        : c.status === "pending"
                          ? "gold"
                          : "red"
                    }`}
                  >
                    {c.status}
                  </span>
                  {c.hiddenAt && (
                    <span className="pill red small text-[10px]">Hidden</span>
                  )}
                </div>
                <div className="small muted">
                  {new Date(c.createdAt).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
              </div>

              <div className="text-sm leading-relaxed p-3 rounded-control bg-surface-card border border-border-default/60">
                {c.body}
              </div>

              <div className="between wrap gap-2 pt-1 border-t border-border-default/40">
                <span className="small text-muted mono text-[11px]">
                  Rev #{c.revisionNumber} &middot; Concurrency v{c.version}
                </span>

                <div className="row gap-2">
                  {c.status === "pending" && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOpenModal(c, "approve")}
                        disabled={moderateMutation.isPending}
                        className="btn small primary"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenModal(c, "reject")}
                        className="btn small text-red"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </>
                  )}

                  {c.status === "approved" && !c.hiddenAt && (
                    <button
                      type="button"
                      onClick={() => handleOpenModal(c, "hide")}
                      className="btn small quiet text-red"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Hide from public</span>
                    </button>
                  )}

                  {c.hiddenAt && (
                    <button
                      type="button"
                      onClick={() => handleOpenModal(c, "restore")}
                      className="btn small quiet text-green"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Restore to public</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Decision / Reason Modal */}
      {reasonModal && (
        <div className="modal-backdrop">
          <div className="card modal-card p-6 max-w-md w-full space-y-4">
            <div className="between">
              <h2>
                {reasonModal.action === "reject"
                  ? "Reject comment"
                  : reasonModal.action === "hide"
                    ? "Hide comment"
                    : "Restore comment"}
              </h2>
              <button
                type="button"
                onClick={() => setReasonModal(null)}
                className="iconbtn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div className="banner error text-xs flex items-center gap-2">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <p className="text-sm text-muted">
              {reasonModal.action === "reject"
                ? `Rejecting this comment will permanently exclude it from the public blog article.`
                : reasonModal.action === "hide"
                  ? `Hiding this comment removes it from view while preserving an immutable moderation record.`
                  : `Restoring this comment will make it publicly visible again.`}
            </p>

            <form onSubmit={handleConfirmDecision} className="space-y-4">
              <div>
                <label className="small muted block mb-1">
                  Moderation reason <span className="text-red">*</span>
                </label>
                <textarea
                  className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                  rows={3}
                  placeholder="e.g. Promotional link, offensive content, or off-topic solicitation"
                  value={reasonText}
                  onChange={(e) => setReasonText(e.target.value)}
                  required
                />
              </div>

              <div className="between pt-2">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setReasonModal(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={moderateMutation.isPending || !reasonText.trim()}
                  className={`btn ${
                    reasonModal.action === "restore" ? "primary" : "destructive"
                  }`}
                >
                  {moderateMutation.isPending
                    ? "Submitting..."
                    : `Confirm ${reasonModal.action}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
