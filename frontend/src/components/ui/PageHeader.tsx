import type { ReactNode } from 'react'

export function PageHeader({
  index,
  title,
  hint,
  action,
}: {
  index: string
  title: string
  hint?: string
  action?: ReactNode
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="kicker text-[var(--color-accent)]">{index}</p>
          <h1 className="heading mt-1 text-2xl">{title}</h1>
          {hint ? <p className="mt-2 max-w-2xl text-[13px] text-[var(--color-muted)]">{hint}</p> : null}
        </div>
        {action}
      </div>
      <div className="ruler" />
    </div>
  )
}
