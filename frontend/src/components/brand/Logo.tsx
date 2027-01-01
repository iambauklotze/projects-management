export function Logo({ compact = false, inverted = false }: { compact?: boolean; inverted?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill={inverted ? 'var(--color-accent-fg)' : 'var(--color-accent)'} />
        <path
          d="M8 22V10h3.2l5.2 7.4V10H20v12h-3.1L11.6 14.4V22H8Z"
          fill={inverted ? 'var(--color-accent)' : 'var(--color-accent-fg)'}
        />
        <circle cx="23.5" cy="11.5" r="2.2" fill={inverted ? 'var(--color-accent)' : 'var(--color-accent-soft)'} />
      </svg>
      {compact ? null : (
        <span className={`heading text-[15px] font-semibold ${inverted ? 'text-[var(--color-accent-fg)]' : ''}`}>Nexo</span>
      )}
    </span>
  )
}
