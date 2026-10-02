export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: Record<string, unknown> | null;
}

export interface ErrorEnvelope {
  error: ApiErrorPayload;
}

export class KybernApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown> | null;
  readonly requestId?: string;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    details?: Record<string, unknown> | null;
    requestId?: string;
  }) {
    super(params.message);
    this.name = "KybernApiError";
    this.status = params.status;
    this.code = params.code;
    this.details = params.details;
    this.requestId = params.requestId;
  }
}

export function isKybernApiError(error: unknown): error is KybernApiError {
  return error instanceof KybernApiError;
}

export function isAuthError(error: unknown): boolean {
  return isKybernApiError(error) && error.status === 401;
}

export function isForbiddenError(error: unknown): boolean {
  return isKybernApiError(error) && error.status === 403;
}

export function isConflictError(error: unknown): boolean {
  return isKybernApiError(error) && error.status === 409;
}

export function isValidationError(error: unknown): boolean {
  return isKybernApiError(error) && (error.status === 422 || error.status === 400);
}

export function isRateLimitError(error: unknown): boolean {
  return isKybernApiError(error) && error.status === 429;
}

export function isServiceUnavailable(error: unknown): boolean {
  return isKybernApiError(error) && error.status === 503;
}

/**
 * Defensive parser that extracts a normalized KybernApiError from unknown responses.
 */
export async function parseErrorResponse(
  response: Response,
  requestId?: string
): Promise<KybernApiError> {
  const status = response.status;
  const headerReqId = response.headers.get("x-request-id") ?? requestId;

  try {
    const data = await response.json();
    if (data && typeof data === "object" && "error" in data) {
      const envelope = data as ErrorEnvelope;
      return new KybernApiError({
        status,
        code: envelope.error.code || `HTTP_${status}`,
        message: envelope.error.message || `API error (${status})`,
        details: envelope.error.details,
        requestId: headerReqId,
      });
    }
    return new KybernApiError({
      status,
      code: `HTTP_${status}`,
      message: (data as { message?: string })?.message || `Request failed with status ${status}`,
      requestId: headerReqId,
    });
  } catch {
    return new KybernApiError({
      status,
      code: `HTTP_${status}`,
      message: response.statusText || `Request failed with status ${status}`,
      requestId: headerReqId,
    });
  }
}
