import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, ApiError } from '../api/client'
import type { HistoryEntry, Metrics, Milestone, Objective, Paginated, Project, ProjectHealth, ProjectView, Task } from '../api/types'
import { KanbanBoard } from '../components/kanban/KanbanBoard'
import { TaskDrawer } from '../components/tasks/TaskDrawer'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Input } from '../components/ui/Input'
import { HealthPanel } from '../components/health/HealthPanel'
import { ProgressRing } from '../components/ui/ProgressRing'
import { CalendarView } from '../components/views/CalendarView'
import { TaskListView } from '../components/views/TaskListView'
import { TimelineView } from '../components/views/TimelineView'
import { ViewTabs } from '../components/views/ViewTabs'
import { useProjectSocket } from '../hooks/useProjectSocket'
import { categoryLabel, formatDateTime, formatHours, statusLabel } from '../lib/labels'
import { readProjectView, writeProjectView } from '../lib/viewPrefs'

export function ProjectPage() {
  const { projectId } = useParams()
  const id = Number(projectId)
  const [project, setProject] = useState<Project | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [milestones, setMilestones] = useState<Milestone[]>([])
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [health, setHealth] = useState<ProjectHealth | null>(null)
  const [objectives, setObjectives] = useState<Objective[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')
  const [live, setLive] = useState(false)
  const [view, setView] = useState<ProjectView>(() => (id ? readProjectView(id) : 'board'))

  const load = useCallback(async () => {
    if (!id) return
    const [projectData, taskData, milestoneData, metricsData, historyData, healthData, objectiveData] = await Promise.all([
      api<Project>(`/api/projects/${id}/`),
      api<Paginated<Task>>(`/api/tasks/?project=${id}&page_size=200`),
      api<Paginated<Milestone>>(`/api/milestones/?project=${id}&page_size=100`),
      api<Metrics>(`/api/projects/${id}/metrics/`),
      api<HistoryEntry[]>(`/api/projects/${id}/history/`),
      api<ProjectHealth>(`/api/projects/${id}/health/`),
      api<Paginated<Objective>>('/api/objectives/?page_size=100'),
    ])
    setProject(projectData)
    setTasks(taskData.results)
    setMilestones(milestoneData.results)
    setMetrics(metricsData)
    setHistory(historyData)
    setHealth(healthData)
    setObjectives(objectiveData.results.filter((item) => item.project_ids.includes(id)))
  }, [id])

  useEffect(() => {
    if (id) setView(readProjectView(id))
  }, [id])

  useEffect(() => {
    void load().catch(() => setError('Não foi possível abrir o projeto.'))
  }, [load])

  useProjectSocket(id || null, (message) => {
    if (message.event === 'connected') {
      setLive(true)
      return
    }
    void load()
  })

  const selected = tasks.find((task) => task.id === selectedId) ?? null

  async function createTask(event: FormEvent) {
    event.preventDefault()
    if (!project || !title.trim()) return
    const todo = project.columns.find((column) => column.slug === 'todo') ?? project.columns[0]
    setError('')
    try {
      await api('/api/tasks/', {
        method: 'POST',
        body: JSON.stringify({
          project: project.id,
          column: todo.id,
          title: title.trim(),
          owner: project.owner,
        }),
      })
      setTitle('')
      await load()
    } catch {
      setError('Não foi possível criar a tarefa.')
    }
  }

  async function patchTask(taskId: number, data: Record<string, unknown>) {
    setError('')
    try {
      await api(`/api/tasks/${taskId}/`, { method: 'PATCH', body: JSON.stringify(data) })
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível atualizar a tarefa.')
    }
  }

  async function reorderTasks(orderedIds: number[]) {
    if (!project) return
    await api('/api/tasks/reorder/', {
      method: 'POST',
      body: JSON.stringify({ project: project.id, ordered_ids: orderedIds }),
    })
    await load()
  }

  function changeView(next: ProjectView) {
    setView(next)
    if (id) writeProjectView(id, next)
  }

  async function moveTask(taskId: number, columnId: number, position: number) {
    setError('')
    try {
      await api(`/api/tasks/${taskId}/move/`, {
        method: 'POST',
        body: JSON.stringify({ column: columnId, position }),
      })
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível mover a tarefa.')
    }
  }

  if (!project) {
    return <p className="text-[var(--color-muted)]">{error || 'Carregando projeto…'}</p>
  }

  return (
    <div className="animate-rise space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Link to="/" className="text-sm text-[var(--color-accent)]">
            ← Projetos
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-semibold tracking-tight">{project.name}</h1>
            <Badge tone="accent">{categoryLabel[project.category]}</Badge>
            <Badge>{statusLabel[project.status]}</Badge>
            <Badge tone={live ? 'accent' : 'neutral'}>{live ? 'Ao vivo' : 'Conectando…'}</Badge>
          </div>
          <p className="mt-2 max-w-2xl text-[var(--color-muted)]">{project.description || 'Sem descrição.'}</p>
        </div>
        <form className="flex w-full max-w-md gap-2" onSubmit={(event) => void createTask(event)}>
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Nova tarefa"
            aria-label="Nova tarefa"
          />
          <Button type="submit">Adicionar</Button>
        </form>
      </div>

      {error ? <p className="text-sm text-[var(--color-rose)]">{error}</p> : null}

      {metrics ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <Metric label="Progresso" value={`${metrics.progress_percent}%`} />
          <Metric label="Lead time" value={formatHours(metrics.lead_time_hours)} />
          <Metric label="Cycle time" value={formatHours(metrics.cycle_time_hours)} />
          <Metric label="Throughput 14d" value={String(metrics.throughput_14d)} />
          <Metric label="Bloqueadas" value={String(metrics.blocked_tasks)} />
        </div>
      ) : null}

      <ViewTabs value={view} onChange={changeView} />

      {view === 'board' ? (
        <KanbanBoard columns={project.columns} tasks={tasks} onOpen={(task) => setSelectedId(task.id)} onMove={moveTask} />
      ) : null}
      {view === 'list' ? (
        <TaskListView
          tasks={tasks}
          columns={project.columns}
          members={project.members ?? []}
          onOpen={(task) => setSelectedId(task.id)}
          onPatch={(taskId, data) => patchTask(taskId, data)}
          onReorder={reorderTasks}
        />
      ) : null}
      {view === 'timeline' ? (
        <TimelineView
          tasks={tasks}
          milestones={milestones}
          onOpen={(task) => setSelectedId(task.id)}
          onReschedule={(taskId, start, due) => patchTask(taskId, { start_date: start, due_date: due })}
        />
      ) : null}
      {view === 'health' && health ? <HealthPanel health={health} /> : null}
      {objectives.length ? (
        <Card className="p-5">
          <h2 className="mb-3 font-semibold">Metas</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {objectives.map((objective) => (
              <div key={objective.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-line)] p-3">
                <div>
                  <p className="font-medium">{objective.title}</p>
                  <p className="text-xs text-[var(--color-muted)]">{objective.key_results.length} resultado(s)-chave</p>
                </div>
                <ProgressRing value={objective.progress_percent} />
              </div>
            ))}
          </div>
        </Card>
      ) : null}
      {view === 'calendar' ? (
        <CalendarView
          tasks={tasks}
          milestones={milestones}
          onOpenTask={(task) => setSelectedId(task.id)}
          onMoveDue={(taskId, due) => patchTask(taskId, { due_date: due })}
        />
      ) : null}

      <Card className="p-5">
        <h2 className="mb-3 font-semibold">Histórico</h2>
        {history.length === 0 ? (
          <p className="text-sm text-[var(--color-muted)]">Ainda não há eventos registrados.</p>
        ) : (
          <ol className="space-y-3">
            {history.slice(0, 12).map((entry) => (
              <li key={`${entry.entity}-${entry.id}`} className="flex flex-col gap-0.5 text-sm sm:flex-row sm:justify-between">
                <span>
                  {entry.history_user ? `${entry.history_user} ` : ''}
                  {entry.summary}
                </span>
                <span className="text-[var(--color-muted)]">{formatDateTime(entry.history_date)}</span>
              </li>
            ))}
          </ol>
        )}
      </Card>

      {selected ? (
        <TaskDrawer
          task={selected}
          tasks={tasks}
          onClose={() => setSelectedId(null)}
          onChanged={async () => {
            await load()
          }}
        />
      ) : null}
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs uppercase tracking-wide text-[var(--color-muted)]">{label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
    </Card>
  )
}
