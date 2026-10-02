"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import {
  ShieldCheck,
  Users,
  GraduationCap,
  BarChart3,
  ArrowRight,
  UserPlus,
  BookOpen,
  FileCheck2,
  CheckCircle,
} from "lucide-react";

export default function AdminDashboardPage() {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="flex items-center gap-3 text-text-muted text-sm">
          <div className="h-4 w-4 rounded-full border-2 border-action-primary border-t-transparent animate-spin" />
          <span>Verifying administrator session...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-panel bg-action-primary/10 text-action-primary border border-action-primary/20">
            <ShieldCheck className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight text-text-primary">
              Kybern Admin Portal
            </h1>
            <p className="text-sm text-text-muted leading-relaxed">
              This system is restricted to authorized platform administrators. Please sign in with your credentials to access operations.
            </p>
          </div>
          <Link href="/login">
            <Button size="lg" className="w-full">
              Sign In to Admin Portal
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-8">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border-default">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            Platform Operations Overview
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Welcome back, <span className="font-semibold text-text-primary">{user?.email}</span>. Operating role: <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-action-primary/15 text-action-primary">platform.admin</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/invitations">
            <Button variant="primary" size="sm" className="gap-2">
              <UserPlus className="h-4 w-4" />
              <span>Invite Staff</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Primary Operation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1: Staff & Invitations */}
        <div className="rounded-card border border-border-default bg-surface-raised p-6 flex flex-col justify-between hover:border-action-primary/40 transition-colors shadow-xs group">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="h-10 w-10 rounded-control bg-action-primary/10 text-action-primary flex items-center justify-center">
                <Users className="h-5 w-5" />
              </div>
              <span className="text-[11px] font-medium text-text-muted">Identity & Staff</span>
            </div>
            <div>
              <h2 className="text-lg font-bold text-text-primary">Staff & Invitations</h2>
              <p className="text-xs text-text-muted mt-1.5 leading-relaxed">
                Issue cryptographically verified invitations for new Platform Administrators and Academy Instructors.
              </p>
            </div>
          </div>
          <Link href="/invitations" className="mt-6 inline-flex items-center text-xs font-semibold text-action-primary group-hover:underline gap-1.5">
            <span>Manage Invitations</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Card 2: Academy Administration */}
        <div className="rounded-card border border-border-default bg-surface-raised p-6 flex flex-col justify-between hover:border-action-primary/40 transition-colors shadow-xs group">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="h-10 w-10 rounded-control bg-status-success/10 text-status-success flex items-center justify-center">
                <GraduationCap className="h-5 w-5" />
              </div>
              <span className="text-[11px] font-medium text-text-muted">Academy</span>
            </div>
            <div>
              <h2 className="text-lg font-bold text-text-primary">Academy Operations</h2>
              <p className="text-xs text-text-muted mt-1.5 leading-relaxed">
                Oversee cohorts, curriculum version reviews, course publishing, instructor assignments, and disciplinary lifecycle.
              </p>
            </div>
          </div>
          <Link href="/academy" className="mt-6 inline-flex items-center text-xs font-semibold text-action-primary group-hover:underline gap-1.5">
            <span>Explore Academy Controls</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Card 3: Reports & Auditing */}
        <div className="rounded-card border border-border-default bg-surface-raised p-6 flex flex-col justify-between hover:border-action-primary/40 transition-colors shadow-xs group">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="h-10 w-10 rounded-control bg-focus-ring/10 text-focus-ring flex items-center justify-center">
                <BarChart3 className="h-5 w-5" />
              </div>
              <span className="text-[11px] font-medium text-text-muted">Rollups</span>
            </div>
            <div>
              <h2 className="text-lg font-bold text-text-primary">Operational Reports</h2>
              <p className="text-xs text-text-muted mt-1.5 leading-relaxed">
                Read system-wide operational rollups, enrollment completion rates, attendance aggregates, and capstone status.
              </p>
            </div>
          </div>
          <Link href="/reports" className="mt-6 inline-flex items-center text-xs font-semibold text-action-primary group-hover:underline gap-1.5">
            <span>View Reports</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Quick Status Section */}
      <div className="rounded-card border border-border-default bg-surface-subtle/50 p-6 space-y-4">
        <h3 className="text-sm font-bold text-text-primary uppercase tracking-wider text-xs">
          Infrastructure & Security Status
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="flex items-center gap-2.5 p-3 rounded-control bg-surface-raised border border-border-default">
            <CheckCircle className="h-4 w-4 text-status-success shrink-0" />
            <div>
              <div className="font-semibold text-text-primary">API Gateway Ingress</div>
              <div className="text-text-muted">Port 8080 (HttpOnly Cookies)</div>
            </div>
          </div>
          <div className="flex items-center gap-2.5 p-3 rounded-control bg-surface-raised border border-border-default">
            <CheckCircle className="h-4 w-4 text-status-success shrink-0" />
            <div>
              <div className="font-semibold text-text-primary">Identity Authorization</div>
              <div className="text-text-muted">Argon2id + Constant-Time CSRF</div>
            </div>
          </div>
          <div className="flex items-center gap-2.5 p-3 rounded-control bg-surface-raised border border-border-default">
            <CheckCircle className="h-4 w-4 text-status-success shrink-0" />
            <div>
              <div className="font-semibold text-text-primary">Database Schema</div>
              <div className="text-text-muted">Postgres V2 (Migration 40)</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
