import type { ReactNode } from 'react'

type Tone = 'neutral' | 'accent' | 'amber' | 'rose' | 'indigo' | 'success'

const tones: Record<Tone, string> = {
  neutral: 'bg-[var(--color-line)] text-[var(--color-ink)]',
  accent: 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]',
  amber: 'bg-[var(--color-amber-soft)] text-[var(--color-amber)]',
  rose: 'bg-[var(--color-rose-soft)] text-[var(--color-rose)]',
  indigo: 'bg-[var(--color-accent-soft)] text-[var(--color-academic)]',
  success: 'bg-[var(--color-success-soft)] text-[var(--color-success)]',
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-[4px] px-1.5 py-0.5 text-[11px] font-medium ${tones[tone]}`}>
      {children}
    </span>
  )
}
