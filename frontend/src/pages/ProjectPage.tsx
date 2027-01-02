import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api, ApiError } from '../api/client'
import type { Cycle, HistoryEntry, Metrics, Milestone, Objective, Paginated, Project, ProjectHealth, ProjectView, Retrospective, Risk, Task } from '../api/types'
import { KanbanBoard } from '../components/kanban/KanbanBoard'
import { TaskDrawer } from '../components/tasks/TaskDrawer'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { DatePicker } from '../components/ui/DatePicker'
import { Input } from '../components/ui/Input'
import { PageSkeleton } from '../components/ui/Skeleton'
import { useToast } from '../components/ui/useToast'
import { RetroPanel } from '../components/retro/RetroPanel'
import { RiskBoard } from '../components/risks/RiskBoard'
import { HealthPanel } from '../components/health/HealthPanel'
import { ProgressRing } from '../components/ui/ProgressRing'
import { TickProgress } from '../components/ui/TickProgress'
import { CalendarView } from '../components/views/CalendarView'
import { TaskListView } from '../components/views/TaskListView'
import { TimelineView } from '../components/views/TimelineView'
import { ViewTabs } from '../components/views/ViewTabs'
import { useProjectSocket } from '../hooks/useProjectSocket'
import { categoryLabel, formatDateTime, formatDuration, statusLabel } from '../lib/labels'
import { Select } from '../components/ui/Input'
import { readProjectView, writeProjectView } from '../lib/viewPrefs'

export function ProjectPage() {
  const { projectId } = useParams()
  const [params, setParams] = useSearchParams()
  const id = Number(projectId)
  const [project, setProject] = useState<Project | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [milestones, setMilestones] = useState<Milestone[]>([])
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [health, setHealth] = useState<ProjectHealth | null>(null)
  const [objectives, setObjectives] = useState<Objective[]>([])
  const [risks, setRisks] = useState<Risk[]>([])
  const [cycles, setCycles] = useState<Cycle[]>([])
  const [retros, setRetros] = useState<Retrospective[]>([])
  const [facts, setFacts] = useState<Retrospective['evidence'] | null>(null)
  const [cycleFilter, setCycleFilter] = useState('')
  const [carryOver, setCarryOver] = useState<Array<{ id: number; title: string }>>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  const [titleFocused, setTitleFocused] = useState(false)
  const [error, setError] = useState('')
  const [live, setLive] = useState(false)
  const [view, setView] = useState<ProjectView>(() => (id ? readProjectView(id) : 'board'))
  const [loading, setLoading] = useState(true)
  const titleRef = useRef<HTMLInputElement>(null)
  const toast = useToast()

  const load = useCallback(async () => {
    if (!id) return
    const [projectData, taskData, milestoneData, metricsData, historyData, healthData, objectiveData, riskData, cycleData, retroData, factData] = await Promise.all([
      api<Project>(`/api/projects/${id}/`),
      api<Paginated<Task>>(`/api/tasks/?project=${id}&page_size=200`),
      api<Paginated<Milestone>>(`/api/milestones/?project=${id}&page_size=100`),
      api<Metrics>(`/api/projects/${id}/metrics/`),
      api<HistoryEntry[]>(`/api/projects/${id}/history/`),
      api<ProjectHealth>(`/api/projects/${id}/health/`),
      api<Paginated<Objective>>('/api/objectives/?page_size=100'),
      api<Paginated<Risk>>(`/api/risks/?project=${id}&page_size=100`),
      api<Paginated<Cycle>>(`/api/cycles/?project=${id}&page_size=50`),
      api<Paginated<Retrospective>>(`/api/retrospectives/?project=${id}&page_size=50`),
      api<Retrospective['evidence']>(`/api/projects/${id}/retro-facts/`),
    ])
    setProject(projectData)
    setTasks(taskData.results)
    setMilestones(milestoneData.results)
    setMetrics(metricsData)
    setHistory(historyData)
    setHealth(healthData)
    setObjectives(objectiveData.results.filter((item) => item.project_ids.includes(id)))
    setRisks(riskData.results)
    setCycles(cycleData.results)
    setRetros(retroData.results)
    setFacts(factData)
    setLoading(false)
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

  useEffect(() => {
    const raw = params.get('tarefa')
    if (!raw) return
    const taskId = Number(raw)
    if (tasks.some((task) => task.id === taskId)) setSelectedId(taskId)
  }, [params, tasks])

  function closeTask() {
    setSelectedId(null)
    if (!params.has('tarefa')) return
    const next = new URLSearchParams(params)
    next.delete('tarefa')
    setParams(next, { replace: true })
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement
      if (event.key.toLowerCase() === 'c' && !event.metaKey && !event.ctrlKey && !['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
        event.preventDefault()
        titleRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  async function createTask(event: FormEvent) {
    event.preventDefault()
    if (!project || !title.trim()) return
    const todo = project.columns.find((column) => column.slug === 'todo') ?? project.columns[0]
    const optimistic: Task = {
      id: -Date.now(),
      project: project.id,
      column: todo.id,
      title: title.trim(),
      description: '',
      priority: 'medium',
      owner: project.owner,
      owner_detail: { id: project.owner, username: '', first_name: '' },
      start_date: null,
      due_date: null,
      position: 0,
      rank: 0,
      cycle: cycleFilter ? Number(cycleFilter) : null,
      milestone: null,
      milestone_title: null,
      started_at: null,
      completed_at: null,
      blocked_by_ids: [],
      is_blocked: false,
      has_schedule_conflict: false,
      project_name: project.name,
      project_category: project.category,
      column_name: todo.name,
      checklist_items: [],
      checklist_progress: { done: 0, total: 0 },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    setTasks((current) => [...current, optimistic])
    setTitle('')
    setError('')
    try {
      await api('/api/tasks/', {
        method: 'POST',
        body: JSON.stringify({
          project: project.id,
          column: todo.id,
          title: optimistic.title,
          owner: project.owner,
          cycle: optimistic.cycle,
        }),
      })
      await load()
    } catch {
      setTasks((current) => current.filter((task) => task.id !== optimistic.id))
      setError('Não foi possível criar a tarefa.')
    }
  }

  async function patchTask(taskId: number, data: Record<string, unknown>) {
    setError('')
    setTasks((current) => current.map((task) => (task.id === taskId ? { ...task, ...data } as Task : task)))
    try {
      await api(`/api/tasks/${taskId}/`, { method: 'PATCH', body: JSON.stringify(data) })
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível atualizar a tarefa.')
      await load()
    }
  }

  async function deleteTask(task: Task) {
    closeTask()
    setTasks((current) => current.filter((item) => item.id !== task.id))
    let undone = false
    toast.push('Tarefa excluída', () => {
      undone = true
      setTasks((current) => [...current, task])
    })
    window.setTimeout(() => {
      if (undone) return
      void api(`/api/tasks/${task.id}/`, { method: 'DELETE' }).then(() => load())
    }, 5000)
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
    setTasks((current) => current.map((task) => (task.id === taskId ? { ...task, column: columnId, position } : task)))
    try {
      await api(`/api/tasks/${taskId}/move/`, {
        method: 'POST',
        body: JSON.stringify({ column: columnId, position }),
      })
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível mover a tarefa.')
      await load()
    }
  }

  if (loading || !project) {
    return error ? <p className="text-[13px] text-[var(--color-rose)]">{error}</p> : <PageSkeleton />
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="heading text-2xl">{project.name}</h1>
            <Badge tone="accent">{categoryLabel[project.category]}</Badge>
            <Badge>{statusLabel[project.status]}</Badge>
            <Badge tone={live ? 'success' : 'neutral'}>{live ? 'Ao vivo' : 'Conectando…'}</Badge>
          </div>
          <p className="mt-1 max-w-2xl text-[13px] text-[var(--color-muted)]">{project.description || 'Sem descrição.'}</p>
          <div className="ruler mt-3" />
        </div>
        <form className="flex w-full max-w-md gap-2" onSubmit={(event) => void createTask(event)}>
          <div className="relative min-w-0 flex-1">
            <Input
              ref={titleRef}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              onFocus={() => setTitleFocused(true)}
              onBlur={() => setTitleFocused(false)}
              placeholder="Nova tarefa"
              aria-label="Nova tarefa"
              className="pr-9"
            />
            {!titleFocused && !title ? (
              <kbd
                title="Atalho: C"
                aria-label="Atalho: C"
                className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded-[2px] border border-[var(--color-line)] px-1 font-mono text-[10px] text-[var(--color-muted)] opacity-70"
              >
                C
              </kbd>
            ) : null}
          </div>
          <Button type="submit">Adicionar</Button>
        </form>
      </div>

      {error ? <p className="text-sm text-[var(--color-rose)]">{error}</p> : null}

      {metrics ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <Metric label="Progresso" text={`${metrics.progress_percent}%`} progress={metrics.progress_percent} />
          <Metric label="Lead time" {...formatDuration(metrics.lead_time_hours)} />
          <Metric label="Cycle time" {...formatDuration(metrics.cycle_time_hours)} />
          <Metric label="Throughput 14d" text={String(metrics.throughput_14d)} />
          <Metric label="Bloqueadas" text={String(metrics.blocked_tasks)} />
        </div>
      ) : null}

      {project.uses_cycles ? (
        <Card className="flex flex-wrap items-center gap-3 p-4">
          <label className="text-sm font-medium" htmlFor="cycle-filter">Ciclo</label>
          <Select
            id="cycle-filter"
            className="w-56"
            value={cycleFilter}
            onChange={(event) => setCycleFilter(event.target.value)}
          >
            <option value="">Todos</option>
            {cycles.map((cycle) => (
              <option key={cycle.id} value={cycle.id}>
                {cycle.name} · {cycle.status === 'active' ? 'ativo' : cycle.status === 'closed' ? 'encerrado' : 'planejado'}
              </option>
            ))}
          </Select>
          {cycles.find((cycle) => String(cycle.id) === cycleFilter) ? (
            <div className="flex flex-wrap gap-2">
              <DatePicker
                value={cycles.find((cycle) => String(cycle.id) === cycleFilter)?.starts_on ?? ''}
                projectId={project.id}
                onChange={(iso) => {
                  const cycle = cycles.find((item) => String(item.id) === cycleFilter)
                  if (!cycle || !iso) return
                  void api(`/api/cycles/${cycle.id}/`, { method: 'PATCH', body: JSON.stringify({ starts_on: iso }) }).then(() => load())
                }}
              />
              <DatePicker
                value={cycles.find((cycle) => String(cycle.id) === cycleFilter)?.ends_on ?? ''}
                projectId={project.id}
                minDate={cycles.find((cycle) => String(cycle.id) === cycleFilter)?.starts_on}
                onChange={(iso) => {
                  const cycle = cycles.find((item) => String(item.id) === cycleFilter)
                  if (!cycle || !iso) return
                  void api(`/api/cycles/${cycle.id}/`, { method: 'PATCH', body: JSON.stringify({ ends_on: iso }) }).then(() => load())
                }}
              />
            </div>
          ) : null}
          {cycles.find((cycle) => cycle.status === 'active') ? (
            <Button
              variant="secondary"
              onClick={() => {
                const active = cycles.find((cycle) => cycle.status === 'active')
                if (!active) return
                void api<{ carry_over: Array<{ id: number; title: string }> }>(`/api/cycles/${active.id}/close/`, { method: 'POST' }).then((data) => {
                  setCarryOver(data.carry_over)
                  return load()
                })
              }}
            >
              Encerrar ciclo ativo
            </Button>
          ) : null}
          {carryOver.length ? (
            <p className="text-sm text-[var(--color-muted)]">
              Sugestão de carry-over: {carryOver.map((item) => item.title).join(', ')}
            </p>
          ) : null}
          <Link to={`/projects/${project.id}/licoes`} className="kicker text-[var(--color-ink)]">
            Lições aprendidas
          </Link>
        </Card>
      ) : (
        <Link to={`/projects/${project.id}/licoes`} className="kicker text-[var(--color-ink)]">
          Lições aprendidas
        </Link>
      )}

      <ViewTabs value={view} onChange={changeView} />

      {view === 'board' ? (
        <KanbanBoard
          columns={project.columns}
          tasks={cycleFilter ? tasks.filter((task) => String(task.cycle) === cycleFilter) : tasks}
          onOpen={(task) => setSelectedId(task.id)}
          onMove={moveTask}
        />
      ) : null}
      {view === 'list' ? (
        <TaskListView
          tasks={cycleFilter ? tasks.filter((task) => String(task.cycle) === cycleFilter) : tasks}
          columns={project.columns}
          members={project.members ?? []}
          onOpen={(task) => setSelectedId(task.id)}
          onPatch={(taskId, data) => patchTask(taskId, data)}
          onReorder={reorderTasks}
        />
      ) : null}
      {view === 'timeline' ? (
        <TimelineView
          tasks={cycleFilter ? tasks.filter((task) => String(task.cycle) === cycleFilter) : tasks}
          milestones={milestones}
          onOpen={(task) => setSelectedId(task.id)}
          onReschedule={(taskId, start, due) => patchTask(taskId, { start_date: start, due_date: due })}
        />
      ) : null}
      {view === 'health' && health ? <HealthPanel health={health} /> : null}
      {view === 'risks' ? (
        <RiskBoard
          risks={risks}
          onCreate={async (riskTitle) => {
            await api('/api/risks/', { method: 'POST', body: JSON.stringify({ project: project.id, title: riskTitle }) })
            await load()
          }}
          onPatch={async (riskId, data) => {
            await api(`/api/risks/${riskId}/`, { method: 'PATCH', body: JSON.stringify(data) })
            await load()
          }}
        />
      ) : null}
      {view === 'retro' ? (
        <RetroPanel
          cycles={cycles}
          retros={retros}
          facts={facts}
          onCreate={async (payload) => {
            await api('/api/retrospectives/', {
              method: 'POST',
              body: JSON.stringify({
                project: project.id,
                cycle: payload.cycle,
                went_well: payload.went_well,
                to_improve: payload.to_improve,
                actions: payload.actions,
                action_titles: payload.actionTitle ? [payload.actionTitle] : [],
              }),
            })
            await load()
          }}
          onActionToTask={async (retroId, actionId) => {
            await api(`/api/retrospectives/${retroId}/actions/${actionId}/to-task/`, { method: 'POST' })
            await load()
          }}
        />
      ) : null}
      {objectives.length ? (
        <Card className="p-5">
          <h2 className="mb-3 font-semibold">Metas</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {objectives.map((objective) => (
              <div key={objective.id} className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-line)] p-3">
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
      {milestones.length ? (
        <Card className="space-y-2 p-4">
          <h2 className="font-semibold">Marcos</h2>
          {milestones.map((milestone) => (
            <div key={milestone.id} className="grid gap-2 md:grid-cols-[1fr_12rem] md:items-center">
              <p className="text-sm">{milestone.title}</p>
              <DatePicker
                value={milestone.due_date ?? ''}
                projectId={project.id}
                onChange={(iso) => {
                  void api(`/api/milestones/${milestone.id}/`, {
                    method: 'PATCH',
                    body: JSON.stringify({ due_date: iso || null }),
                  }).then(() => load())
                }}
              />
            </div>
          ))}
        </Card>
      ) : null}

      {view === 'calendar' ? (
        <CalendarView
          tasks={tasks}
          milestones={milestones}
          onOpenTask={(task) => setSelectedId(task.id)}
          onMoveDue={(taskId, due) => patchTask(taskId, { due_date: due })}
          onCreateOnDay={async (day) => {
            const todo = project.columns.find((column) => column.slug === 'todo') ?? project.columns[0]
            await api('/api/tasks/', {
              method: 'POST',
              body: JSON.stringify({
                project: project.id,
                column: todo.id,
                title: 'Nova tarefa',
                owner: project.owner,
                due_date: day,
              }),
            })
            await load()
          }}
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
          onClose={closeTask}
          onChanged={async () => {
            await load()
          }}
          onDelete={() => deleteTask(selected)}
        />
      ) : null}
    </div>
  )
}

function Metric({
  label,
  text,
  hint,
  progress,
}: {
  label: string
  text?: string
  hint?: string
  value?: string
  progress?: number
}) {
  return (
    <Card className="p-4" title={hint}>
      <p className="kicker text-[var(--color-muted)]">{label}</p>
      <p className="tabular mt-1 text-lg">{text}</p>
      {progress !== undefined ? (
        <div className="mt-2">
          <TickProgress value={progress} />
        </div>
      ) : null}
    </Card>
  )
}
