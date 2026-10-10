import Link from "next/link";
export default function NotFound() {
  return (
    <section className="card pad mx-auto max-w-xl">
      <p className="eyebrow">Page not found</p>
      <h1 className="mt-4">This workspace isn’t here</h1>
      <p className="small muted mt-4">
        Check the link or choose a workspace from the navigation.
      </p>
      <Link href="/" className="btn primary mt-6">
        Back to overview
      </Link>
    </section>
  );
}
