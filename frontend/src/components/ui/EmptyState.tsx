import type { ReactNode } from 'react'

export function EmptyState({ title, hint, action }: { title: string; hint: string; action?: ReactNode }) {
  return (
    <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-line)] px-6 py-10 text-center">
      <p className="heading text-sm font-medium">{title}</p>
      <p className="mt-1 text-[13px] text-[var(--color-muted)]">{hint}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  )
}
