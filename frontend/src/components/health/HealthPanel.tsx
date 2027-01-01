import type { ProjectHealth } from '../../api/types'
import { formatDate } from '../../lib/dates'
import { formatDuration } from '../../lib/labels'
import { confidenceLabel, healthLabel, healthTone } from '../../lib/health'
import { Badge } from '../ui/Badge'
import { Card } from '../ui/Card'

export function HealthPanel({ health }: { health: ProjectHealth }) {
  const maxThroughput = Math.max(1, ...health.throughput_weeks.map((week) => week.completed))

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="heading text-lg font-semibold">Saúde do projeto</h2>
          <Badge tone={healthTone(health.status)}>{healthLabel[health.status]}</Badge>
          <span className="cursor-help text-sm text-[var(--color-muted)] underline decoration-dotted" title={health.rule}>
            Como a saúde é calculada
          </span>
        </div>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          Progresso {health.progress_percent}% · lead time{' '}
          <span title={formatDuration(health.metrics.lead_time_hours).hint}>{formatDuration(health.metrics.lead_time_hours).text}</span>
          {' · '}cycle time{' '}
          <span title={formatDuration(health.metrics.cycle_time_hours).hint}>{formatDuration(health.metrics.cycle_time_hours).text}</span>
        </p>
        {health.reasons.length ? (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
            {health.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-[var(--color-muted)]">Nenhum sinal de risco nos dados atuais.</p>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <h3 className="mb-3 font-medium">Throughput por semana</h3>
          <div className="flex h-28 items-end gap-2">
            {health.throughput_weeks.map((week) => (
              <div key={week.week_start} className="flex flex-1 flex-col items-center gap-1">
                <div
                  className="w-full rounded-t-md bg-[var(--color-accent)]"
                  style={{ height: `${(week.completed / maxThroughput) * 100}%`, minHeight: week.completed ? 8 : 2 }}
                  title={`${week.week_start}: ${week.completed}`}
                />
                <span className="text-[10px] text-[var(--color-muted)]">{week.completed}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-4">
          <h3 className="mb-3 font-medium">Gargalos</h3>
          {health.bottlenecks.over_wip_columns.length === 0 && health.bottlenecks.oldest_in_progress.length === 0 ? (
            <p className="text-sm text-[var(--color-muted)]">Nenhum gargalo visível.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {health.bottlenecks.over_wip_columns.map((column) => (
                <li key={column.id}>
                  {column.name}: {column.count}/{column.wip_limit} acima do WIP
                </li>
              ))}
              {health.bottlenecks.oldest_in_progress.map((task) => (
                <li key={task.id}>
                  Mais antiga em andamento: {task.title} ({task.column})
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <ListCard title="Atrasadas" items={health.overdue_tasks.map((item) => `${item.title} · ${formatDate(item.due_date)}`)} />
        <ListCard
          title="Bloqueadas e conflitos"
          items={[
            ...health.blocked_tasks.map((item) => `${item.title} · bloqueada`),
            ...health.dependency_conflicts.map((item) => `${item.title} · conflito`),
          ]}
        />
        <ListCard title="Próximos prazos" items={health.upcoming_deadlines.map((item) => `${item.title} · ${formatDate(item.due_date)}`)} />
      </div>

      <Card className="p-4">
        <h3 className="mb-3 font-medium">Marcos e resultados-chave</h3>
        <ul className="space-y-2 text-sm">
          {health.milestones.map((item) => (
            <li key={`m-${item.id}`}>
              {item.title} · {item.completed ? 'concluído' : item.slipped ? 'atrasado' : item.due_date ? formatDate(item.due_date) : 'sem prazo'}
            </li>
          ))}
          {health.key_results.map((item) => (
            <li key={`k-${item.id}`}>
              {item.title} · {item.progress_percent}% · {confidenceLabel[item.confidence]}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

function ListCard({ title, items }: { title: string; items: string[] }) {
  return (
    <Card className="p-4">
      <h3 className="mb-3 font-medium">{title}</h3>
      {items.length === 0 ? (
        <p className="text-sm text-[var(--color-muted)]">Nada por aqui.</p>
      ) : (
        <ul className="space-y-1 text-sm">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </Card>
  )
}
