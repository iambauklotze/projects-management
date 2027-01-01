import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import type { Category, Paginated, Project } from '../api/types'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Input, Label, Select, Textarea } from '../components/ui/Input'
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
  const [filter, setFilter] = useState<'all' | Category>('all')
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<Category>('professional')
  const [error, setError] = useState('')

  async function load(category: 'all' | Category = filter) {
    const query = category === 'all' ? '' : `?category=${category}`
    const data = await api<Paginated<Project>>(`/api/projects/${query}`)
    setProjects(data.results)
  }

  useEffect(() => {
    void load(filter).catch(() => setError('Não foi possível carregar os projetos.'))
  }, [filter])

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
    </div>
  )
}
