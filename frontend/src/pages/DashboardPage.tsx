import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Category, HealthSummary, Paginated, Project } from '../api/types'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { Input, Label, Select, Textarea } from '../components/ui/Input'
import { PageSkeleton } from '../components/ui/Skeleton'
import { useProjectsSocket } from '../hooks/useProjectsSocket'
import { healthLabel, healthTone } from '../lib/health'
import { categoryLabel, statusLabel } from '../lib/labels'

const filters: Array<{ id: 'all' | Category; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'academic', label: 'Acadêmicos' },
  { id: 'professional', label: 'Profissionais' },
  { id: 'personal', label: 'Pessoais' },
]

export function DashboardPage() {
  const [params, setParams] = useSearchParams()
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [health, setHealth] = useState<HealthSummary[]>([])
  const [filter, setFilter] = useState<'all' | Category>('all')
  const [open, setOpen] = useState(params.get('novo') === '1')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<Category>('professional')
  const [error, setError] = useState('')

  const load = useCallback(async (category: 'all' | Category = filter) => {
    const query = category === 'all' ? '' : `?category=${category}`
    const [projectData, healthData] = await Promise.all([
      api<Paginated<Project>>(`/api/projects/${query}`),
      api<HealthSummary[]>('/api/projects/health-summary/'),
    ])
    setProjects(projectData.results)
    setHealth(healthData)
  }, [filter])

  useEffect(() => {
    void load(filter).catch(() => setError('Não foi possível carregar os projetos.'))
  }, [filter, load])

  useEffect(() => {
    if (params.get('novo') === '1') setOpen(true)
  }, [params])

  useProjectsSocket(
    (projects ?? []).map((project) => project.id),
    () => {
      void load()
    },
  )

  const healthById = useMemo(() => new Map(health.map((item) => [item.id, item])), [health])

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
      setParams({})
      await load()
    } catch {
      setError('Não foi possível criar o projeto.')
    }
  }

  if (!projects) return <PageSkeleton />

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="heading text-2xl font-semibold">Projetos</h1>
          <p className="mt-1 text-[13px] text-[var(--color-muted)]">Progresso calculado a partir das tarefas concluídas.</p>
        </div>
        <Button onClick={() => setOpen((value) => !value)}>{open ? 'Cancelar' : 'Novo projeto'}</Button>
      </div>

      <div className="flex flex-wrap gap-1">
        {filters.map((item) => (
          <button
            key={item.id}
            className={`rounded-[var(--radius-sm)] px-2.5 py-1 text-[13px] ${
              filter === item.id ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)]' : 'text-[var(--color-muted)] hover:bg-[var(--color-paper)]'
            }`}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {open ? (
        <form className="grid gap-3 rounded-[var(--radius-md)] border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4 md:grid-cols-2" onSubmit={(event) => void createProject(event)}>
          <div className="md:col-span-2">
            <Label htmlFor="name">Nome</Label>
            <Input id="name" value={name} onChange={(event) => setName(event.target.value)} required />
          </div>
          <div className="md:col-span-2">
            <Label htmlFor="description">Descrição</Label>
            <Textarea id="description" value={description} onChange={(event) => setDescription(event.target.value)} />
          </div>
          <div>
            <Label htmlFor="category">Categoria</Label>
            <Select id="category" value={category} onChange={(event) => setCategory(event.target.value as Category)}>
              <option value="academic">Acadêmico</option>
              <option value="professional">Profissional</option>
              <option value="personal">Pessoal</option>
            </Select>
          </div>
          <div className="flex items-end">
            <Button type="submit">Criar projeto</Button>
          </div>
        </form>
      ) : null}

      {error ? <p className="text-[13px] text-[var(--color-rose)]">{error}</p> : null}

      {projects.length === 0 ? (
        <EmptyState
          title="Nenhum projeto neste filtro"
          hint="Crie o primeiro projeto. O quadro e as métricas nascem das tarefas."
          action={<Button onClick={() => setOpen(true)}>Novo projeto</Button>}
        />
      ) : (
        <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-line)] bg-[var(--color-paper-raised)]">
          <div className="hidden grid-cols-[1fr_8rem_7rem_8rem_7rem] gap-3 border-b border-[var(--color-line)] px-3 py-2 text-[11px] font-medium uppercase tracking-wide text-[var(--color-muted)] md:grid">
            <span>Projeto</span>
            <span>Categoria</span>
            <span>Status</span>
            <span>Progresso</span>
            <span>Saúde</span>
          </div>
          {projects.map((project) => {
            const item = healthById.get(project.id)
            return (
              <Link
                key={project.id}
                to={`/projects/${project.id}`}
                className="grid gap-2 border-b border-[var(--color-line)] px-3 py-2.5 last:border-0 hover:bg-[var(--color-paper)] md:grid-cols-[1fr_8rem_7rem_8rem_7rem] md:items-center"
              >
                <div>
                  <p className="text-[13px] font-medium">{project.name}</p>
                  <p className="truncate text-[12px] text-[var(--color-muted)]">{project.description || 'Sem descrição'}</p>
                </div>
                <span className="text-[12px] text-[var(--color-muted)]">{categoryLabel[project.category]}</span>
                <span className="text-[12px]">{statusLabel[project.status]}</span>
                <span className="tabular text-[12px]">
                  {project.task_counts.completed}/{project.task_counts.total} · {project.progress_percent}%
                </span>
                {item ? <Badge tone={healthTone(item.status)}>{healthLabel[item.status]}</Badge> : <span />}
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
