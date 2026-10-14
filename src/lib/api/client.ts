import { env } from "@/lib/env";
import { parseErrorResponse } from "@/lib/errors";
import { clearCsrfToken, getCsrfToken, setCsrfToken } from "@/lib/auth/csrf";

export type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export interface ApiRequestOptions {
  csrfRetried?: boolean;
  method?: HttpMethod;
  body?: unknown;
  signal?: AbortSignal;
  idempotencyKey?: string;
  headers?: Record<string, string>;
  searchParams?: Record<string, string | number | boolean | undefined | null>;
}

let recoveringCSRF: Promise<string> | null = null;
export function recoverBrowserCSRF(): Promise<string> {
  if (!recoveringCSRF) {
    recoveringCSRF = apiClient<
      import("./schema").components["schemas"]["BrowserCSRFSuccess"]
    >("/v1/auth/csrf")
      .then((result) => {
        setCsrfToken(result.data.csrfToken);
        return result.data.csrfToken;
      })
      .finally(() => {
        recoveringCSRF = null;
      });
  }
  return recoveringCSRF;
}
function needsSessionCSRF(path: string): boolean {
  return ![
    "/v1/auth/login",
    "/v1/auth/password-reset/",
    "/v1/auth/password-setup/",
    "/v1/auth/email-verification/",
    "/v1/identity/invitations/accept",
    "/v1/academy/application-access/",
    "/v1/academy/applications/",
    "/v1/academy/enrollments/",
  ].some((prefix) => path.startsWith(prefix));
}

function generateRequestId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `req_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Authoritative central API transport for Kybern Admin frontend.
 * - Credentials included for HttpOnly Gateway cookies
 * - In-memory CSRF injection on mutating operations
 * - Request correlation via X-Request-ID
 * - Envelope and error normalization
 */
export async function apiClient<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const {
    method = "GET",
    body,
    signal,
    idempotencyKey,
    headers: customHeaders = {},
    searchParams,
  } = options;

  const baseOrigin = env.NEXT_PUBLIC_API_ORIGIN.replace(/\/$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const fullUrl = new URL(`${baseOrigin}${normalizedPath}`);

  if (searchParams) {
    for (const [key, value] of Object.entries(searchParams)) {
      if (value !== undefined && value !== null) {
        fullUrl.searchParams.set(key, String(value));
      }
    }
  }

  const requestId = generateRequestId();
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Request-ID": requestId,
    ...customHeaders,
  };

  const isMutating = ["POST", "PUT", "PATCH", "DELETE"].includes(method);

  if (
    isMutating &&
    needsSessionCSRF(normalizedPath) &&
    !getCsrfToken() &&
    !customHeaders["X-CSRF-Token"]
  ) {
    await recoverBrowserCSRF();
  }
  if (isMutating) {
    const csrfToken = getCsrfToken();
    if (csrfToken) {
      headers["X-CSRF-Token"] = csrfToken;
    }
    if (idempotencyKey) {
      headers["X-Idempotency-Key"] = idempotencyKey;
    }
  }

  let requestBody: BodyInit | undefined;
  if (body !== undefined && body !== null) {
    headers["Content-Type"] = "application/json";
    requestBody = JSON.stringify(body);
  }

  const response = await fetch(fullUrl.toString(), {
    method,
    headers,
    body: requestBody,
    credentials: "include",
    signal,
  });

  if (!response.ok) {
    const error = await parseErrorResponse(response, requestId);
    if (
      error.code === "CSRF_VALIDATION_FAILED" &&
      isMutating &&
      needsSessionCSRF(normalizedPath) &&
      !options.csrfRetried &&
      !customHeaders["X-CSRF-Token"]
    ) {
      clearCsrfToken();
      await recoverBrowserCSRF();
      return apiClient<T>(path, { ...options, csrfRetried: true });
    }

    const publicAuth =
      normalizedPath === "/v1/auth/login" ||
      normalizedPath.startsWith("/v1/auth/password-reset/") ||
      normalizedPath.startsWith("/v1/auth/password-setup/") ||
      normalizedPath.startsWith("/v1/auth/email-verification/") ||
      normalizedPath === "/v1/identity/invitations/accept";
    if (!publicAuth && typeof window !== "undefined" && error.status === 401) {
      clearCsrfToken();
      window.dispatchEvent(
        new CustomEvent("kybern:session-invalid", {
          detail: {
            reason:
              error.code === "CSRF_VALIDATION_FAILED" ? "csrf" : "expired",
          },
        }),
      );
    }
    throw error;
  }

  if (response.status === 204 || response.status === 205) {
    return undefined as unknown as T;
  }

  if (typeof response.text === "function") {
    const text = await response.text();
    if (!text) {
      return undefined as unknown as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      return text as unknown as T;
    }
  }

  if (typeof response.json === "function") {
    const json = await response.json();
    return json as T;
  }

  return undefined as unknown as T;
}
