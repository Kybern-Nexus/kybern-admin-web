"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { ThemeSwitcher } from "@/components/ui/theme-switcher";
import {
  ShieldCheck,
  Users,
  GraduationCap,
  BarChart3,
  LogOut,
  Sliders,
  BriefcaseBusiness,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function AdminHeader() {
  const pathname = usePathname();
  const { user, isAuthenticated, logout } = useAuth();

  const navItems = [
    { href: "/", label: "Overview", icon: Sliders },
    { href: "/invitations", label: "Staff & Invitations", icon: Users },
    { href: "/workforce", label: "Workforce", icon: BriefcaseBusiness },
    { href: "/academy", label: "Academy", icon: GraduationCap },
    { href: "/reports", label: "Operational Reports", icon: BarChart3 },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border-default bg-surface-raised/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-control bg-action-primary text-action-primary-foreground font-bold text-base shadow-xs group-hover:bg-action-primary-hover transition-colors">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-base font-bold tracking-tight text-text-primary">
                Kybern Admin
              </span>
              <span className="text-[10px] uppercase tracking-wider font-semibold text-action-primary">
                Platform Operations
              </span>
            </div>
          </Link>

          {/* Navigation */}
          {isAuthenticated && (
            <nav className="hidden md:flex items-center gap-1 pl-4 border-l border-border-default">
              {navItems.map((item) => {
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-2 px-3 py-1.5 rounded-control text-sm font-medium transition-colors",
                      isActive
                        ? "bg-surface-subtle text-text-primary font-semibold"
                        : "text-text-muted hover:text-text-primary hover:bg-surface-subtle/60",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        {/* Right side items */}
        <div className="flex items-center gap-3">
          <ThemeSwitcher size="sm" />

          {isAuthenticated ? (
            <div className="flex items-center gap-3 pl-3 border-l border-border-default">
              <div className="hidden sm:flex flex-col items-end text-xs">
                <span className="font-semibold text-text-primary">
                  {user?.email}
                </span>
                <span className="text-[10px] text-action-primary font-medium">
                  Signed-in account
                </span>
              </div>
              <Link href="/login?reauth=1" className="text-xs font-semibold text-action-primary">Switch account</Link>
              <button
                type="button"
                onClick={() => logout()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control text-xs font-semibold text-status-danger hover:bg-status-danger/10 transition-colors cursor-pointer"
                title="Log out of admin session"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center px-3.5 py-1.5 rounded-control text-xs font-semibold bg-action-primary text-action-primary-foreground hover:bg-action-primary-hover transition-colors"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
