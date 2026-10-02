"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  listCohorts,
  createCohort,
  openCohortApplications,
  type Cohort,
  type CreateCohortRequest,
} from "@/lib/api/academy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AcademyNav } from "@/components/academy/academy-nav";
import {
  GraduationCap,
  Plus,
  Calendar,
  Users,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
  DoorOpen,
} from "lucide-react";
import { isKybernApiError } from "@/lib/errors";

export default function AcademyCohortsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Form state
  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [capacity, setCapacity] = React.useState(24);
  const [applicationsOpenAt, setApplicationsOpenAt] = React.useState(
    new Date().toISOString().slice(0, 16)
  );
  const [applicationsCloseAt, setApplicationsCloseAt] = React.useState(
    new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 16)
  );
  const [startsAt, setStartsAt] = React.useState(
    new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 16)
  );
  const [endsAt, setEndsAt] = React.useState(
    new Date(Date.now() + 135 * 86400000).toISOString().slice(0, 16)
  );

  React.useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push("/login?redirect=/academy");
    }
  }, [authLoading, isAuthenticated, router]);

  const { data, isLoading } = useQuery({
    queryKey: ["academy", "cohorts"],
    queryFn: async () => {
      const res = await listCohorts();
      return res.data || [];
    },
    enabled: isAuthenticated,
  });

  const createMutation = useMutation({
    mutationFn: async (payload: CreateCohortRequest) => {
      return await createCohort(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academy", "cohorts"] });
      setIsModalOpen(false);
      resetForm();
    },
    onError: (err) => {
      setErrorMessage(
        isKybernApiError(err) ? err.message : "Failed to create cohort."
      );
    },
  });

  const openAppsMutation = useMutation({
    mutationFn: async (cohortId: string) => {
      return await openCohortApplications(cohortId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["academy", "cohorts"] });
    },
    onError: (err) => {
      alert(isKybernApiError(err) ? err.message : "Failed to open applications.");
    },
  });

  function resetForm() {
    setCode("");
    setName("");
    setDescription("");
    setCapacity(24);
    setErrorMessage(null);
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    createMutation.mutate({
      code,
      name,
      description,
      capacity: Number(capacity),
      applicationsOpenAt: new Date(applicationsOpenAt).toISOString(),
      applicationsCloseAt: new Date(applicationsCloseAt).toISOString(),
      startsAt: new Date(startsAt).toISOString(),
      endsAt: new Date(endsAt).toISOString(),
    });
  }

  if (authLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="flex items-center gap-3 text-text-muted text-sm">
          <div className="h-4 w-4 rounded-full border-2 border-action-primary border-t-transparent animate-spin" />
          <span>Verifying admin session...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-8">
      <AcademyNav />

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border-default">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            Academy Cohorts & Curriculum
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Create and schedule cohorts, publish courses, and manage curriculum version approvals.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsModalOpen(true)}
            className="gap-2"
          >
            <Plus className="h-4 w-4" />
            <span>Create Cohort</span>
          </Button>
        </div>
      </div>

      {/* Cohorts Table / List */}
      <div className="rounded-card border border-border-default bg-surface-raised shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-border-default flex items-center justify-between">
          <h2 className="text-base font-bold text-text-primary">
            All Academy Cohorts ({data?.length || 0})
          </h2>
          <span className="text-xs text-text-muted">
            Ordered by schedule and creation
          </span>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-sm text-text-muted">
            Loading cohort catalogues from API...
          </div>
        ) : !data || data.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <GraduationCap className="h-10 w-10 text-text-muted mx-auto opacity-50" />
            <p className="text-sm text-text-muted">No cohorts registered in the system yet.</p>
            <Button variant="secondary" size="sm" onClick={() => setIsModalOpen(true)}>
              Create First Cohort
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border-default bg-surface-subtle/50 text-text-muted font-semibold">
                  <th className="py-3 px-6">Cohort Name & Code</th>
                  <th className="py-3 px-6">Status</th>
                  <th className="py-3 px-6">Capacity</th>
                  <th className="py-3 px-6">Application Window</th>
                  <th className="py-3 px-6">Term Schedule</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {data.map((cohort: Cohort) => {
                  const isOpen = cohort.status === "accepting_applications";
                  return (
                    <tr
                      key={cohort.id}
                      className="hover:bg-surface-subtle/30 transition-colors"
                    >
                      <td className="py-3.5 px-6">
                        <div className="font-bold text-sm text-text-primary">
                          {cohort.name}
                        </div>
                        <div className="font-mono text-[11px] text-text-muted mt-0.5">
                          {cohort.code}
                        </div>
                      </td>
                      <td className="py-3.5 px-6">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-control text-[11px] font-semibold uppercase tracking-wider ${
                            isOpen
                              ? "bg-status-success/15 text-status-success"
                              : "bg-surface-subtle text-text-secondary border border-border-default"
                          }`}
                        >
                          {cohort.status.replace("_", " ")}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 font-medium text-text-primary">
                        {cohort.capacity} students
                      </td>
                      <td className="py-3.5 px-6 text-text-muted">
                        <div>
                          {new Date(cohort.applicationsOpenAt).toLocaleDateString()}
                        </div>
                        <div className="text-[11px]">
                          to {new Date(cohort.applicationsCloseAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="py-3.5 px-6 text-text-muted">
                        <div>
                          {new Date(cohort.startsAt).toLocaleDateString()}
                        </div>
                        <div className="text-[11px]">
                          to {new Date(cohort.endsAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="py-3.5 px-6 text-right space-x-2">
                        {cohort.status === "draft" && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openAppsMutation.mutate(cohort.id)}
                            disabled={openAppsMutation.isPending}
                            className="gap-1.5"
                          >
                            <DoorOpen className="h-3.5 w-3.5 text-action-primary" />
                            <span>Open Applications</span>
                          </Button>
                        )}
                        <Link
                          href={`/academy/cohorts/${cohort.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-control font-semibold text-action-primary hover:bg-action-primary/10 transition-colors"
                        >
                          <span>Manage</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Cohort Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-card border border-border-default bg-surface-raised p-6 shadow-lg space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-border-default">
              <div className="flex items-center gap-2.5">
                <GraduationCap className="h-5 w-5 text-action-primary" />
                <h3 className="text-base font-bold text-text-primary">
                  Create New Academy Cohort
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-text-muted hover:text-text-primary text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-control border border-status-danger/20 bg-status-danger/10 text-xs text-status-danger"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="cohortName"
                    className="text-xs font-semibold text-text-secondary"
                  >
                    Cohort Name
                  </label>
                  <Input
                    id="cohortName"
                    required
                    placeholder="Spring 2027 Systems Track"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="cohortCode"
                    className="text-xs font-semibold text-text-secondary"
                  >
                    Cohort Code (Slug)
                  </label>
                  <Input
                    id="cohortCode"
                    required
                    placeholder="systems-2027-q1"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="cohortDesc"
                  className="text-xs font-semibold text-text-secondary"
                >
                  Description
                </label>
                <textarea
                  id="cohortDesc"
                  rows={2}
                  className="w-full rounded-control border border-border-default bg-surface-raised px-3 py-2 text-xs text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                  placeholder="Applied distributed computing and site reliability engineering..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="cohortCapacity"
                  className="text-xs font-semibold text-text-secondary"
                >
                  Max Student Capacity
                </label>
                <Input
                  id="cohortCapacity"
                  type="number"
                  required
                  min={1}
                  max={500}
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border-default">
                <div className="space-y-1.5">
                  <label
                    htmlFor="appsOpen"
                    className="text-xs font-semibold text-text-secondary"
                  >
                    Applications Open At
                  </label>
                  <Input
                    id="appsOpen"
                    type="datetime-local"
                    required
                    value={applicationsOpenAt}
                    onChange={(e) => setApplicationsOpenAt(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="appsClose"
                    className="text-xs font-semibold text-text-secondary"
                  >
                    Applications Close At
                  </label>
                  <Input
                    id="appsClose"
                    type="datetime-local"
                    required
                    value={applicationsCloseAt}
                    onChange={(e) => setApplicationsCloseAt(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="termStart"
                    className="text-xs font-semibold text-text-secondary"
                  >
                    Instruction Starts At
                  </label>
                  <Input
                    id="termStart"
                    type="datetime-local"
                    required
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="termEnd"
                    className="text-xs font-semibold text-text-secondary"
                  >
                    Instruction Ends At
                  </label>
                  <Input
                    id="termEnd"
                    type="datetime-local"
                    required
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-border-default">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={createMutation.isPending}
                  loadingText="Creating..."
                >
                  Save & Initialize Cohort
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
