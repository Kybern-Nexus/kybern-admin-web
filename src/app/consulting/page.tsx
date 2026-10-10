"use client";
import { QueryState } from "@/components/ui/query-state";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  listConsultingLeads,
  getConsultingLead,
  assignConsultingLead,
  changeConsultingLeadStatus,
  addConsultingLeadNote,
  type ConsultingLead,
  type ConsultingLeadDetail,
  type ConsultingLeadStatus,
} from "@/lib/api/consulting";
import { listWorkforceMembers } from "@/lib/api/workforce";
import { isKybernApiError } from "@/lib/errors";
import {
  Briefcase,
  Search,
  ArrowRight,
  ArrowLeft,
  X,
  Mail,
  User,
  Building,
  Clock,
  Check,
  AlertCircle,
  HelpCircle,
  MessageSquare,
  Shield,
  Loader2,
} from "lucide-react";

const consultingTransitions: Record<
  ConsultingLeadStatus,
  ConsultingLeadStatus[]
> = {
  new: ["contacted", "spam"],
  contacted: ["qualified", "lost", "spam"],
  qualified: ["proposal_sent", "lost"],
  proposal_sent: ["won", "lost"],
  won: [],
  lost: ["contacted"],
  spam: ["new"],
};

const consultingLabels: Record<ConsultingLeadStatus, string> = {
  new: "New enquiry",
  contacted: "Contacted",
  qualified: "Qualified",
  proposal_sent: "Proposal sent",
  won: "Won / Client",
  lost: "Lost / Closed",
  spam: "Spam",
};

export default function ConsultingPage() {
  const { user, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = React.useState("");
  const [stageFilter, setStageFilter] = React.useState<string>("all");
  const [selectedLeadId, setSelectedLeadId] = React.useState<string | null>(
    null,
  );

  // Modals
  const [helpOpen, setHelpOpen] = React.useState(false);
  const [statusModalOpen, setStatusModalOpen] = React.useState(false);
  const [assignModalOpen, setAssignModalOpen] = React.useState(false);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);

  // Forms
  const [newStatus, setNewStatus] =
    React.useState<ConsultingLeadStatus>("contacted");
  const [statusReason, setStatusReason] = React.useState("");
  const [assignedUserId, setAssignedUserId] = React.useState<string>("");
  const [assignReason, setAssignReason] = React.useState("");
  const [newNoteBody, setNewNoteBody] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Queries
  const {
    data: leadsData,
    isLoading: leadsLoading,
    error: leadsError,
    refetch: retryLeads,
  } = useQuery({
    queryKey: ["consulting", "leads", stageFilter],
    queryFn: async () => {
      const res = await listConsultingLeads({
        status:
          stageFilter === "all"
            ? undefined
            : (stageFilter as ConsultingLeadStatus),
        limit: 100,
      });
      return res.data || [];
    },
    enabled: isAuthenticated,
  });

  const { data: leadDetailData, isLoading: detailLoading } = useQuery({
    queryKey: ["consulting", "lead", selectedLeadId],
    queryFn: async () => {
      if (!selectedLeadId) return null;
      const res = await getConsultingLead(selectedLeadId);
      return res.data;
    },
    enabled: isAuthenticated && Boolean(selectedLeadId),
  });

  const { data: workforceMembers } = useQuery({
    queryKey: ["workforce", "directory"],
    queryFn: async () => {
      const res = await listWorkforceMembers({ limit: 100 });
      return res.data || [];
    },
    enabled: isAuthenticated,
  });

  const leads = leadsData || [];
  const selectedLead =
    leadDetailData?.lead || leads.find((l) => l.id === selectedLeadId);

  // Mutations
  const addNoteMutation = useMutation({
    mutationFn: async ({ leadId, body }: { leadId: string; body: string }) => {
      return await addConsultingLeadNote(leadId, { body });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["consulting", "lead", selectedLeadId],
      });
      setNewNoteBody("");
      showToast("Note added to enquiry record.");
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        showToast(err.message || "Failed to add note.");
      } else {
        showToast("An unexpected error occurred while adding note.");
      }
    },
  });

  const changeStatusMutation = useMutation({
    mutationFn: async ({
      leadId,
      status,
      reason,
      expectedVersion,
    }: {
      leadId: string;
      status: ConsultingLeadStatus;
      reason: string;
      expectedVersion: number;
    }) => {
      return await changeConsultingLeadStatus(leadId, {
        status,
        reason,
        expectedVersion,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["consulting"] });
      setStatusModalOpen(false);
      setStatusReason("");
      showToast(`Lead stage updated to ${consultingLabels[newStatus]}.`);
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        setFormError(err.message || "Failed to transition stage.");
      } else {
        setFormError("An unexpected error occurred.");
      }
    },
  });

  const assignLeadMutation = useMutation({
    mutationFn: async ({
      leadId,
      assignedToUserId,
      reason,
      expectedVersion,
    }: {
      leadId: string;
      assignedToUserId: string | null;
      reason: string;
      expectedVersion: number;
    }) => {
      return await assignConsultingLead(leadId, {
        assignedToUserId,
        reason,
        expectedVersion,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["consulting"] });
      setAssignModalOpen(false);
      setAssignReason("");
      showToast("Lead assignment updated.");
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        setFormError(err.message || "Failed to update assignment.");
      } else {
        setFormError("An unexpected error occurred.");
      }
    },
  });

  const filteredLeads = leads.filter((l) => {
    const fullName = `${l.firstName} ${l.lastName}`.toLowerCase();
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      fullName.includes(query) ||
      l.company.toLowerCase().includes(query) ||
      l.email.toLowerCase().includes(query);
    const matchesStage =
      stageFilter === "all" ? true : l.status === stageFilter;
    return matchesSearch && matchesStage;
  });

  const openCount = leads.filter(
    (l) => !["won", "lost", "spam"].includes(l.status),
  ).length;
  const newCount = leads.filter((l) => l.status === "new").length;
  const qualifiedCount = leads.filter((l) => l.status === "qualified").length;

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteBody.trim() || !selectedLead) return;
    addNoteMutation.mutate({
      leadId: selectedLead.id,
      body: newNoteBody.trim(),
    });
  };

  const handleUpdateStatus = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedLead) return;
    if (!newStatus) {
      setFormError("Select a destination stage.");
      return;
    }
    if (!statusReason.trim()) {
      setFormError("Add a reason before moving to another stage.");
      return;
    }
    changeStatusMutation.mutate({
      leadId: selectedLead.id,
      status: newStatus,
      reason: statusReason.trim(),
      expectedVersion: selectedLead.version,
    });
  };

  const handleUpdateAssignee = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedLead) return;
    if (!assignReason.trim()) {
      setFormError("Add a reason before updating assignment.");
      return;
    }
    assignLeadMutation.mutate({
      leadId: selectedLead.id,
      assignedToUserId: assignedUserId.trim() || null,
      reason: assignReason.trim(),
      expectedVersion: selectedLead.version,
    });
  };

  // Detail View
  if (selectedLead) {
    const allowedTransitions = consultingTransitions[selectedLead.status] || [];
    const notes = leadDetailData?.notes || [];
    const statusHistory = leadDetailData?.statusHistory || [];
    const assignmentHistory = leadDetailData?.assignmentHistory || [];

    const assignedMember = workforceMembers?.find(
      (m) => m.identityUserId === selectedLead.assignedToUserId,
    );

    return (
      <div className="stack">
        {toastMessage && (
          <div className="toast" role="status">
            {toastMessage}
          </div>
        )}

        <button
          type="button"
          className="btn quiet self-start"
          onClick={() => setSelectedLeadId(null)}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>&larr; All enquiries</span>
        </button>

        {/* Lead Title & Actions */}
        <div className="between wrap pagehead">
          <div>
            <span className="eyebrow">
              CONSULTING ENQUIRY &middot; {selectedLead.id.slice(0, 8)}
            </span>
            <h1>{`${selectedLead.firstName} ${selectedLead.lastName}`}</h1>
            <p>
              {selectedLead.role} at {selectedLead.company} &middot;{" "}
              {selectedLead.email}
            </p>
          </div>
          <div className="row wrap gap-3">
            <span
              className={`pill ${
                selectedLead.status === "won"
                  ? "green"
                  : selectedLead.status === "new"
                    ? "gold"
                    : selectedLead.status === "lost"
                      ? "red"
                      : "blue"
              }`}
            >
              {consultingLabels[selectedLead.status]}
            </span>

            {allowedTransitions.length > 0 && (
              <button
                type="button"
                className="btn primary"
                onClick={() => {
                  setNewStatus(allowedTransitions[0]);
                  setStatusReason("");
                  setFormError(null);
                  setStatusModalOpen(true);
                }}
              >
                <span>Move stage</span>
              </button>
            )}

            <button
              type="button"
              className="btn"
              onClick={() => {
                setAssignedUserId(selectedLead.assignedToUserId || "");
                setAssignReason("");
                setFormError(null);
                setAssignModalOpen(true);
              }}
            >
              <User className="w-3.5 h-3.5" />
              <span>
                {selectedLead.assignedToUserId ? "Reassign" : "Assign owner"}
              </span>
            </button>
          </div>
        </div>

        {/* 2-Column Layout */}
        <div className="columns" style={{ gridTemplateColumns: "1.6fr 1fr" }}>
          {/* Left Column: Details, Enquiry Message & Notes */}
          <div className="stack">
            {/* Lead Metadata Card */}
            <div className="card pad">
              <h2>Contact details</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <div>
                  <span className="small muted block">Client name</span>
                  <b>{`${selectedLead.firstName} ${selectedLead.lastName}`}</b>
                </div>
                <div>
                  <span className="small muted block">Email</span>
                  <a
                    href={`mailto:${selectedLead.email}`}
                    className="arrowlink"
                  >
                    {selectedLead.email}
                  </a>
                </div>
                <div>
                  <span className="small muted block">Company</span>
                  <b>{selectedLead.company}</b>
                </div>
                <div>
                  <span className="small muted block">Role</span>
                  <b>{selectedLead.role}</b>
                </div>
                <div>
                  <span className="small muted block">Submitted</span>
                  <span className="small">
                    {new Date(selectedLead.submittedAt).toLocaleDateString(
                      "en-GB",
                      {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      },
                    )}
                  </span>
                </div>
                <div>
                  <span className="small muted block">Lead owner</span>
                  <span className="small font-medium">
                    {assignedMember
                      ? `Staff member (${assignedMember.relationship})`
                      : selectedLead.assignedToUserId
                        ? "Assigned"
                        : "Unassigned"}
                  </span>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-border-default">
                <span className="small muted block mb-2 font-medium">
                  Initial enquiry message
                </span>
                <div className="p-4 rounded-card bg-surface-subtle border border-border-default text-sm whitespace-pre-line leading-relaxed">
                  {selectedLead.message}
                </div>
              </div>
            </div>

            {/* Notes Section */}
            <div className="card pad">
              <div className="between">
                <h2>Internal notes</h2>
                <span className="small muted">{notes.length} notes</span>
              </div>
              <p className="small muted mt-1">
                Internal team observations and context from discovery
                conversations.
              </p>

              <form onSubmit={handleAddNote} className="mt-4 space-y-3">
                <textarea
                  className="w-full p-3 rounded-control border border-border-default bg-surface-field text-sm focus:outline-none focus:border-primary"
                  rows={3}
                  placeholder="Record summary of call, technical scope, or agreed follow-up..."
                  value={newNoteBody}
                  onChange={(e) => setNewNoteBody(e.target.value)}
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!newNoteBody.trim() || addNoteMutation.isPending}
                    className="btn primary"
                  >
                    {addNoteMutation.isPending ? "Saving..." : "Add note"}
                  </button>
                </div>
              </form>

              <div className="mt-6 space-y-3">
                {notes.length === 0 ? (
                  <div className="py-6 text-center text-muted small">
                    No notes recorded yet. Add the first discovery note above.
                  </div>
                ) : (
                  notes.map((n) => (
                    <div
                      key={n.id}
                      className="p-4 rounded-card border border-border-default bg-surface-subtle space-y-1"
                    >
                      <div className="between">
                        <b className="text-xs">{n.authorUserId.slice(0, 8)}</b>
                        <span className="small muted">
                          {new Date(n.createdAt).toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <p className="text-sm whitespace-pre-line">{n.body}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Right Column: History & Stage Transition Policy */}
          <div className="stack">
            <div className="card pad">
              <h2>Stage policy</h2>
              <p className="small muted mt-1">
                Transitions require reasons and record version increments.
              </p>
              <div className="mt-4 space-y-2">
                <div className="p-3 rounded-control bg-surface-subtle border border-border-default text-xs space-y-1">
                  <span className="muted block">Allowed next stages:</span>
                  {allowedTransitions.length === 0 ? (
                    <span className="font-semibold text-muted">
                      No further transitions from this terminal stage.
                    </span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {allowedTransitions.map((t) => (
                        <span key={t} className="pill blue text-[10px]">
                          {consultingLabels[t]}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="p-3 rounded-control bg-surface-subtle border border-border-default text-xs text-muted">
                  Concurrency Version:{" "}
                  <b className="text-text-primary mono">
                    v{selectedLead.version}
                  </b>
                </div>
              </div>
            </div>

            {/* Audit History Timeline */}
            <div className="card pad">
              <h2>Audit history</h2>
              <p className="small muted mt-1">
                Immutable log of stage transitions and ownership changes.
              </p>

              <div className="mt-4 space-y-3">
                {statusHistory.length === 0 &&
                assignmentHistory.length === 0 ? (
                  <div className="py-6 text-center text-muted small">
                    Enquiry created &middot; Version 1
                  </div>
                ) : (
                  <>
                    {statusHistory.map((h) => (
                      <div
                        key={h.id}
                        className="border-l-2 border-primary/40 pl-3 py-1 space-y-0.5"
                      >
                        <b className="text-xs block">
                          Stage: {consultingLabels[h.from]} &rarr;{" "}
                          {consultingLabels[h.to]}
                        </b>
                        <p className="text-xs text-muted italic">
                          &ldquo;{h.reason}&rdquo;
                        </p>
                        <span className="small muted block text-[10px]">
                          {new Date(h.createdAt).toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    ))}
                    {assignmentHistory.map((a) => (
                      <div
                        key={a.id}
                        className="border-l-2 border-border-default pl-3 py-1 space-y-0.5"
                      >
                        <b className="text-xs block">
                          Assignment:{" "}
                          {a.toUserId
                            ? `Assigned to ${a.toUserId.slice(0, 8)}`
                            : "Unassigned"}
                        </b>
                        <p className="text-xs text-muted italic">
                          &ldquo;{a.reason}&rdquo;
                        </p>
                        <span className="small muted block text-[10px]">
                          {new Date(a.createdAt).toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Modal: Move Stage */}
        {statusModalOpen && (
          <div className="modal-backdrop">
            <div className="card modal-card p-6 max-w-md w-full space-y-4">
              <div className="between">
                <h2>Move enquiry stage</h2>
                <button
                  type="button"
                  onClick={() => setStatusModalOpen(false)}
                  className="iconbtn"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {formError && (
                <div className="banner error text-xs flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={handleUpdateStatus} className="space-y-4">
                <div>
                  <label className="small muted block mb-1">
                    Destination stage
                  </label>
                  <select
                    className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                    value={newStatus}
                    onChange={(e) =>
                      setNewStatus(e.target.value as ConsultingLeadStatus)
                    }
                  >
                    {allowedTransitions.map((t) => (
                      <option key={t} value={t}>
                        {consultingLabels[t]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="small muted block mb-1">
                    Transition reason <span className="text-red">*</span>
                  </label>
                  <textarea
                    className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                    rows={3}
                    placeholder="Why is this enquiry moving stage? (Audited requirement)"
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                  />
                </div>

                <div className="between pt-2">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setStatusModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      changeStatusMutation.isPending || !statusReason.trim()
                    }
                    className="btn primary"
                  >
                    {changeStatusMutation.isPending
                      ? "Confirming..."
                      : "Confirm stage change"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Assign Owner */}
        {assignModalOpen && (
          <div className="modal-backdrop">
            <div className="card modal-card p-6 max-w-md w-full space-y-4">
              <div className="between">
                <h2>Assign lead owner</h2>
                <button
                  type="button"
                  onClick={() => setAssignModalOpen(false)}
                  className="iconbtn"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {formError && (
                <div className="banner error text-xs flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={handleUpdateAssignee} className="space-y-4">
                <div>
                  <label className="small muted block mb-1">
                    Assigned staff member
                  </label>
                  <select
                    className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                    value={assignedUserId}
                    onChange={(e) => setAssignedUserId(e.target.value)}
                  >
                    <option value="">— Unassigned —</option>
                    {(workforceMembers || []).map((m) => (
                      <option key={m.identityUserId} value={m.identityUserId}>
                        Staff member ({m.relationship} -{" "}
                        {m.identityUserId.slice(0, 8)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="small muted block mb-1">
                    Assignment reason <span className="text-red">*</span>
                  </label>
                  <input
                    type="text"
                    className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                    placeholder="e.g. Taking ownership of discovery call"
                    value={assignReason}
                    onChange={(e) => setAssignReason(e.target.value)}
                  />
                </div>

                <div className="between pt-2">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setAssignModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      assignLeadMutation.isPending || !assignReason.trim()
                    }
                    className="btn primary"
                  >
                    {assignLeadMutation.isPending
                      ? "Assigning..."
                      : "Save assignment"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // List View
  if (leadsError)
    return (
      <QueryState
        loading={false}
        error={leadsError}
        retry={() => void retryLeads()}
      />
    );

  return (
    <div className="stack">
      {toastMessage && (
        <div className="toast" role="status">
          {toastMessage}
        </div>
      )}

      {/* Page Head */}
      <div className="between wrap pagehead">
        <div>
          <span className="eyebrow">CONSULTING MANAGEMENT</span>
          <h1>Client enquiries & proposals.</h1>
          <p>
            Private enterprise engagements, technical coaching, and advisory
            leads.
          </p>
        </div>
        <div className="row wrap">
          <button
            type="button"
            className="btn"
            onClick={() => setHelpOpen(true)}
            title="Read consulting lifecycle guide"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Workflow rules</span>
          </button>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="stats">
        <div className="card stat">
          <div className="between">
            <span className="eyebrow">ACTIVE PIPELINE</span>
            <Briefcase className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{openCount}</div>
          <div className="description">In discussion or qualified</div>
        </div>

        <div className="card stat">
          <div className="between">
            <span className="eyebrow">NEW ENQUIRIES</span>
            <Mail className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{newCount}</div>
          <div className="description">Awaiting initial contact</div>
        </div>

        <div className="card stat">
          <div className="between">
            <span className="eyebrow">QUALIFIED LEADS</span>
            <Building className="w-4 h-4 text-muted" />
          </div>
          <div className="value">{qualifiedCount}</div>
          <div className="description">Aligned with Kybern platform scope</div>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="card pad">
        <div className="between wrap gap-4">
          <div className="row wrap gap-2">
            {[
              { id: "all", label: "All leads" },
              { id: "new", label: "New" },
              { id: "contacted", label: "Contacted" },
              { id: "qualified", label: "Qualified" },
              { id: "proposal", label: "Proposal sent" },
              { id: "won", label: "Won" },
              { id: "lost", label: "Closed / Lost" },
              { id: "spam", label: "Spam" },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                className={`btn quiet small ${stageFilter === st.id ? "active font-bold" : ""}`}
                onClick={() => setStageFilter(st.id)}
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
              placeholder="Search by client, company, or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Leads Table */}
      <div className="card">
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Lead</th>
                <th>Company</th>
                <th>Stage</th>
                <th>Owner</th>
                <th>Received</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {leadsLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted">
                    <div className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading consulting enquiries...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted">
                    No consulting enquiries found. When prospective clients
                    submit enquiries, they will appear here with version
                    tracking and audited stage transitions.
                  </td>
                </tr>
              ) : (
                filteredLeads.map((l) => (
                  <tr
                    key={l.id}
                    className="hover:bg-surface-subtle/50 transition-colors"
                  >
                    <td>
                      <strong>{`${l.firstName} ${l.lastName}`}</strong>
                      <small className="mono block text-muted">{l.email}</small>
                    </td>
                    <td>
                      <div>{l.company}</div>
                      <small className="text-muted">{l.role}</small>
                    </td>
                    <td>
                      <span
                        className={`pill ${
                          l.status === "won"
                            ? "green"
                            : l.status === "new"
                              ? "gold"
                              : l.status === "lost"
                                ? "red"
                                : "blue"
                        }`}
                      >
                        {consultingLabels[l.status]}
                      </span>
                    </td>
                    <td>
                      {l.assignedToUserId ? (
                        <span className="small text-muted">
                          {l.assignedToUserId.slice(0, 8)}
                        </span>
                      ) : (
                        <span className="small muted">Unassigned</span>
                      )}
                    </td>
                    <td className="small text-muted">
                      {new Date(l.submittedAt).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => setSelectedLeadId(l.id)}
                        className="btn quiet"
                      >
                        <span>Open</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Help Modal */}
      {helpOpen && (
        <div className="modal-backdrop">
          <div className="card modal-card p-6 max-w-lg w-full space-y-4">
            <div className="between">
              <h2>Consulting pipeline rules</h2>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="iconbtn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-sm leading-relaxed text-muted">
              <p>
                <strong className="text-text-primary">
                  1. Strict Concurrency:
                </strong>{" "}
                Every status transition or assignment sends an{" "}
                <code className="mono">expectedVersion</code> token. If another
                administrator modified the enquiry, the mutation fails with a
                409 Conflict.
              </p>
              <p>
                <strong className="text-text-primary">
                  2. Audited Transitions:
                </strong>{" "}
                Stage movements cannot be made silently. A reason is permanently
                recorded to the timeline.
              </p>
              <p>
                <strong className="text-text-primary">
                  3. Private Context:
                </strong>{" "}
                Consulting enquiries and client information are strictly
                confidential and only accessible to platform administrators.
              </p>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                className="btn primary"
                onClick={() => setHelpOpen(false)}
              >
                Understood
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
