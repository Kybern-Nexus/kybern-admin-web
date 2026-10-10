export function ReportTimestamp({ generatedAt }: { generatedAt?: string }) {
  if (!generatedAt) return null;
  return (
    <p className="small muted">
      Snapshot ·{" "}
      <time dateTime={generatedAt}>
        {new Intl.DateTimeFormat("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Africa/Lagos",
        }).format(new Date(generatedAt))}
      </time>{" "}
      WAT
    </p>
  );
}

export function ReportPagination({
  offset,
  count,
  total,
  limit,
  busy = false,
  onChange,
}: {
  offset: number;
  count: number;
  total: number;
  limit: number;
  busy?: boolean;
  onChange: (offset: number) => void;
}) {
  return (
    <nav className="tablefooter" aria-label="Report pagination">
      <span role="status">
        {count
          ? `${offset + 1}–${offset + count} of ${total}`
          : `0 shown · ${total} total`}
      </span>
      <div className="row">
        <button
          className="btn"
          disabled={offset === 0 || busy}
          onClick={() => onChange(Math.max(0, offset - limit))}
        >
          Previous
        </button>
        <button
          className="btn"
          disabled={offset + limit >= total || busy}
          onClick={() => onChange(offset + limit)}
        >
          Next
        </button>
      </div>
    </nav>
  );
}
