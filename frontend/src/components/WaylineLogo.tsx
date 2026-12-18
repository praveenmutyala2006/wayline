export function WaylineLogo({ className = 'size-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="32" height="32" rx="8" fill="var(--color-surface-2)" stroke="var(--color-line-strong)" />
      <path
        d="M9 7.5v5.5c0 2.8 3.5 3.8 7 6.2V25"
        stroke="var(--color-accent)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M23 7.5v5.5c0 2.8-3.5 3.8-7 6.2"
        stroke="var(--color-accent-2)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="16" cy="19.2" r="2.4" fill="var(--color-fg)" />
    </svg>
  );
}
