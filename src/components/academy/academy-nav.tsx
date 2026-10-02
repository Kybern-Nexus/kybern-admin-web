"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  GraduationCap,
  AlertTriangle,
  Award,
  Users2,
  BarChart3,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function AcademyNav() {
  const pathname = usePathname();

  const tabs = [
    {
      href: "/academy",
      label: "Cohorts & Courses",
      icon: GraduationCap,
      exact: true,
    },
    {
      href: "/academy/disciplinary",
      label: "Disciplinary & Risk",
      icon: AlertTriangle,
    },
    {
      href: "/academy/capstones",
      label: "Capstone Graduation",
      icon: Award,
    },
    {
      href: "/academy/alumni",
      label: "Alumni Directory",
      icon: Users2,
    },
    {
      href: "/reports",
      label: "Performance Reports",
      icon: BarChart3,
    },
  ];

  return (
    <div className="border-b border-border-default bg-surface-raised mb-6">
      <div className="flex items-center gap-1 overflow-x-auto py-2">
        {tabs.map((tab) => {
          const isActive = tab.exact
            ? pathname === tab.href || pathname.startsWith("/academy/cohorts")
            : pathname.startsWith(tab.href);
          const Icon = tab.icon;

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "inline-flex items-center gap-2 px-3.5 py-1.5 rounded-control text-xs sm:text-sm font-medium transition-colors whitespace-nowrap",
                isActive
                  ? "bg-action-primary text-action-primary-foreground font-semibold shadow-xs"
                  : "text-text-muted hover:text-text-primary hover:bg-surface-subtle"
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
