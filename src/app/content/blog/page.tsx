"use client";
import { QueryState } from "@/components/ui/query-state";

import * as React from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  getBlogStats,
  createAdminBlogPost,
  updateAdminBlogPost,
  publishAdminBlogPost,
  unpublishAdminBlogPost,
  type BlogPostStat,
  type BlogPost,
  type BlogPostStatus,
} from "@/lib/api/content";
import { isKybernApiError } from "@/lib/errors";
import {
  BookOpen,
  Plus,
  ArrowRight,
  Check,
  BarChart2,
  Shield,
  X,
  FileText,
  AlertCircle,
  Eye,
  Heart,
  MessageSquare,
  Loader2,
} from "lucide-react";

export default function BlogPublishingPage() {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  // Editor Modal
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editingPost, setEditingPost] = React.useState<BlogPost | null>(null);
  const [title, setTitle] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [editorError, setEditorError] = React.useState<string | null>(null);

  // Visibility Modal
  const [visibilityModal, setVisibilityModal] = React.useState<{
    post: BlogPost;
    nextStatus: "published" | "unpublished";
  } | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Queries
  const {
    data: statsData,
    isLoading,
    error: fetchError,
    refetch,
  } = useQuery({
    queryKey: ["content", "blog", "stats"],
    queryFn: async () => {
      const res = await getBlogStats({ limit: 100 });
      return res.data || [];
    },
    enabled: isAuthenticated,
  });

  const postStats = statsData || [];

  // Mutations
  const createMutation = useMutation({
    mutationFn: async (payload: { title: string; slug: string }) => {
      return await createAdminBlogPost(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["content", "blog"] });
      setEditorOpen(false);
      showToast("Draft article manifest registered.");
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        setEditorError(err.message || "Failed to register article.");
      } else {
        setEditorError("An unexpected error occurred.");
      }
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({
      postId,
      expectedVersion,
      payload,
    }: {
      postId: string;
      expectedVersion: number;
      payload: { title: string; slug: string };
    }) => {
      return await updateAdminBlogPost(postId, {
        expectedVersion,
        post: payload,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["content", "blog"] });
      setEditorOpen(false);
      showToast("Article manifest updated.");
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        setEditorError(err.message || "Failed to update article.");
      } else {
        setEditorError("An unexpected error occurred.");
      }
    },
  });

  const publishMutation = useMutation({
    mutationFn: async ({
      postId,
      expectedVersion,
    }: {
      postId: string;
      expectedVersion: number;
    }) => {
      return await publishAdminBlogPost(postId, { expectedVersion });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["content", "blog"] });
      setVisibilityModal(null);
      showToast("Article published to public blog.");
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        showToast(err.message || "Failed to publish article.");
      } else {
        showToast("An unexpected error occurred.");
      }
    },
  });

  const unpublishMutation = useMutation({
    mutationFn: async ({
      postId,
      expectedVersion,
    }: {
      postId: string;
      expectedVersion: number;
    }) => {
      return await unpublishAdminBlogPost(postId, { expectedVersion });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["content", "blog"] });
      setVisibilityModal(null);
      showToast("Article unpublished from public blog.");
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        showToast(err.message || "Failed to unpublish article.");
      } else {
        showToast("An unexpected error occurred.");
      }
    },
  });

  const openEditor = (post?: BlogPost) => {
    setEditorError(null);
    if (post) {
      setEditingPost(post);
      setTitle(post.title);
      setSlug(post.slug);
    } else {
      setEditingPost(null);
      setTitle("");
      setSlug("");
    }
    setEditorOpen(true);
  };

  const handleSavePost = (e: React.FormEvent) => {
    e.preventDefault();
    setEditorError(null);

    const cleanTitle = title.trim();
    const cleanSlug = slug.trim().toLowerCase();

    if (!cleanTitle) {
      setEditorError("Title is required.");
      return;
    }
    if (!cleanSlug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug)) {
      setEditorError(
        "Slug must contain lowercase alphanumeric characters and hyphens.",
      );
      return;
    }

    if (editingPost) {
      updateMutation.mutate({
        postId: editingPost.id,
        expectedVersion: editingPost.version,
        payload: { title: cleanTitle, slug: cleanSlug },
      });
    } else {
      createMutation.mutate({ title: cleanTitle, slug: cleanSlug });
    }
  };

  const handleConfirmVisibility = () => {
    if (!visibilityModal) return;
    const { post, nextStatus } = visibilityModal;

    if (nextStatus === "published") {
      publishMutation.mutate({
        postId: post.id,
        expectedVersion: post.version,
      });
    } else {
      unpublishMutation.mutate({
        postId: post.id,
        expectedVersion: post.version,
      });
    }
  };

  const totalViews = postStats.reduce((sum, s) => sum + (s.views || 0), 0);
  const totalLikes = postStats.reduce((sum, s) => sum + (s.likes || 0), 0);
  const totalPendingComments = postStats.reduce(
    (sum, s) => sum + (s.pendingComments || 0),
    0,
  );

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
          <span className="eyebrow">CONTENT MANAGEMENT &middot; EDITORIAL</span>
          <h1>Manage public articles and readership.</h1>
          <p>
            Register MDX article manifests, track verified reader reactions, and
            oversee discussions.
          </p>
        </div>
        <div className="row wrap">
          <Link href="/content/moderation" className="btn">
            <Shield className="w-3.5 h-3.5" />
            <span>Comment moderation</span>
            {totalPendingComments > 0 && (
              <span className="pill gold small ml-1">
                {totalPendingComments}
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => openEditor()}
            className="btn primary"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Register article</span>
          </button>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="stats">
        <div className="card stat">
          <div className="between">
            <span className="eyebrow">REGISTERED ARTICLES</span>
            <BookOpen className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{postStats.length}</div>
          <div className="description">Drafts and published manifests</div>
        </div>

        <div className="card stat">
          <div className="between">
            <span className="eyebrow">VERIFIED VIEWS</span>
            <BarChart2 className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{totalViews.toLocaleString()}</div>
          <div className="description">Unique daily reader sessions</div>
        </div>

        <div className="card stat">
          <div className="between">
            <span className="eyebrow">READER LIKES</span>
            <Heart className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{totalLikes.toLocaleString()}</div>
          <div className="description">Visitor appreciation signals</div>
        </div>
      </div>

      {/* Articles Table */}
      <div className="card">
        <div className="cardhead between">
          <div>
            <h2>Editorial articles</h2>
            <p className="muted small mt-1">
              Articles registered in the platform outbox system.
            </p>
          </div>
        </div>

        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Article</th>
                <th>Status</th>
                <th>Views</th>
                <th>Likes</th>
                <th>Discussions</th>
                <th>Version</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted">
                    <div className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading blog articles...</span>
                    </div>
                  </td>
                </tr>
              ) : postStats.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted">
                    No articles registered yet. Click &ldquo;Register
                    article&rdquo; to register your first MDX manifest.
                  </td>
                </tr>
              ) : (
                postStats.map((stat) => {
                  const p = stat.post;
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-surface-subtle/50 transition-colors"
                    >
                      <td>
                        <strong>{p.title}</strong>
                        <small className="mono block text-muted">
                          /{p.slug}
                        </small>
                      </td>
                      <td>
                        <span
                          className={`pill ${
                            p.status === "published"
                              ? "green"
                              : p.status === "draft"
                                ? "gold"
                                : "blue"
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td>{stat.views.toLocaleString()}</td>
                      <td>{stat.likes.toLocaleString()}</td>
                      <td>
                        <div className="flex items-center gap-2 text-xs">
                          <span>{stat.publicComments} public</span>
                          {stat.pendingComments > 0 && (
                            <span className="pill gold small text-[10px]">
                              {stat.pendingComments} pending
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="mono text-xs text-muted">v{p.version}</td>
                      <td>
                        <div className="row justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditor(p)}
                            className="btn quiet small"
                          >
                            Edit
                          </button>
                          {p.status === "published" ? (
                            <button
                              type="button"
                              onClick={() =>
                                setVisibilityModal({
                                  post: p,
                                  nextStatus: "unpublished",
                                })
                              }
                              className="btn quiet small text-red"
                            >
                              Unpublish
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setVisibilityModal({
                                  post: p,
                                  nextStatus: "published",
                                })
                              }
                              className="btn quiet small text-green"
                            >
                              Publish
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Editor Modal */}
      {editorOpen && (
        <div className="modal-backdrop">
          <div className="card modal-card p-6 max-w-lg w-full space-y-4">
            <div className="between">
              <h2>
                {editingPost ? "Edit article manifest" : "Register new article"}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="iconbtn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editorError && (
              <div className="banner error text-xs flex items-center gap-2">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{editorError}</span>
              </div>
            )}

            <form onSubmit={handleSavePost} className="space-y-4 text-sm">
              <div>
                <label className="small muted block mb-1">
                  Article title <span className="text-red">*</span>
                </label>
                <input
                  type="text"
                  className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                  placeholder="e.g. Building a platform engineers want to use"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="small muted block mb-1">
                  URL slug <span className="text-red">*</span>
                </label>
                <input
                  type="text"
                  className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm mono"
                  placeholder="e.g. building-a-developer-platform"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  required
                />
                <span className="small muted text-[11px] mt-1 block">
                  Must match the filename under content/blog/ on disk.
                </span>
              </div>

              <div className="between pt-4 border-t border-border-default">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setEditorOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    createMutation.isPending || updateMutation.isPending
                  }
                  className="btn primary"
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? "Saving..."
                    : editingPost
                      ? "Save changes"
                      : "Register draft manifest"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Visibility Modal */}
      {visibilityModal && (
        <div className="modal-backdrop">
          <div className="card modal-card p-6 max-w-md w-full space-y-4">
            <div className="between">
              <h2>
                {visibilityModal.nextStatus === "published"
                  ? "Publish article"
                  : "Unpublish article"}
              </h2>
              <button
                type="button"
                onClick={() => setVisibilityModal(null)}
                className="iconbtn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-muted">
              {visibilityModal.nextStatus === "published"
                ? `Publish "${visibilityModal.post.title}" to public readers? The publication event will be committed atomically.`
                : `Withdraw "${visibilityModal.post.title}" from public reads? Historical stats and comments will be preserved.`}
            </p>

            <div className="between pt-2">
              <button
                type="button"
                className="btn"
                onClick={() => setVisibilityModal(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  publishMutation.isPending || unpublishMutation.isPending
                }
                className={`btn ${
                  visibilityModal.nextStatus === "published"
                    ? "primary"
                    : "destructive"
                }`}
                onClick={handleConfirmVisibility}
              >
                {publishMutation.isPending || unpublishMutation.isPending
                  ? "Updating..."
                  : visibilityModal.nextStatus === "published"
                    ? "Confirm publish"
                    : "Confirm unpublish"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
