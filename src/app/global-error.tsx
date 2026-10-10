"use client";
import "@/styles/globals.css";
export default function GlobalError({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center p-4">
        <section className="card pad max-w-lg" role="alert">
          <h1>We couldn’t open Admin</h1>
          <p className="small muted mt-4">
            Please try opening the application again.
          </p>
          <button className="btn primary mt-6" onClick={retry}>
            Try again
          </button>
        </section>
      </body>
    </html>
  );
}
