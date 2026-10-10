"use client";

import * as React from "react";

export type Theme = "light" | "dark" | "system";

interface ThemeContextType {
  theme: Theme;
  resolvedTheme: "light" | "dark";
  setTheme: (theme: Theme) => void;
}

const ThemeContext = React.createContext<ThemeContextType | undefined>(
  undefined,
);

const THEME_STORAGE_KEY = "kybern_admin_theme_preference";

export function ThemeScript() {
  const scriptSrc = `
    (function() {
      try {
        const storedTheme = localStorage.getItem("${THEME_STORAGE_KEY}");
        const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        const resolved = storedTheme === "dark" || (!storedTheme && systemDark) || (storedTheme === "system" && systemDark);
        if (resolved) {
          document.documentElement.classList.add("dark");
          document.documentElement.style.colorScheme = "dark";
        } else {
          document.documentElement.classList.remove("dark");
          document.documentElement.style.colorScheme = "light";
        }
      } catch (e) {}
    })();
  `;
  return <script dangerouslySetInnerHTML={{ __html: scriptSrc }} />;
}

function getStoredTheme(): Theme {
  if (typeof window === "undefined") return "system";
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY) as Theme | null;
    if (stored && ["light", "dark", "system"].includes(stored)) {
      return stored;
    }
  } catch {
    // Storage unavailable fallback
  }
  return "system";
}

function subscribeTheme(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("kybern-theme-change", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("kybern-theme-change", onChange);
  };
}
function subscribeSystemTheme(onChange: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}
const serverTheme = (): Theme => "system";
const serverLight = () => false;
const hydratedClient = () => true;
const subscribeHydration = () => () => {};
const systemDark = () =>
  window.matchMedia("(prefers-color-scheme: dark)").matches;

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const stored = React.useSyncExternalStore(
    subscribeTheme,
    getStoredTheme,
    serverTheme,
  );
  const dark = React.useSyncExternalStore(
    subscribeSystemTheme,
    systemDark,
    serverLight,
  );
  const hydrated = React.useSyncExternalStore(
    subscribeHydration,
    hydratedClient,
    serverLight,
  );
  const [fallback, setFallback] = React.useState<Theme | null>(null);
  const theme = fallback ?? stored;
  const resolvedTheme: "light" | "dark" =
    theme === "dark" || (theme === "system" && dark) ? "dark" : "light";
  React.useEffect(() => {
    if (!hydrated) return;
    document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
    document.documentElement.style.colorScheme = resolvedTheme;
  }, [resolvedTheme, hydrated]);
  const setTheme = React.useCallback((newTheme: Theme) => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, newTheme);
      setFallback(null);
      window.dispatchEvent(new Event("kybern-theme-change"));
    } catch {
      setFallback(newTheme);
    }
  }, []);
  const value = React.useMemo(
    () => ({ theme, resolvedTheme, setTheme }),
    [theme, resolvedTheme, setTheme],
  );
  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = React.useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
