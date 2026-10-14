/** Session-bound CSRF tokens stay in memory; the API recovers them on reload. */
let token: string | null = null;
export function getCsrfToken(): string | null {
  return token;
}
export function setCsrfToken(value: string | null): void {
  token = value;
}
export function clearCsrfToken(): void {
  token = null;
}
// Remove the legacy storage copy without persisting any replacement secret.
if (typeof window !== "undefined") {
  try {
    sessionStorage.removeItem("kybern_csrf_token");
    sessionStorage.removeItem("kybern_admin_csrf_token");
  } catch {
    /* Storage can be disabled. */
  }
}
