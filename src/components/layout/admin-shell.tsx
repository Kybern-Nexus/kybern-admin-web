"use client";
import {
  WorkspaceGate,
  WorkspaceSwitcher,
} from "@/components/auth/workspace-access";
import { BrandLogo } from "@/components/brand/brand-logo";
import { useMobileNavigation } from "@/hooks/use-mobile-navigation";
import { X } from "lucide-react";
import { AccountName } from "@/components/account/account-name";

import { NotificationBell } from "./notification-bell";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Dialog } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/providers/theme-provider";
import {
  LayoutGrid,
  Users,
  Mail,
  BookOpen,
  BarChart3,
  FileText,
  Briefcase,
  Award,
  Shield,
  Layers,
  Video,
  Lock,
  Search,
  Moon,
  Sun,
  LogOut,
  ChevronRight,
  Menu,
} from "lucide-react";

export interface NavItem {
  id: string;
  href: string;
  label: string;
  badge?: string | number;
}

export interface NavGroup {
  id: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  items: NavItem[];
}

export const adminNavGroups: NavGroup[] = [
  {
    id: "staff",
    title: "Staff & access",
    icon: Users,
    items: [
      { id: "workforce", href: "/workforce", label: "Workforce directory" },
      { id: "invitations", href: "/invitations", label: "Staff invitations" },
    ],
  },
  {
    id: "academy",
    title: "Academy management",
    icon: BookOpen,
    items: [
      { id: "cohorts", href: "/academy", label: "Cohorts" },
      { id: "instructors", href: "/academy/instructors", label: "Instructors" },
      {
        id: "courses",
        href: "/academy/courses",
        label: "Courses & instructors",
      },
      {
        id: "curricula",
        href: "/academy/curricula",
        label: "Curriculum reviews",
      },
      { id: "delivery", href: "/academy/delivery", label: "Live sessions" },
      {
        id: "capstones",
        href: "/academy/capstones",
        label: "Capstone reviews",
      },
      { id: "alumni", href: "/academy/alumni", label: "Alumni directory" },
      { id: "conduct", href: "/academy/conduct", label: "Student conduct" },
    ],
  },
  {
    id: "consulting",
    title: "Consulting management",
    icon: Briefcase,
    items: [
      { id: "consulting", href: "/consulting", label: "Consulting leads" },
    ],
  },
  {
    id: "content",
    title: "Content management",
    icon: Layers,
    items: [
      { id: "profile", href: "/content/profile", label: "Public profile" },
      { id: "projects", href: "/content/projects", label: "Project portfolio" },
      { id: "blog", href: "/content/blog", label: "Blog publishing" },
      {
        id: "moderation",
        href: "/content/moderation",
        label: "Comment moderation",
      },
    ],
  },
  {
    id: "finance",
    title: "Billing & reports",
    icon: BarChart3,
    items: [
      { id: "payments", href: "/payments", label: "Manual payments" },
      { id: "reports", href: "/reports", label: "Operational reports" },
    ],
  },
  {
    id: "account",
    title: "My account",
    icon: Shield,
    items: [
      { id: "notifications", href: "/notifications", label: "Notifications" },
      { id: "account", href: "/account", label: "Profile & settings" },
    ],
  },
];

function routeMatches(pathname: string, href: string) {
  if (href === "/academy")
    return pathname === href || pathname.startsWith("/academy/cohorts/");
  return pathname === href || (href !== "/" && pathname.startsWith(href + "/"));
}

function readNavGroups() {
  try {
    return localStorage.getItem("kybern-admin-nav-groups-v1") || "{}";
  } catch {
    return "{}";
  }
}
const emptyNavGroups = () => "{}";
function subscribeNavGroups(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("kybern-nav-change", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("kybern-nav-change", onChange);
  };
}

function AdminShellContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    isAuthenticated,
    mustChangePassword,
    isLoading,
    sessionError,
    refetchUser,
    logout,
  } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();

  const [loggingOut, setLoggingOut] = React.useState(false);
  const [logoutError, setLogoutError] = React.useState("");
  async function signOut() {
    setLoggingOut(true);
    setLogoutError("");
    try {
      await logout();
      router.replace("/login");
    } catch {
      setLogoutError("Couldn’t sign out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  }

  // Mobile sidebar state
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const sidebarRef = React.useRef<HTMLElement>(null);
  const backgroundRef = React.useRef<HTMLDivElement>(null);
  useMobileNavigation(
    mobileOpen,
    () => setMobileOpen(false),
    sidebarRef,
    backgroundRef,
    680,
    `${pathname}:${isAuthenticated}`,
  );

  // Search modal state
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");

  // Read persisted preferences through React's external-store boundary.
  const savedGroups = React.useSyncExternalStore(
    subscribeNavGroups,
    readNavGroups,
    emptyNavGroups,
  );
  const [groupOverrides, setGroupOverrides] = React.useState<{
    path: string;
    values: Record<string, boolean>;
  }>({ path: pathname, values: {} });
  const expandedGroups: Record<string, boolean> = {
    staff: true,
    academy: true,
    consulting: false,
    content: false,
    finance: true,
    account: false,
  };
  try {
    const saved: unknown = JSON.parse(savedGroups);
    if (saved && typeof saved === "object") {
      for (const group of adminNavGroups) {
        const value = (saved as Record<string, unknown>)[group.id];
        if (typeof value === "boolean") expandedGroups[group.id] = value;
      }
    }
  } catch {
    /* Use defaults for invalid storage. */
  }
  for (const group of adminNavGroups) {
    if (group.items.some((item) => routeMatches(pathname, item.href)))
      expandedGroups[group.id] = true;
  }
  if (groupOverrides.path === pathname)
    Object.assign(expandedGroups, groupOverrides.values);

  // Handle ⌘K shortcut
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const toggleGroup = (groupId: string) => {
    const next = { ...expandedGroups, [groupId]: !expandedGroups[groupId] };
    setGroupOverrides({ path: pathname, values: next });
    try {
      localStorage.setItem("kybern-admin-nav-groups-v1", JSON.stringify(next));
      window.dispatchEvent(new Event("kybern-nav-change"));
    } catch {
      /* The preference still works for this page. */
    }
  };

  // Find active item info for breadcrumb
  let currentGroupTitle = "Workspace";
  let currentItemLabel = "Overview";

  if (pathname === "/") {
    currentGroupTitle = "Platform operations";
    currentItemLabel = "Overview";
  } else {
    for (const group of adminNavGroups) {
      for (const item of group.items) {
        if (routeMatches(pathname, item.href)) {
          currentGroupTitle = group.title;
          currentItemLabel = item.label;
          break;
        }
      }
    }
  }

  // Auth pages don't render the shell
  const isAuthPage =
    pathname.startsWith("/login") ||
    pathname.startsWith("/accept-invitation") ||
    pathname.startsWith("/accept-staff-invitation") ||
    pathname.startsWith("/first-login-password") ||
    [
      "/forgot-password",
      "/reset-password",
      "/password-setup",
      "/set-password",
      "/email-verification",
      "/verify-email",
    ].includes(pathname);

  // Redirect to login if unauthenticated on protected routes
  React.useEffect(() => {
    if (!isLoading && !sessionError && !isAuthenticated && !isAuthPage) {
      const redirectUrl =
        pathname === "/"
          ? "/login"
          : `/login?redirect=${encodeURIComponent(pathname)}`;
      router.replace(redirectUrl);
    }
  }, [isLoading, sessionError, isAuthenticated, isAuthPage, pathname, router]);

  React.useEffect(() => {
    if (!isLoading && isAuthenticated && mustChangePassword && !isAuthPage) {
      router.replace(
        `/first-login-password?redirect=${encodeURIComponent(pathname)}`,
      );
    }
  }, [
    isLoading,
    isAuthenticated,
    mustChangePassword,
    isAuthPage,
    pathname,
    router,
  ]);

  if (isAuthPage) {
    return <>{children}</>;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface-canvas flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
        <span className="mono text-xs text-muted">
          Checking administrator session...
        </span>
      </div>
    );
  }

  if (sessionError && !isAuthenticated) {
    return (
      <main id="main" className="session-recovery">
        <section className="card pad" role="alert">
          <h1>We couldn’t check your session.</h1>
          <p className="small muted mt-3 mb-6">
            Check your connection and try again.
          </p>
          <button className="btn primary" onClick={() => void refetchUser()}>
            Try again
          </button>
        </section>
      </main>
    );
  }

  if (!isAuthenticated || mustChangePassword) {
    return null;
  }

  // All searchable screens
  const allScreens: { label: string; href: string; group: string }[] = [
    { label: "Overview", href: "/", group: "Home" },
    ...adminNavGroups.flatMap((g) =>
      g.items.map((i) => ({ label: i.label, href: i.href, group: g.title })),
    ),
  ];

  const filteredScreens = allScreens.filter(
    (s) =>
      s.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.group.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.href.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <>
      {/* Mobile backdrop shade */}
      <div
        id="navshade"
        className={`navshade ${mobileOpen ? "open" : ""}`}
        onClick={() => setMobileOpen(false)}
        aria-hidden="true"
      />

      {/* Sidebar */}
      <aside
        id="sidebar"
        ref={sidebarRef}
        tabIndex={-1}
        className={`sidebar ${mobileOpen ? "open" : ""}`}
        aria-label="Admin sidebar"
      >
        {/* Brand */}
        <Link href="/" className="brand" onClick={() => setMobileOpen(false)}>
          <BrandLogo />
        </Link>

        <button
          className="iconbtn mobileonly mobile-nav-close"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        >
          <X className="w-4 h-4" />
        </button>
        {/* Workspace selector / context */}
        <div className="workspace row">
          <span className="tileicon">
            <Layers className="w-4 h-4" />
          </span>
          <div>
            <b>Platform operations</b>
            <div className="muted text-[10px] mt-0.5">Kybern Nexus</div>
          </div>
          <span className="grow" />
          <Lock className="w-3.5 h-3.5 text-muted" />
        </div>

        {/* Navigation scroll container */}
        <div className="sidebar-scroll">
          {/* Home / Overview link */}
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className={`nav nav-home ${pathname === "/" ? "active" : ""}`}
            aria-current={pathname === "/" ? "page" : undefined}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>Overview</span>
          </Link>

          {/* Grouped navigation */}
          {adminNavGroups.map((group) => {
            const isExpanded = !!expandedGroups[group.id];
            const hasActiveChild = group.items.some((item) =>
              routeMatches(pathname, item.href),
            );
            const Icon = group.icon;

            return (
              <div key={group.id} className="nav-section">
                <button
                  type="button"
                  id={`nav-toggle-${group.id}`}
                  className={`nav-toggle ${hasActiveChild ? "group-active" : ""}`}
                  aria-expanded={isExpanded}
                  aria-controls={`nav-panel-${group.id}`}
                  onClick={() => toggleGroup(group.id)}
                >
                  <Icon className="w-4 h-4" />
                  <span className="group-name">{group.title}</span>
                  {hasActiveChild && !isExpanded && (
                    <span className="current-dot" />
                  )}
                  <span className="group-caret">
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </button>

                <div
                  id={`nav-panel-${group.id}`}
                  className="nav-children"
                  hidden={!isExpanded}
                >
                  {group.items.map((item) => {
                    const isActive = routeMatches(pathname, item.href);

                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={`nav-child ${isActive ? "active font-semibold" : ""}`}
                        aria-current={isActive ? "page" : undefined}
                      >
                        <span className="truncate">{item.label}</span>
                        {item.badge && (
                          <span className="count ml-auto">{item.badge}</span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="sidebottom">
          <WorkspaceSwitcher current="admin" />
          <Link
            href="/account"
            className="row account-entry"
            onClick={() => setMobileOpen(false)}
            aria-label="Open profile and settings"
          >
            <span className="avatar">
              {user?.email.slice(0, 2).toUpperCase() || "KY"}
            </span>
            <div className="grow min-w-0">
              <b className="text-xs truncate block">
                <AccountName fallback={user?.email ?? ""} />
              </b>
              <p className="muted text-[10px]">Profile & settings</p>
            </div>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </aside>

      {/* Main shell container */}
      <div ref={backgroundRef} className="shell">
        {/* Topbar */}
        <header className="topbar">
          <div className="row crumb">
            <button
              type="button"
              className="iconbtn mobileonly"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              aria-expanded={mobileOpen}
              aria-controls="sidebar"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="muted hidden sm:inline">{currentGroupTitle}</span>
            <ChevronRight className="w-3 h-3 text-muted hidden sm:inline" />
            <b id="crumb">{currentItemLabel}</b>
            <span className="previewchip hidden md:inline-flex">
              Platform operations
            </span>
          </div>

          <div className="topactions">
            <NotificationBell />
            <button
              type="button"
              className="btn searchbtn"
              onClick={() => setSearchOpen(true)}
            >
              <Search className="w-3.5 h-3.5" />
              <span>Find a screen</span>
              <span className="key">⌘ K</span>
            </button>

            <button
              type="button"
              className="iconbtn"
              id="themebtn"
              onClick={() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
              }
              aria-label={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`}
              title="Toggle theme"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              className="btn"
              type="button"
              disabled={loggingOut}
              onClick={signOut}
              aria-label="Sign out of admin workspace"
            >
              <LogOut className="w-4 h-4" />
              <span className="logout-label">
                {loggingOut ? "Signing out…" : "Sign out"}
              </span>
            </button>
          </div>
        </header>

        {/* Main Content Area */}
        <main id="main" tabIndex={-1}>
          {logoutError && (
            <p className="notice" role="alert">
              {logoutError}
            </p>
          )}
          {children}
        </main>
      </div>

      <Dialog
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Find a workspace"
      >
        <label className="formfield">
          Search navigation
          <input
            autoFocus
            type="search"
            placeholder="Search screens or operations…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </label>
        <div className="max-h-80 overflow-y-auto">
          {filteredScreens.length === 0 ? (
            <p className="small muted" role="status">
              No matching screens found.
            </p>
          ) : (
            filteredScreens.map((screen) => (
              <Link
                key={screen.href}
                href={screen.href}
                className="screenlink"
                onClick={() => {
                  setSearchOpen(false);
                  setMobileOpen(false);
                  setSearchQuery("");
                }}
              >
                <span>
                  <strong>{screen.label}</strong>
                  <small className="block muted">{screen.group}</small>
                </span>
                <ChevronRight />
              </Link>
            ))
          )}
        </div>
      </Dialog>
    </>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const publicPage = [
    "/login",
    "/accept-invitation",
    "/accept-staff-invitation",
    "/first-login-password",
    "/forgot-password",
    "/reset-password",
    "/password-setup",
    "/set-password",
    "/email-verification",
    "/verify-email",
  ].some((route) => path === route || path.startsWith(route + "/"));
  if (publicPage) return <AdminShellContent>{children}</AdminShellContent>;
  return (
    <WorkspaceGate workspace="admin">
      <AdminShellContent>{children}</AdminShellContent>
    </WorkspaceGate>
  );
}
