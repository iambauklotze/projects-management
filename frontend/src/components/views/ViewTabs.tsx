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
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Visões do projeto">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={value === tab.id}
          className={`rounded-xl px-3.5 py-2 text-sm font-medium transition ${
            value === tab.id
              ? 'bg-[var(--color-accent)] text-white dark:text-[#06211e]'
              : 'border border-[var(--color-line)] bg-[var(--color-paper-raised)] text-[var(--color-ink)]'
          }`}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
