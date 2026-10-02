import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  login,
  getCurrentUser,
  logout,
  refreshSession,
  acceptInvitation,
  changeFirstLoginPassword,
  issueInvitation,
  revokeInvitation,
} from "./auth";
import { getCsrfToken, clearCsrfToken } from "@/lib/auth/csrf";

describe("Admin Auth API Client Functions", () => {
  beforeEach(() => {
    clearCsrfToken();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    clearCsrfToken();
  });

  it("login sends credentials, stores CSRF token, and returns LoginData", async () => {
    const mockResponse = {
      data: {
        user: {
          id: "36000000-0000-4000-8000-000000000006",
          email: "admin@kybern.test",
          status: "active",
          createdAt: "2026-10-01T12:00:00Z",
          updatedAt: "2026-10-01T12:00:00Z",
        },
        csrfToken: "csrf_token_admin_test",
        sessionExpiresAt: "2026-10-02T12:00:00Z",
        mustChangePassword: false,
      },
    };

    global.fetch = vi.fn().mockImplementation(async (url, init) => {
      expect(url).toContain("/v1/auth/login");
      expect(init.method).toBe("POST");
      expect(JSON.parse(init.body)).toEqual({
        email: "admin@kybern.test",
        password: "AdminPassword123!",
      });
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify(mockResponse),
        json: async () => mockResponse,
      };
    });

    const res = await login({
      email: "admin@kybern.test",
      password: "AdminPassword123!",
    });

    expect(res).toEqual(mockResponse.data);
    expect(getCsrfToken()).toBe("csrf_token_admin_test");
  });

  it("acceptInvitation calls POST /v1/identity/invitations/accept", async () => {
    const mockResponse = {
      data: {
        user: {
          id: "u123",
          email: "newadmin@kybern.test",
          status: "active",
          createdAt: "2026-10-01T12:00:00Z",
          updatedAt: "2026-10-01T12:00:00Z",
        },
        mustChangePassword: true,
      },
    };

    global.fetch = vi.fn().mockImplementation(async (url, init) => {
      expect(url).toContain("/v1/identity/invitations/accept");
      expect(init.method).toBe("POST");
      expect(JSON.parse(init.body)).toEqual({
        token: "opaque_invitation_token",
        password: "TempPassword123!",
      });
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify(mockResponse),
        json: async () => mockResponse,
      };
    });

    const res = await acceptInvitation({
      token: "opaque_invitation_token",
      password: "TempPassword123!",
    });

    expect(res.mustChangePassword).toBe(true);
    expect(res.user.email).toBe("newadmin@kybern.test");
  });

  it("changeFirstLoginPassword sends current and new passwords and clears CSRF", async () => {
    global.fetch = vi.fn().mockImplementation(async (url, init) => {
      expect(url).toContain("/v1/auth/password/first-login");
      expect(init.method).toBe("POST");
      expect(JSON.parse(init.body)).toEqual({
        currentPassword: "TempPassword123!",
        newPassword: "PermanentSecurePassword456!",
      });
      return {
        ok: true,
        status: 204,
        text: async () => "",
      };
    });

    await changeFirstLoginPassword({
      currentPassword: "TempPassword123!",
      newPassword: "PermanentSecurePassword456!",
    });

    expect(getCsrfToken()).toBeNull();
  });

  it("issueInvitation calls POST /v1/identity/invitations with role target", async () => {
    const mockResponse = {
      data: {
        invitation: {
          id: "inv-uuid",
          user: {
            id: "user-uuid",
            email: "instructor@kybern.test",
            status: "pending",
            createdAt: "2026-10-01T12:00:00Z",
            updatedAt: "2026-10-01T12:00:00Z",
          },
          role: { key: "academy.instructor", name: "Academy Instructor" },
          expiresAt: "2026-10-03T12:00:00Z",
        },
      },
    };

    global.fetch = vi.fn().mockImplementation(async (url, init) => {
      expect(url).toContain("/v1/identity/invitations");
      expect(init.method).toBe("POST");
      expect(JSON.parse(init.body)).toEqual({
        email: "instructor@kybern.test",
        target: "instructor",
      });
      return {
        ok: true,
        status: 201,
        text: async () => JSON.stringify(mockResponse),
        json: async () => mockResponse,
      };
    });

    const res = await issueInvitation({
      email: "instructor@kybern.test",
      target: "instructor",
    });

    expect(res.role.key).toBe("academy.instructor");
    expect(res.user.email).toBe("instructor@kybern.test");
  });

  it("revokeInvitation calls POST /v1/identity/invitations/{id}/revoke with reason", async () => {
    global.fetch = vi.fn().mockImplementation(async (url, init) => {
      expect(url).toContain("/v1/identity/invitations/inv-123/revoke");
      expect(init.method).toBe("POST");
      expect(JSON.parse(init.body)).toEqual({
        reason: "Entered wrong email address",
      });
      return {
        ok: true,
        status: 204,
        text: async () => "",
      };
    });

    await revokeInvitation("inv-123", {
      reason: "Entered wrong email address",
    });
  });
});
