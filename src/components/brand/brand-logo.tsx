import Image from "next/image";

/** Approved Confluence identity; theme changes do not require client state. */
export function BrandLogo({
  inverse = false,
  width = 152,
  className = "",
}: {
  inverse?: boolean;
  width?: number;
  className?: string;
}) {
  const height = Math.round((width * 120) / 336);
  const name = "Kybern Nexus";
  if (inverse) {
    return (
      <Image
        src="/brand/nexus-compact-inverse.svg"
        alt={name}
        width={width}
        height={height}
        unoptimized
        className={`shrink-0 ${className}`}
      />
    );
  }
  return (
    <span className={`inline-flex shrink-0 items-center ${className}`}>
      <Image
        src="/brand/nexus-compact.svg"
        alt={name}
        width={width}
        height={height}
        unoptimized
        className="block dark:hidden"
      />
      <Image
        src="/brand/nexus-compact-inverse.svg"
        alt={name}
        width={width}
        height={height}
        unoptimized
        className="hidden dark:block"
      />
    </span>
  );
}
