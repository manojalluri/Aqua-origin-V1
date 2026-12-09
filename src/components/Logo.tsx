export function Logo({ size = 36, tagline }: { size?: number; tagline?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      {/* Replace public/icon.svg with the company logo when it is ready. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" width={size} height={size} />
      <span className="leading-none">
        <span className="block text-lg font-extrabold tracking-tight">
          <span className="text-flame">Aqua</span> <span className="text-ocean">Origin</span>
        </span>
        {tagline && <span className="mt-1 block text-[0.62rem] font-bold uppercase tracking-[0.22em] text-muted">Price · Sell · Track</span>}
      </span>
    </span>
  );
}

/** The droplet mark from the design. */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="shrink-0">
      <path d="M32 3c13 16 22 27 22 38a22 22 0 0 1-44 0C10 30 19 19 32 3Z" fill="#0c7c8c" />
      <path d="M12 38c6-5 13-5 20 0s14 5 20 0" fill="none" stroke="#ff6b45" strokeWidth="7" strokeLinecap="round" />
      <path d="M17 50c5-3 10-3 15 0s10 3 15 0" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
