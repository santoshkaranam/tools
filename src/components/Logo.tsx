/** Inline SVG logo — no external image request, adapts to the theme. */
export function Logo({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="rgb(var(--neon-cyan))" />
          <stop offset="0.5" stopColor="rgb(var(--neon-violet))" />
          <stop offset="1" stopColor="rgb(var(--neon-pink))" />
        </linearGradient>
      </defs>
      <rect
        x="1.5"
        y="1.5"
        width="29"
        height="29"
        rx="8"
        fill="none"
        stroke="url(#logo-g)"
        strokeWidth="2.5"
      />
      <path
        d="M12 10l-5 6 5 6M20 10l5 6-5 6"
        fill="none"
        stroke="url(#logo-g)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
