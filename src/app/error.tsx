"use client";
import Link from "next/link";
export default function PageError({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <section className="card pad mx-auto max-w-2xl" role="alert">
      <h1>This workspace couldn’t load</h1>
      <p className="small muted mt-4">
        Try opening it again. Your saved changes have not been removed.
      </p>
      <div className="row wrap mt-6">
        <button className="btn primary" onClick={retry}>
          Try again
        </button>
        <Link href="/" className="btn">
          Back to overview
        </Link>
      </div>
    </section>
  );
}
