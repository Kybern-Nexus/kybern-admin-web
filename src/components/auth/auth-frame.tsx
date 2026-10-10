"use client";
import Link from "next/link";
import { type ReactNode, useId, useState } from "react";
import {
  BookOpen,
  Briefcase,
  Eye,
  EyeOff,
  Lock,
  Moon,
  Sun,
  Users,
} from "lucide-react";
import { useTheme } from "@/providers/theme-provider";

export function AuthFrame({
  title,
  description,
  children,
  staff = false,
}: {
  title: string;
  description: string;
  children: ReactNode;
  staff?: boolean;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <div className="auth-layout">
      <header className="auth-header">
        <Link href="/login" className="brand">
          <span className="brandmark">k</span>
          <span>
            <b>kybern</b>
            <small>{staff ? "STAFF ONBOARDING" : "ADMIN WORKSPACE"}</small>
          </span>
        </Link>
        <button
          className="iconbtn"
          aria-label={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`}
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        >
          {resolvedTheme === "dark" ? <Sun /> : <Moon />}
        </button>
      </header>
      <main id="main" className="auth-frame" tabIndex={-1}>
        <aside className="auth-story">
          <span className="eyebrow">THE PEOPLE BEHIND KYBERN</span>
          <h1>
            A thoughtful space
            <br />
            to run things well.
          </h1>
          <p>
            {staff
              ? "Join the people who move Kybern forward. Set up your account, then your administrator will arrange the application access you need."
              : "Manage the people, programmes, and work that move Kybern forward."}
          </p>
          <div className="auth-flourish">
            <span className="eyebrow">ONE CONNECTED WORKSPACE</span>
            <div className="auth-diagram">
              <Users />
              <span />
              <BookOpen />
              <span />
              <Briefcase />
            </div>
            <p>People. Learning. Operations.</p>
          </div>
        </aside>
        <section className="auth-panel">
          <div className="card auth-card">
            <span className="tileicon">
              <Lock />
            </span>
            <h2>{title}</h2>
            <p className="intro">{description}</p>
            {children}
          </div>
          <p className="auth-bottom">
            Kybern Nexus · {staff ? "Staff onboarding" : "Admin Portal"}
          </p>
        </section>
      </main>
    </div>
  );
}
export function PasswordField({
  label,
  value,
  onChange,
  disabled = false,
  current = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  current?: boolean;
}) {
  const id = useId();
  const [reveal, setReveal] = useState(false);
  return (
    <div className="formfield">
      <label htmlFor={id}>{label}</label>
      <div className="auth-password">
        <input
          id={id}
          type={reveal ? "text" : "password"}
          autoComplete={current ? "current-password" : "new-password"}
          required
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="iconbtn"
          disabled={disabled}
          aria-label={`${reveal ? "Hide" : "Show"} ${label.toLowerCase()}`}
          aria-pressed={reveal}
          onClick={() => setReveal(!reveal)}
        >
          {reveal ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </div>
  );
}
