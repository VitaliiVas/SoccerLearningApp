import Link from "next/link";

/** PitchIQ wordmark with a chalk centre-circle mark. */
export default function Wordmark() {
  return (
    <Link
      href="/"
      className="flex items-center gap-2.5 rounded-md text-[1.375rem] font-extrabold tracking-[-0.02em] text-chalk"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 28 28"
        className="size-7 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.25"
      >
        <rect x="1.5" y="4.5" width="25" height="19" rx="2" className="text-chalk/45" stroke="currentColor" />
        <line x1="14" y1="4.5" x2="14" y2="23.5" className="text-chalk/45" stroke="currentColor" />
        <circle cx="14" cy="14" r="5" className="text-turf" stroke="currentColor" />
        <circle cx="14" cy="14" r="1.6" fill="var(--color-flood)" stroke="none" />
      </svg>
      <span>
        Pitch<span className="text-turf">IQ</span>
      </span>
    </Link>
  );
}
