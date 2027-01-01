import type { ReactNode } from 'react'

type Tone = 'neutral' | 'accent' | 'amber' | 'rose' | 'indigo'

const tones: Record<Tone, string> = {
  neutral: 'bg-[var(--color-line)] text-[var(--color-ink)]',
  accent: 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]',
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
  rose: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200',
  indigo: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200',
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  )
}
