import type { ReactNode } from 'react'

type Tone = 'neutral' | 'accent' | 'amber' | 'rose' | 'indigo' | 'success'

const tones: Record<Tone, string> = {
  neutral: 'border-[var(--color-line)] text-[var(--color-muted)]',
  accent: 'border-[var(--color-ink)] text-[var(--color-ink)]',
  amber: 'border-[var(--color-amber)] text-[var(--color-amber)]',
  rose: 'border-[var(--color-rose)] text-[var(--color-rose)]',
  indigo: 'border-[var(--color-line)] text-[var(--color-ink)]',
  success: 'border-[var(--color-success)] text-[var(--color-success)]',
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-[2px] border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] ${tones[tone]}`}>
      {children}
    </span>
  )
}
