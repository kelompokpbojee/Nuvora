import Link from "next/link";

export function Logo({
  href = "/",
  compact = false,
}: {
  href?: string;
  compact?: boolean;
}) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2.5" aria-label="NUVORA — Beranda">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-navy shadow-sm transition group-hover:shadow-md">
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5 text-mint"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 17.5 9 12l3.5 3.5L20 7" />
          <path d="M15 7h5v5" />
        </svg>
      </span>
      {!compact && (
        <span className="text-lg font-extrabold tracking-tight text-navy">
          NUVORA
        </span>
      )}
    </Link>
  );
}
