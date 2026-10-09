import Link from "next/link";
import { Bell } from "lucide-react";
export default function NotificationsPage() {
  return (
    <div className="stack">
      <header className="pagehead">
        <div className="eyebrow">MY ACCOUNT</div>
        <h1>Your notifications.</h1>
        <p>Operational updates in one place.</p>
      </header>
      <section className="card empty">
        <span className="tileicon">
          <Bell />
        </span>
        <h2>Admin notifications aren’t available yet.</h2>
        <p>
          For now, check the overview and your operational workspaces for
          updates and items needing attention.
        </p>
        <Link className="btn primary" href="/">
          Go to overview
        </Link>
      </section>
    </div>
  );
}
