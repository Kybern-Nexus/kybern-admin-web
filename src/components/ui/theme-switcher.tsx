"use client";

import * as React from "react";
import { Sun, Moon, Laptop } from "lucide-react";
import { useTheme, Theme } from "@/providers/theme-provider";
import { cn } from "@/lib/utils";

interface ThemeSwitcherProps {
  className?: string;
  size?: "sm" | "md";
}

const emptySubscribe = () => () => {};

function useMounted() {
  return React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

export function ThemeSwitcher({ className, size = "sm" }: ThemeSwitcherProps) {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();

  const options: { value: Theme; label: string; icon: React.ReactNode }[] = [
    {
      value: "light",
      label: "Light",
      icon: <Sun className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    {
      value: "dark",
      label: "Dark",
      icon: <Moon className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    {
      value: "system",
      label: "System",
      icon: <Laptop className="h-3.5 w-3.5" aria-hidden="true" />,
    },
  ];

  return (
    <div
      role="radiogroup"
      aria-label="Theme selection"
      className={cn(
        "inline-flex items-center rounded-control bg-surface-subtle p-0.5 border border-border-default",
        className
      )}
    >
      {options.map((opt) => {
        const isSelected = mounted ? theme === opt.value : opt.value === "system";
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => setTheme(opt.value)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[calc(var(--radius-control)-2px)] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-focus-ring focus:outline-none cursor-pointer",
              size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm",
              isSelected
                ? "bg-surface-raised text-text-primary shadow-xs font-semibold"
                : "text-text-muted hover:text-text-secondary"
            )}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
