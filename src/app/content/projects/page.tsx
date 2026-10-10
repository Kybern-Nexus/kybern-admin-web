"use client";
import { QueryState } from "@/components/ui/query-state";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  listAdminProjects,
  createAdminProject,
  updateAdminProject,
  publishAdminProject,
  unpublishAdminProject,
  type AdminContentProject,
  type ContentProjectStatus,
} from "@/lib/api/content";
import { isKybernApiError } from "@/lib/errors";
import {
  Layers,
  Plus,
  ArrowRight,
  Check,
  AlertCircle,
  X,
  FileText,
  ExternalLink,
  Search,
  Loader2,
} from "lucide-react";

export default function ProjectPortfolioPage() {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const [filter, setFilter] = React.useState<"all" | ContentProjectStatus>(
    "all",
  );
  const [searchQuery, setSearchQuery] = React.useState("");
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  // Editor Modal
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editingProject, setEditingProject] =
    React.useState<AdminContentProject | null>(null);

  // Form State
  const [title, setTitle] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [summary, setSummary] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [tagsInput, setTagsInput] = React.useState("");
  const [repositoryUrl, setRepositoryUrl] = React.useState("");
  const [caseStudyUrl, setCaseStudyUrl] = React.useState("");
  const [liveUrl, setLiveUrl] = React.useState("");
  const [coverImageUrl, setCoverImageUrl] = React.useState("");
  const [displayOrder, setDisplayOrder] = React.useState(1);
  const [featured, setFeatured] = React.useState(false);
  const [editorError, setEditorError] = React.useState<string | null>(null);

  // Visibility Modal
  const [visibilityModal, setVisibilityModal] = React.useState<{
    project: AdminContentProject;
    nextStatus: "published" | "unpublished";
  } | null>(null);

  // Preview Modal
  const [previewProject, setPreviewProject] =
    React.useState<AdminContentProject | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Queries
  const {
    data: projectsData,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["content", "projects", filter],
    queryFn: async () => {
      const res = await listAdminProjects({
        status: filter === "all" ? undefined : filter,
        limit: 100,
      });
      return res.data || [];
    },
    enabled: isAuthenticated,
  });

  const projects = projectsData || [];

  // Mutations
  const createMutation = useMutation({
    mutationFn: async (payload: {
      title: string;
      slug: string;
      summary: string;
      description: string;
      tags: string[];
      repositoryUrl: string;
      caseStudyUrl: string;
      liveUrl: string;
      coverImageUrl: string;
      displayOrder: number;
      featured: boolean;
    }) => {
      return await createAdminProject(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["content", "projects"] });
      setEditorOpen(false);
      showToast("Draft project created successfully.");
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        setEditorError(err.message || "Failed to create project.");
      } else {
        setEditorError("An unexpected error occurred.");
      }
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({
      projectId,
      expectedVersion,
      payload,
    }: {
      projectId: string;
      expectedVersion: number;
      payload: {
        title: string;
        slug: string;
        summary: string;
        description: string;
        tags: string[];
        repositoryUrl: string;
        caseStudyUrl: string;
        liveUrl: string;
        coverImageUrl: string;
        displayOrder: number;
        featured: boolean;
      };
    }) => {
      return await updateAdminProject(projectId, {
        expectedVersion,
        project: payload,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["content", "projects"] });
      setEditorOpen(false);
      showToast("Project updated successfully.");
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        setEditorError(err.message || "Failed to update project.");
      } else {
        setEditorError("An unexpected error occurred.");
      }
    },
  });

  const publishMutation = useMutation({
    mutationFn: async ({
      projectId,
      expectedVersion,
    }: {
      projectId: string;
      expectedVersion: number;
    }) => {
      return await publishAdminProject(projectId, { expectedVersion });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["content", "projects"] });
      setVisibilityModal(null);
      showToast("Project published to public portfolio.");
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        showToast(err.message || "Failed to publish project.");
      } else {
        showToast("An unexpected error occurred.");
      }
    },
  });

  const unpublishMutation = useMutation({
    mutationFn: async ({
      projectId,
      expectedVersion,
    }: {
      projectId: string;
      expectedVersion: number;
    }) => {
      return await unpublishAdminProject(projectId, { expectedVersion });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["content", "projects"] });
      setVisibilityModal(null);
      showToast("Project unpublished from public portfolio.");
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        showToast(err.message || "Failed to unpublish project.");
      } else {
        showToast("An unexpected error occurred.");
      }
    },
  });

  const openCreateModal = () => {
    setEditingProject(null);
    setTitle("");
    setSlug("");
    setSummary("");
    setDescription("");
    setTagsInput("");
    setRepositoryUrl("");
    setCaseStudyUrl("");
    setLiveUrl("");
    setCoverImageUrl("");
    setDisplayOrder(projects.length + 1);
    setFeatured(false);
    setEditorError(null);
    setEditorOpen(true);
  };

  const openEditModal = (proj: AdminContentProject) => {
    setEditingProject(proj);
    setTitle(proj.title);
    setSlug(proj.slug);
    setSummary(proj.summary);
    setDescription(proj.description);
    setTagsInput(proj.tags.join(", "));
    setRepositoryUrl(proj.repositoryUrl);
    setCaseStudyUrl(proj.caseStudyUrl);
    setLiveUrl(proj.liveUrl);
    setCoverImageUrl(proj.coverImageUrl);
    setDisplayOrder(proj.displayOrder);
    setFeatured(proj.featured);
    setEditorError(null);
    setEditorOpen(true);
  };

  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();
    setEditorError(null);

    if (!title.trim() || !slug.trim()) {
      setEditorError("Title and slug are required.");
      return;
    }

    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const payload = {
      title: title.trim(),
      slug: slug.trim(),
      summary: summary.trim(),
      description: description.trim(),
      tags,
      repositoryUrl: repositoryUrl.trim(),
      caseStudyUrl: caseStudyUrl.trim(),
      liveUrl: liveUrl.trim(),
      coverImageUrl: coverImageUrl.trim(),
      displayOrder: Number(displayOrder) || 1,
      featured,
    };

    if (editingProject) {
      updateMutation.mutate({
        projectId: editingProject.id,
        expectedVersion: editingProject.version,
        payload,
      });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleConfirmVisibility = () => {
    if (!visibilityModal) return;
    const { project, nextStatus } = visibilityModal;

    if (nextStatus === "published") {
      publishMutation.mutate({
        projectId: project.id,
        expectedVersion: project.version,
      });
    } else {
      unpublishMutation.mutate({
        projectId: project.id,
        expectedVersion: project.version,
      });
    }
  };

  const filteredProjects = projects.filter((p) => {
    const query = searchQuery.toLowerCase();
    return (
      p.title.toLowerCase().includes(query) ||
      p.summary.toLowerCase().includes(query) ||
      p.tags.some((t) => t.toLowerCase().includes(query))
    );
  });

  const publishedCount = projects.filter(
    (p) => p.status === "published",
  ).length;
  const draftCount = projects.filter((p) => p.status === "draft").length;
  const unpublishedCount = projects.filter(
    (p) => p.status === "unpublished",
  ).length;

  if (error)
    return (
      <QueryState loading={false} error={error} retry={() => void refetch()} />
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
          <span className="eyebrow">CONTENT MANAGEMENT &middot; PORTFOLIO</span>
          <h1>Showcase work that proves the platform approach.</h1>
          <p>
            Curate client case studies, engineering writeups, and open-source
            infrastructure tools.
          </p>
        </div>
        <div className="row wrap">
          <button
            type="button"
            onClick={openCreateModal}
            className="btn primary"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add project</span>
          </button>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="stats">
        <div className="card stat">
          <div className="between">
            <span className="eyebrow">PUBLISHED PROJECTS</span>
            <Layers className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{publishedCount}</div>
          <div className="description">Live on the public website</div>
        </div>

        <div className="card stat">
          <div className="between">
            <span className="eyebrow">DRAFT PROJECTS</span>
            <FileText className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{draftCount}</div>
          <div className="description">Under internal drafting</div>
        </div>

        <div className="card stat">
          <div className="between">
            <span className="eyebrow">UNPUBLISHED</span>
            <AlertCircle className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{unpublishedCount}</div>
          <div className="description">Withdrawn from public display</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="card pad">
        <div className="between wrap gap-4">
          <div className="row wrap gap-2">
            {[
              { id: "all", label: "All projects" },
              { id: "published", label: "Published" },
              { id: "draft", label: "Drafts" },
              { id: "unpublished", label: "Unpublished" },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                className={`btn quiet small ${filter === st.id ? "active font-bold" : ""}`}
                onClick={() => setFilter(st.id as typeof filter)}
              >
                {st.label}
              </button>
            ))}
          </div>

          <div className="relative min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              className="w-full pl-8 pr-3 py-1.5 rounded-control border border-border-default bg-surface-field text-sm"
              placeholder="Search projects..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Projects Table */}
      <div className="card">
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Project</th>
                <th>Status</th>
                <th>Tags</th>
                <th>Version</th>
                <th>Featured</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted">
                    <div className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading portfolio projects...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredProjects.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted">
                    No portfolio projects found. Click &ldquo;Add project&rdquo;
                    to register your first engineering case study.
                  </td>
                </tr>
              ) : (
                filteredProjects.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-surface-subtle/50 transition-colors"
                  >
                    <td>
                      <strong>{p.title}</strong>
                      <small className="mono block text-muted">/{p.slug}</small>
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
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {p.tags.slice(0, 3).map((tag, idx) => (
                          <span key={idx} className="small muted">
                            {tag}
                            {idx < Math.min(p.tags.length - 1, 2) ? ", " : ""}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="mono text-xs text-muted">v{p.version}</td>
                    <td>
                      {p.featured ? (
                        <span className="pill gold text-[10px]">Featured</span>
                      ) : (
                        <span className="small muted">—</span>
                      )}
                    </td>
                    <td>
                      <div className="row justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewProject(p)}
                          className="btn quiet small"
                          title="Preview public presentation"
                        >
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          className="btn quiet small"
                          title="Edit project details"
                        >
                          Edit
                        </button>
                        {p.status === "published" ? (
                          <button
                            type="button"
                            onClick={() =>
                              setVisibilityModal({
                                project: p,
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
                                project: p,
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Editor Modal */}
      {editorOpen && (
        <div className="modal-backdrop">
          <div className="card modal-card p-6 max-w-xl w-full max-h-[90vh] overflow-y-auto space-y-4">
            <div className="between">
              <h2>
                {editingProject ? "Edit project" : "New portfolio project"}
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

            <form onSubmit={handleSaveProject} className="space-y-4 text-sm">
              <div>
                <label className="small muted block mb-1">
                  Title <span className="text-red">*</span>
                </label>
                <input
                  type="text"
                  className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                  placeholder="e.g. A reliable path to production"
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
                  placeholder="e.g. reliable-delivery-platform"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="small muted block mb-1">
                  Summary (1-2 sentences)
                </label>
                <textarea
                  className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                  rows={2}
                  placeholder="Brief narrative shown in portfolio cards..."
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                />
              </div>

              <div>
                <label className="small muted block mb-1">
                  Full description / context
                </label>
                <textarea
                  className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                  rows={4}
                  placeholder="Detailed architectural context and outcomes..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div>
                <label className="small muted block mb-1">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                  placeholder="Platform engineering, Terraform, Kubernetes"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="small muted block mb-1">
                    Repository URL
                  </label>
                  <input
                    type="url"
                    className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                    placeholder="https://github.com/..."
                    value={repositoryUrl}
                    onChange={(e) => setRepositoryUrl(e.target.value)}
                  />
                </div>
                <div>
                  <label className="small muted block mb-1">
                    Case study URL
                  </label>
                  <input
                    type="url"
                    className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                    placeholder="https://..."
                    value={caseStudyUrl}
                    onChange={(e) => setCaseStudyUrl(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="small muted block mb-1">
                    Display order
                  </label>
                  <input
                    type="number"
                    className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(Number(e.target.value))}
                  />
                </div>
                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="featured-checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    className="rounded border-border-default"
                  />
                  <label htmlFor="featured-checkbox" className="small">
                    Highlight as featured project
                  </label>
                </div>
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
                    : editingProject
                      ? "Save changes"
                      : "Create draft project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Visibility Confirmation Modal */}
      {visibilityModal && (
        <div className="modal-backdrop">
          <div className="card modal-card p-6 max-w-md w-full space-y-4">
            <div className="between">
              <h2>
                {visibilityModal.nextStatus === "published"
                  ? "Publish project"
                  : "Unpublish project"}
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
                ? `Are you sure you want to publish "${visibilityModal.project.title}"? It will become visible on the public Kybern website immediately.`
                : `Are you sure you want to unpublish "${visibilityModal.project.title}"? It will be removed from the public website but retained in admin records.`}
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

      {/* Preview Modal */}
      {previewProject && (
        <div className="modal-backdrop">
          <div className="card modal-card p-6 max-w-2xl w-full space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="between">
              <div>
                <span className="eyebrow">PORTFOLIO PREVIEW</span>
                <h2>{previewProject.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewProject(null)}
                className="iconbtn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-base text-muted italic">
              &ldquo;{previewProject.summary}&rdquo;
            </p>

            <div className="flex flex-wrap gap-1.5 py-2">
              {previewProject.tags.map((t, idx) => (
                <span key={idx} className="pill blue text-xs">
                  {t}
                </span>
              ))}
            </div>

            <div className="p-4 rounded-card bg-surface-subtle border border-border-default text-sm whitespace-pre-line leading-relaxed">
              {previewProject.description || "No full description provided."}
            </div>

            <div className="row wrap gap-3 pt-2">
              {previewProject.repositoryUrl && (
                <a
                  href={previewProject.repositoryUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn quiet small"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Repository</span>
                </a>
              )}
              {previewProject.caseStudyUrl && (
                <a
                  href={previewProject.caseStudyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn quiet small"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Case study</span>
                </a>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                className="btn primary"
                onClick={() => setPreviewProject(null)}
              >
                Close preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
