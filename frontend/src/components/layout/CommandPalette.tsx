import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api } from '../../api/client'
import type { Paginated, Project, Task } from '../../api/types'
import { Input } from '../ui/Input'

interface Command {
  id: string
  label: string
  hint?: string
  run: () => void
}

export function CommandPalette({
  open,
  onClose,
  projects,
  onNewProject,
}: {
  open: boolean
  onClose: () => void
  projects: Project[]
  onNewProject: () => void
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [tasks, setTasks] = useState<Task[]>([])
  const projectId = location.pathname.match(/^\/projects\/(\d+)/)?.[1] ?? ''

  useEffect(() => {
    if (!open || !projectId) {
      setTasks([])
      return
    }
    void api<Paginated<Task>>(`/api/tasks/?project=${projectId}&page_size=200`)
      .then((data) => setTasks(data.results))
      .catch(() => setTasks([]))
  }, [open, projectId])

  const commands = useMemo<Command[]>(() => {
    const base: Command[] = [
      { id: 'home', label: 'Ir para projetos', hint: 'Navegação', run: () => navigate('/') },
      { id: 'goals', label: 'Ir para metas', hint: 'Navegação', run: () => navigate('/metas') },
      { id: 'calendar', label: 'Ir para calendário', hint: 'Navegação', run: () => navigate('/calendario') },
      { id: 'new', label: 'Novo projeto', hint: 'Ação', run: onNewProject },
    ]
    const projectCommands = projects.map((project) => ({
      id: `p-${project.id}`,
      label: project.name,
      hint: 'Projeto',
      run: () => navigate(`/projects/${project.id}`),
    }))
    const taskCommands = tasks.map((task) => ({
      id: `t-${task.id}`,
      label: `MG-${task.id} ${task.title}`,
      hint: 'Tarefa',
      run: () => navigate(`/projects/${task.project}?tarefa=${task.id}`),
    }))
    const needle = query.trim().toLowerCase()
    return [...base, ...projectCommands, ...taskCommands].filter((item) => item.label.toLowerCase().includes(needle))
  }, [navigate, onNewProject, projects, query, tasks])

  useEffect(() => {
    if (open) {
      setQuery('')
      setActive(0)
    }
  }, [open])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 bg-black/70 p-4" onClick={onClose}>
      <div
        className="mx-auto mt-[12vh] w-full max-w-lg overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-line)] bg-[var(--color-canvas)]"
        onClick={(event) => event.stopPropagation()}
      >
        <Input
          autoFocus
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setActive(0)
          }}
          placeholder="Buscar ou executar um comando"
          className="rounded-none border-0"
          onKeyDown={(event) => {
            if (event.key === 'Escape') onClose()
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setActive((value) => Math.min(commands.length - 1, value + 1))
            }
            if (event.key === 'ArrowUp') {
              event.preventDefault()
              setActive((value) => Math.max(0, value - 1))
            }
            if (event.key === 'Enter' && commands[active]) {
              commands[active].run()
              onClose()
            }
          }}
        />
        <ul className="max-h-80 overflow-y-auto py-1">
          {commands.map((command, index) => (
            <li key={command.id}>
              <button
                className={`flex w-full items-center justify-between px-3 py-2 text-left text-[13px] ${
                  index === active ? 'bg-[var(--color-accent-soft)]' : 'hover:bg-[var(--color-paper)]'
                }`}
                onMouseEnter={() => setActive(index)}
                onClick={() => {
                  command.run()
                  onClose()
                }}
              >
                <span>{command.label}</span>
                <span className="text-[11px] text-[var(--color-muted)]">{command.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
