import { apiClient } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
export type AccountProfile = components["schemas"]["AccountProfile"];
export type ProfileInput =
  components["schemas"]["ReplaceAccountProfileRequest"];
export const profileQueryKey = ["auth", "profile"] as const;
export function getAccountProfile(signal?: AbortSignal) {
  return apiClient<components["schemas"]["AccountProfileSuccess"]>(
    "/v1/auth/profile",
    { signal },
  );
}
export function replaceAccountProfile(body: ProfileInput) {
  return apiClient<components["schemas"]["AccountProfileSuccess"]>(
    "/v1/auth/profile",
    { method: "PUT", body },
  );
}
