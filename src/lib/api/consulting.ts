import { apiClient } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

export type ConsultingLead = components["schemas"]["ConsultingLead"];
export type ConsultingLeadDetail = components["schemas"]["ConsultingLeadDetail"];
export type ConsultingLeadStatus = components["schemas"]["ConsultingLeadStatus"];
export type ConsultingLeadNote = components["schemas"]["ConsultingLeadNote"];
export type ConsultingLeadStatusHistory = components["schemas"]["ConsultingLeadStatusHistory"];
export type ConsultingLeadAssignmentHistory = components["schemas"]["ConsultingLeadAssignmentHistory"];

export interface ListConsultingLeadsParams {
  status?: ConsultingLeadStatus;
  limit?: number;
  offset?: number;
}

/**
 * GET /v1/admin/consulting/leads
 * List private consulting leads with status and assignee details.
 */
export async function listConsultingLeads(
  params?: ListConsultingLeadsParams
): Promise<components["schemas"]["ConsultingLeadListSuccess"]> {
  const query = new URLSearchParams();
  if (params?.status) query.set("status", params.status);
  if (params?.limit) query.set("limit", String(params.limit));
  if (params?.offset) query.set("offset", String(params.offset));

  const qs = query.toString();
  return await apiClient<components["schemas"]["ConsultingLeadListSuccess"]>(
    `/v1/admin/consulting/leads${qs ? `?${qs}` : ""}`,
    { method: "GET" }
  );
}

/**
 * GET /v1/admin/consulting/leads/{leadID}
 * Retrieve detail, status history, assignment history, and notes for a lead.
 */
export async function getConsultingLead(
  leadId: string
): Promise<components["schemas"]["ConsultingLeadDetailSuccess"]> {
  return await apiClient<components["schemas"]["ConsultingLeadDetailSuccess"]>(
    `/v1/admin/consulting/leads/${encodeURIComponent(leadId)}`,
    { method: "GET" }
  );
}

/**
 * PUT /v1/admin/consulting/leads/{leadID}/assignment
 * Assign or reassign ownership of a consulting lead.
 */
export async function assignConsultingLead(
  leadId: string,
  data: components["schemas"]["ConsultingLeadAssignmentRequest"]
): Promise<components["schemas"]["ConsultingLeadSuccess"]> {
  return await apiClient<components["schemas"]["ConsultingLeadSuccess"]>(
    `/v1/admin/consulting/leads/${encodeURIComponent(leadId)}/assignment`,
    {
      method: "PUT",
      body: data,
    }
  );
}

/**
 * POST /v1/admin/consulting/leads/{leadID}/status
 * Transition consulting lead status with optimistic concurrency control.
 */
export async function changeConsultingLeadStatus(
  leadId: string,
  data: components["schemas"]["ConsultingLeadStatusRequest"]
): Promise<components["schemas"]["ConsultingLeadSuccess"]> {
  return await apiClient<components["schemas"]["ConsultingLeadSuccess"]>(
    `/v1/admin/consulting/leads/${encodeURIComponent(leadId)}/status`,
    {
      method: "POST",
      body: data,
    }
  );
}

/**
 * POST /v1/admin/consulting/leads/{leadID}/notes
 * Append an internal note to a consulting lead.
 */
export async function addConsultingLeadNote(
  leadId: string,
  data: components["schemas"]["ConsultingLeadNoteRequest"]
): Promise<components["schemas"]["ConsultingLeadNoteSuccess"]> {
  return await apiClient<components["schemas"]["ConsultingLeadNoteSuccess"]>(
    `/v1/admin/consulting/leads/${encodeURIComponent(leadId)}/notes`,
    {
      method: "POST",
      body: data,
    }
  );
}
