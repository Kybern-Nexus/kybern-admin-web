import { apiClient } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

export type AdminContentProfile = components["schemas"]["AdminContentProfile"];
export type AdminContentProject = components["schemas"]["AdminContentProject"];
export type BlogPost = components["schemas"]["BlogPost"];
export type BlogPostStat = components["schemas"]["BlogPostStat"];
export type BlogMetrics = components["schemas"]["BlogMetrics"];
export type BlogPostStatus = components["schemas"]["BlogPostStatus"];
export type BlogCommentStatus = components["schemas"]["BlogCommentStatus"];
export type AdminBlogComment = components["schemas"]["AdminBlogComment"];
export type ContentProjectStatus = components["schemas"]["ContentProjectStatus"];

/**
 * GET /v1/admin/content/profile
 * Retrieve administrator view of public profile.
 */
export async function getAdminProfile(): Promise<components["schemas"]["AdminContentProfileSuccess"]> {
  return await apiClient<components["schemas"]["AdminContentProfileSuccess"]>(
    "/v1/admin/content/profile",
    { method: "GET" }
  );
}

/**
 * PUT /v1/admin/content/profile
 * Update profile details with optimistic concurrency.
 */
export async function updateAdminProfile(
  data: components["schemas"]["ReplaceContentProfileRequest"]
): Promise<components["schemas"]["AdminContentProfileSuccess"]> {
  return await apiClient<components["schemas"]["AdminContentProfileSuccess"]>(
    "/v1/admin/content/profile",
    {
      method: "PUT",
      body: data,
    }
  );
}

/**
 * GET /v1/admin/content/projects
 * List portfolio projects including drafts and unpublished items.
 */
export async function listAdminProjects(params?: {
  status?: ContentProjectStatus;
  limit?: number;
  offset?: number;
}): Promise<components["schemas"]["AdminContentProjectListSuccess"]> {
  const query = new URLSearchParams();
  if (params?.status) query.set("status", params.status);
  if (params?.limit) query.set("limit", String(params.limit));
  if (params?.offset) query.set("offset", String(params.offset));

  const qs = query.toString();
  return await apiClient<components["schemas"]["AdminContentProjectListSuccess"]>(
    `/v1/admin/content/projects${qs ? `?${qs}` : ""}`,
    { method: "GET" }
  );
}

/**
 * POST /v1/admin/content/projects
 * Create a new draft portfolio project.
 */
export async function createAdminProject(
  data: components["schemas"]["ContentProjectRequest"]
): Promise<components["schemas"]["AdminContentProjectSuccess"]> {
  return await apiClient<components["schemas"]["AdminContentProjectSuccess"]>(
    "/v1/admin/content/projects",
    {
      method: "POST",
      body: data,
    }
  );
}

/**
 * PUT /v1/admin/content/projects/{projectID}
 * Update project details.
 */
export async function updateAdminProject(
  projectId: string,
  data: components["schemas"]["UpdateContentProjectRequest"]
): Promise<components["schemas"]["AdminContentProjectSuccess"]> {
  return await apiClient<components["schemas"]["AdminContentProjectSuccess"]>(
    `/v1/admin/content/projects/${encodeURIComponent(projectId)}`,
    {
      method: "PUT",
      body: data,
    }
  );
}

/**
 * POST /v1/admin/content/projects/{projectID}/publish
 * Publish a portfolio project.
 */
export async function publishAdminProject(
  projectId: string,
  data: components["schemas"]["ContentProjectLifecycleRequest"]
): Promise<components["schemas"]["AdminContentProjectSuccess"]> {
  return await apiClient<components["schemas"]["AdminContentProjectSuccess"]>(
    `/v1/admin/content/projects/${encodeURIComponent(projectId)}/publish`,
    {
      method: "POST",
      body: data,
    }
  );
}

/**
 * POST /v1/admin/content/projects/{projectID}/unpublish
 * Unpublish a portfolio project.
 */
export async function unpublishAdminProject(
  projectId: string,
  data: components["schemas"]["ContentProjectLifecycleRequest"]
): Promise<components["schemas"]["AdminContentProjectSuccess"]> {
  return await apiClient<components["schemas"]["AdminContentProjectSuccess"]>(
    `/v1/admin/content/projects/${encodeURIComponent(projectId)}/unpublish`,
    {
      method: "POST",
      body: data,
    }
  );
}

/**
 * POST /v1/admin/content/blog/posts
 * Register a draft blog post slug and title.
 */
export async function createAdminBlogPost(
  data: components["schemas"]["BlogPostRequest"]
): Promise<components["schemas"]["BlogPostSuccess"]> {
  return await apiClient<components["schemas"]["BlogPostSuccess"]>(
    "/v1/admin/content/blog/posts",
    {
      method: "POST",
      body: data,
    }
  );
}

/**
 * PUT /v1/admin/content/blog/posts/{postID}
 * Update registered article title or slug.
 */
export async function updateAdminBlogPost(
  postId: string,
  data: components["schemas"]["UpdateBlogPostRequest"]
): Promise<components["schemas"]["BlogPostSuccess"]> {
  return await apiClient<components["schemas"]["BlogPostSuccess"]>(
    `/v1/admin/content/blog/posts/${encodeURIComponent(postId)}`,
    {
      method: "PUT",
      body: data,
    }
  );
}

/**
 * POST /v1/admin/content/blog/posts/{postID}/publish
 * Publish a registered article.
 */
export async function publishAdminBlogPost(
  postId: string,
  data: components["schemas"]["BlogLifecycleRequest"]
): Promise<components["schemas"]["BlogPostSuccess"]> {
  return await apiClient<components["schemas"]["BlogPostSuccess"]>(
    `/v1/admin/content/blog/posts/${encodeURIComponent(postId)}/publish`,
    {
      method: "POST",
      body: data,
    }
  );
}

/**
 * POST /v1/admin/content/blog/posts/{postID}/unpublish
 * Unpublish an article.
 */
export async function unpublishAdminBlogPost(
  postId: string,
  data: components["schemas"]["BlogLifecycleRequest"]
): Promise<components["schemas"]["BlogPostSuccess"]> {
  return await apiClient<components["schemas"]["BlogPostSuccess"]>(
    `/v1/admin/content/blog/posts/${encodeURIComponent(postId)}/unpublish`,
    {
      method: "POST",
      body: data,
    }
  );
}

/**
 * GET /v1/admin/content/blog/comments
 * List reader comments across articles.
 */
export async function listAdminBlogComments(params?: {
  status?: BlogCommentStatus;
  includeHidden?: boolean;
  limit?: number;
  offset?: number;
}): Promise<components["schemas"]["AdminBlogCommentListSuccess"]> {
  const query = new URLSearchParams();
  if (params?.status) query.set("status", params.status);
  if (params?.includeHidden) query.set("includeHidden", "true");
  if (params?.limit) query.set("limit", String(params.limit));
  if (params?.offset) query.set("offset", String(params.offset));

  const qs = query.toString();
  return await apiClient<components["schemas"]["AdminBlogCommentListSuccess"]>(
    `/v1/admin/content/blog/comments${qs ? `?${qs}` : ""}`,
    { method: "GET" }
  );
}

/**
 * POST /v1/admin/content/blog/comments/{commentID}/moderation
 * Record an administrator moderation decision (approve, reject, hide, restore).
 */
export async function moderateBlogComment(
  commentId: string,
  data: components["schemas"]["ModerateBlogCommentRequest"]
): Promise<components["schemas"]["AdminBlogCommentSuccess"]> {
  return await apiClient<components["schemas"]["AdminBlogCommentSuccess"]>(
    `/v1/admin/content/blog/comments/${encodeURIComponent(commentId)}/moderation`,
    {
      method: "POST",
      body: data,
    }
  );
}

/**
 * GET /v1/admin/content/blog/stats
 * Read aggregated blog engagement metrics and posts list.
 */
export async function getBlogStats(params?: {
  limit?: number;
  offset?: number;
}): Promise<components["schemas"]["BlogStatsListSuccess"]> {
  const query = new URLSearchParams();
  if (params?.limit) query.set("limit", String(params.limit));
  if (params?.offset) query.set("offset", String(params.offset));

  const qs = query.toString();
  return await apiClient<components["schemas"]["BlogStatsListSuccess"]>(
    `/v1/admin/content/blog/stats${qs ? `?${qs}` : ""}`,
    { method: "GET" }
  );
}
