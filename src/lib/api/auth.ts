import { isAuthError } from "@/lib/errors";
import { apiClient, recoverBrowserCSRF } from "@/lib/api/client";
import { setCsrfToken, clearCsrfToken } from "@/lib/auth/csrf";
import type { components } from "@/lib/api/schema";

export type User = components["schemas"]["User"];
export type LoginData = components["schemas"]["LoginData"];
export type LoginSuccess = components["schemas"]["LoginSuccess"];
export type CurrentUserData = components["schemas"]["CurrentUserData"];
export type CurrentUserSuccess = components["schemas"]["CurrentUserSuccess"];
export type SessionRefreshData = components["schemas"]["SessionRefreshData"];
export type SessionRefreshSuccess =
  components["schemas"]["SessionRefreshSuccess"];
export type LoginRequest = components["schemas"]["LoginRequest"];
export type FirstLoginPasswordRequest =
  components["schemas"]["FirstLoginPasswordRequest"];
export type IssueInvitationRequest =
  components["schemas"]["IssueInvitationRequest"];
export type AcceptInvitationRequest =
  components["schemas"]["AcceptInvitationRequest"];
export type RevokeInvitationRequest =
  components["schemas"]["RevokeInvitationRequest"];
export type Invitation = components["schemas"]["Invitation"];
export type InvitationSuccess = components["schemas"]["InvitationSuccess"];
export type AcceptedInvitationSuccess =
  components["schemas"]["AcceptedInvitationSuccess"];
export type AcceptedInvitationData =
  components["schemas"]["AcceptedInvitationData"];

/**
 * Authenticate with email and password.
 * On success, stores the CSRF token in memory and returns user session details.
 * The session identifier cookie is written as HttpOnly by the API Gateway.
 * POST /v1/auth/login
 */
export async function login(credentials: LoginRequest): Promise<LoginData> {
  const result = await apiClient<LoginSuccess>("/v1/auth/login", {
    method: "POST",
    body: credentials,
  });

  if (result.data.csrfToken) {
    setCsrfToken(result.data.csrfToken);
  }

  return result.data;
}

/**
 * Read the current authenticated user and session ID.
 * GET /v1/auth/me
 */
export async function getCurrentUser(): Promise<CurrentUserData> {
  const result = await apiClient<CurrentUserSuccess>("/v1/auth/me", {
    method: "GET",
  });
  await recoverBrowserCSRF();
  return result.data;
}

/**
 * Revoke the current active session and clear CSRF token.
 * POST /v1/auth/logout
 */
export async function logout(): Promise<void> {
  try {
    await apiClient<void>("/v1/auth/logout", {
      method: "POST",
    });
  } catch (error) {
    if (isAuthError(error)) clearCsrfToken();
    throw error;
  }
  clearCsrfToken();
}

/**
 * Rotate the current session cookie and obtain a fresh CSRF token.
 * POST /v1/auth/refresh
 */
export async function refreshSession(): Promise<SessionRefreshData> {
  const result = await apiClient<SessionRefreshSuccess>("/v1/auth/refresh", {
    method: "POST",
  });

  if (result.data.csrfToken) {
    setCsrfToken(result.data.csrfToken);
  }

  return result.data;
}

/**
 * Replace temporary invitation password at first login.
 * Revokes all sessions, including the current browser session.
 * POST /v1/auth/password/first-login
 */
export async function changeFirstLoginPassword(
  request: FirstLoginPasswordRequest,
): Promise<void> {
  await apiClient<void>("/v1/auth/password/first-login", {
    method: "POST",
    body: request,
  });
  clearCsrfToken();
}

/**
 * Accept a privileged administrator or instructor invitation.
 * POST /v1/identity/invitations/accept
 */
export async function acceptInvitation(
  request: AcceptInvitationRequest,
): Promise<AcceptedInvitationData> {
  const result = await apiClient<AcceptedInvitationSuccess>(
    "/v1/identity/invitations/accept",
    {
      method: "POST",
      body: request,
    },
  );
  return result.data;
}

/**
 * Issue an invitation for an administrator or instructor.
 * Requires identity.admin.invite or academy.instructor.invite permission.
 * POST /v1/identity/invitations
 */
export async function issueInvitation(
  request: IssueInvitationRequest,
): Promise<Invitation> {
  const result = await apiClient<InvitationSuccess>(
    "/v1/identity/invitations",
    {
      method: "POST",
      body: request,
    },
  );
  return result.data.invitation;
}

/**
 * Revoke a pending privileged invitation.
 * POST /v1/identity/invitations/{invitationID}/revoke
 */
export async function revokeInvitation(
  invitationId: string,
  request: RevokeInvitationRequest,
): Promise<void> {
  await apiClient<void>(`/v1/identity/invitations/${invitationId}/revoke`, {
    method: "POST",
    body: request,
  });
}

/** Eligibility is deliberately not disclosed by the accepted response. */
export async function requestPasswordReset(
  request: components["schemas"]["EmailRequest"],
): Promise<void> {
  await apiClient<components["schemas"]["AcceptedSuccess"]>(
    "/v1/auth/password-reset/request",
    {
      method: "POST",
      body: request,
    },
  );
}

export type RecoveryKind = "reset" | "setup" | "verification";
const recoveryPaths: Record<RecoveryKind, string> = {
  reset: "/v1/auth/password-reset",
  setup: "/v1/auth/password-setup",
  verification: "/v1/auth/email-verification",
};
export async function requestRecovery(
  kind: RecoveryKind,
  email: string,
): Promise<void> {
  await apiClient<components["schemas"]["AcceptedSuccess"]>(
    `${recoveryPaths[kind]}/request`,
    { method: "POST", body: { email } },
  );
}
export async function confirmRecovery(
  kind: RecoveryKind,
  token: string,
  newPassword?: string,
): Promise<void> {
  await apiClient(`${recoveryPaths[kind]}/confirm`, {
    method: "POST",
    body: kind === "verification" ? { token } : { token, newPassword },
  });
  if (kind === "reset") clearCsrfToken();
}

/** Staff acceptance activates the Workforce relationship; it grants no app access. */
export async function acceptStaffInvitation(
  body: components["schemas"]["WorkforceAcceptInvitationRequest"],
) {
  const result = await apiClient<
    components["schemas"]["WorkforceAcceptedInvitationSuccess"]
  >("/v1/workforce/invitations/accept", { method: "POST", body });
  return result.data;
}

export type WorkspaceAccess = components["schemas"]["WorkspaceAccess"];
export async function getWorkspaceAccess(): Promise<WorkspaceAccess> {
  const result = await apiClient<
    components["schemas"]["WorkspaceAccessSuccess"]
  >("/v1/auth/workspaces");
  return result.data;
}
