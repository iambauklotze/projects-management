import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, ApiError } from '../api/client'
import type { HistoryEntry, Metrics, Paginated, Project, Task } from '../api/types'
import { KanbanBoard } from '../components/kanban/KanbanBoard'
import { TaskDrawer } from '../components/tasks/TaskDrawer'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Input } from '../components/ui/Input'
import { useProjectSocket } from '../hooks/useProjectSocket'
import { categoryLabel, formatDateTime, formatHours, statusLabel } from '../lib/labels'

export function ProjectPage() {
  const { projectId } = useParams()
  const id = Number(projectId)
  const [project, setProject] = useState<Project | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')
  const [live, setLive] = useState(false)

  const load = useCallback(async () => {
    if (!id) return
    const [projectData, taskData, metricsData, historyData] = await Promise.all([
      api<Project>(`/api/projects/${id}/`),
      api<Paginated<Task>>(`/api/tasks/?project=${id}`),
      api<Metrics>(`/api/projects/${id}/metrics/`),
      api<HistoryEntry[]>(`/api/projects/${id}/history/`),
    ])
    setProject(projectData)
    setTasks(taskData.results)
    setMetrics(metricsData)
    setHistory(historyData)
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

      <KanbanBoard columns={project.columns} tasks={tasks} onOpen={(task) => setSelectedId(task.id)} onMove={moveTask} />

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
