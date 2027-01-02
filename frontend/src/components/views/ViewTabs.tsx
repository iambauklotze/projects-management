import type { ProjectView } from '../../api/types'

const tabs: Array<{ id: ProjectView; label: string }> = [
  { id: 'board', label: 'Quadro' },
  { id: 'list', label: 'Lista' },
  { id: 'timeline', label: 'Linha do tempo' },
  { id: 'calendar', label: 'Calendário' },
  { id: 'health', label: 'Saúde' },
  { id: 'risks', label: 'Riscos' },
  { id: 'retro', label: 'Retrospectiva' },
]

export function ViewTabs({
  value,
  onChange,
}: {
  value: ProjectView
  onChange: (view: ProjectView) => void
}) {
  return (
    <div className="flex flex-wrap gap-1 border-b border-[var(--color-line)]" role="tablist" aria-label="Visões do projeto">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={value === tab.id}
          className={`-mb-px border-b px-2.5 py-2 text-[11px] font-bold uppercase tracking-[0.14em] transition duration-150 ${
            value === tab.id
              ? 'border-[var(--color-accent)] text-[var(--color-ink)]'
              : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)]'
          }`}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
