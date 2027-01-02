import { APP_NAME } from '../../lib/brand'

export function Logo({ compact = false }: { compact?: boolean; inverted?: boolean }) {
  return (
    <span className="heading text-[15px] tracking-[0.22em] text-[var(--color-ink)]">
      {compact ? APP_NAME.slice(0, 1) : APP_NAME}
    </span>
  )
}
