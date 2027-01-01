import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import type { Category, HealthSummary, Milestone, Paginated, Project, Task } from '../api/types'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Input, Label, Select, Textarea } from '../components/ui/Input'
import { CalendarView } from '../components/views/CalendarView'
import { useProjectsSocket } from '../hooks/useProjectsSocket'
import { healthLabel, healthTone } from '../lib/health'
import { categoryLabel, statusLabel } from '../lib/labels'

const filters: Array<{ id: 'all' | Category; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'academic', label: 'Acadêmicos' },
  { id: 'professional', label: 'Profissionais' },
  { id: 'personal', label: 'Pessoais' },
]

const categoryTone = {
  academic: 'indigo',
  professional: 'accent',
  personal: 'amber',
} as const

export function DashboardPage() {
  const [projects, setProjects] = useState<Project[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [milestones, setMilestones] = useState<Milestone[]>([])
  const [health, setHealth] = useState<HealthSummary[]>([])
  const [filter, setFilter] = useState<'all' | Category>('all')
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<Category>('professional')
  const [error, setError] = useState('')

  const load = useCallback(async (category: 'all' | Category = filter) => {
    const query = category === 'all' ? '' : `?category=${category}`
    const [projectData, taskData, milestoneData, healthData] = await Promise.all([
      api<Paginated<Project>>(`/api/projects/${query}`),
      api<Paginated<Task>>('/api/tasks/?page_size=300'),
      api<Paginated<Milestone>>('/api/milestones/?page_size=200'),
      api<HealthSummary[]>('/api/projects/health-summary/'),
    ])
    setProjects(projectData.results)
    setTasks(taskData.results)
    setMilestones(milestoneData.results)
    setHealth(healthData)
  }, [filter])

  useEffect(() => {
    void load(filter).catch(() => setError('Não foi possível carregar os projetos.'))
  }, [filter, load])

  useProjectsSocket(
    projects.map((project) => project.id),
    () => {
      void load()
    },
  )

  const empty = useMemo(() => projects.length === 0, [projects])

  async function createProject(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      await api<Project>('/api/projects/', {
        method: 'POST',
        body: JSON.stringify({ name, description, category, status: 'active' }),
      })
      setName('')
      setDescription('')
      setOpen(false)
      await load()
    } catch {
      setError('Não foi possível criar o projeto.')
    }
  }

  return (
    <div className="animate-rise space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Seus projetos</h1>
          <p className="mt-1 text-[var(--color-muted)]">
            Progresso calculado a partir das tarefas concluídas, sem relatório manual.
          </p>
        </div>
        <Button onClick={() => setOpen((value) => !value)}>{open ? 'Cancelar' : 'Novo projeto'}</Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {filters.map((item) => (
          <Button
            key={item.id}
            variant={filter === item.id ? 'primary' : 'secondary'}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
          </Button>
        ))}
      </div>

      {open ? (
        <Card className="p-5">
          <form className="grid gap-4 md:grid-cols-2" onSubmit={(event) => void createProject(event)}>
            <div className="md:col-span-2">
              <Label htmlFor="name">Nome</Label>
              <Input id="name" value={name} onChange={(event) => setName(event.target.value)} required />
            </div>
            <div className="md:col-span-2">
              <Label htmlFor="description">Descrição</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="category">Categoria</Label>
              <Select
                id="category"
                value={category}
                onChange={(event) => setCategory(event.target.value as Category)}
              >
                <option value="academic">Acadêmico</option>
                <option value="professional">Profissional</option>
                <option value="personal">Pessoal</option>
              </Select>
            </div>
            <div className="flex items-end">
              <Button type="submit">Criar projeto</Button>
            </div>
          </form>
        </Card>
      ) : null}

      {error ? <p className="text-sm text-[var(--color-rose)]">{error}</p> : null}

      {empty ? (
        <Card className="p-10 text-center text-[var(--color-muted)]">
          Nenhum projeto neste filtro. Crie o primeiro para abrir o quadro.
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <Link key={project.id} to={`/projects/${project.id}`} className="block">
              <Card className="h-full p-5 transition duration-200 hover:-translate-y-0.5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-semibold">{project.name}</h2>
                  <Badge tone={categoryTone[project.category]}>{categoryLabel[project.category]}</Badge>
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-[var(--color-muted)]">
                  {project.description || 'Sem descrição.'}
                </p>
                <div className="mt-5">
                  <div className="mb-1 flex justify-between text-xs text-[var(--color-muted)]">
                    <span>{statusLabel[project.status]}</span>
                    <span>
                      {project.task_counts.completed}/{project.task_counts.total} · {project.progress_percent}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--color-line)]">
                    <div
                      className="h-full rounded-full bg-[var(--color-accent)] transition-all duration-500"
                      style={{ width: `${project.progress_percent}%` }}
                    />
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {health.length ? (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold">Saúde dos projetos</h2>
            <span className="cursor-help text-sm text-[var(--color-muted)] underline decoration-dotted" title={health[0].rule}>
              Como é calculada
            </span>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {health.map((item) => (
              <Link key={item.id} to={`/projects/${item.id}`}>
                <Card className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium">{item.name}</p>
                    <Badge tone={healthTone(item.status)}>{healthLabel[item.status]}</Badge>
                  </div>
                  <p className="mt-2 text-sm text-[var(--color-muted)]">
                    {item.progress_percent}% · {item.reasons[0] || 'Sem sinais de risco'}
                  </p>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <div>
          <h2 className="text-xl font-semibold">Calendário de prazos</h2>
          <p className="text-sm text-[var(--color-muted)]">
            Tarefas e marcos de todos os seus projetos. Arraste uma tarefa para mudar o prazo.
          </p>
        </div>
        <CalendarView
          tasks={tasks}
          milestones={milestones}
          onMoveDue={async (taskId, due) => {
            await api(`/api/tasks/${taskId}/`, {
              method: 'PATCH',
              body: JSON.stringify({ due_date: due }),
            })
            await load()
          }}
        />
      </section>
    </div>
  )
}
