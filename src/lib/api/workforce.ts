import { apiClient } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

export type WorkforceMember = components["schemas"]["WorkforceMember"];
export type WorkforceMemberStatus =
  components["schemas"]["WorkforceMemberStatus"];
export type WorkforceRelationship =
  components["schemas"]["WorkforceRelationship"];
export type WorkforceMemberListSuccess =
  components["schemas"]["WorkforceMemberListSuccess"];
export type WorkforceMemberSuccess =
  components["schemas"]["WorkforceMemberSuccess"];
export type WorkforceVersionRequest =
  components["schemas"]["WorkforceVersionRequest"];

export async function listWorkforceMembers(params?: {
  limit?: number;
  offset?: number;
  status?: WorkforceMemberStatus;
  relationship?: WorkforceRelationship;
}): Promise<WorkforceMemberListSuccess> {
  return apiClient<WorkforceMemberListSuccess>("/v1/admin/workforce/members", {
    method: "GET",
    searchParams: params,
  });
}

export async function getWorkforceMember(
  memberId: string,
): Promise<WorkforceMemberSuccess> {
  return apiClient<WorkforceMemberSuccess>(
    `/v1/admin/workforce/members/${memberId}`,
  );
}

export async function suspendWorkforceMember(
  memberId: string,
  request: WorkforceVersionRequest,
): Promise<WorkforceMemberSuccess> {
  return apiClient<WorkforceMemberSuccess>(
    `/v1/admin/workforce/members/${memberId}/suspend`,
    { method: "POST", body: request },
  );
}

export async function reactivateWorkforceMember(
  memberId: string,
  request: WorkforceVersionRequest,
): Promise<WorkforceMemberSuccess> {
  return apiClient<WorkforceMemberSuccess>(
    `/v1/admin/workforce/members/${memberId}/reactivate`,
    { method: "POST", body: request },
  );
}

export async function offboardWorkforceMember(
  memberId: string,
  request: WorkforceVersionRequest,
): Promise<WorkforceMemberSuccess> {
  return apiClient<WorkforceMemberSuccess>(
    `/v1/admin/workforce/members/${memberId}/offboard`,
    { method: "POST", body: request },
  );
}
