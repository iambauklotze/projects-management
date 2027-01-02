import { useEffect, useRef, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { api } from '../../api/client'
import type { Task } from '../../api/types'
import { Button } from '../ui/Button'
import { DatePicker } from '../ui/DatePicker'
import { Input, Label, Select, Textarea } from '../ui/Input'

type SaveState = 'idle' | 'saving' | 'saved'

export function TaskDrawer({
  task,
  tasks,
  onClose,
  onChanged,
  onDelete,
}: {
  task: Task
  tasks: Task[]
  onClose: () => void
  onChanged: () => Promise<void>
  onDelete?: () => Promise<void>
}) {
  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description)
  const [priority, setPriority] = useState(task.priority)
  const [startDate, setStartDate] = useState(task.start_date ?? '')
  const [dueDate, setDueDate] = useState(task.due_date ?? '')
  const [dueMonth, setDueMonth] = useState(task.start_date ?? '')
  const [openDue, setOpenDue] = useState(false)
  const dateError = startDate && dueDate && dueDate < startDate ? 'O prazo não pode ser antes do início.' : ''
  const [blockedBy, setBlockedBy] = useState<number[]>(task.blocked_by_ids)
  const [itemTitle, setItemTitle] = useState('')
  const [error, setError] = useState('')
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const saved = useRef({
    title: task.title,
    description: task.description,
    priority: task.priority,
    start: task.start_date ?? '',
    due: task.due_date ?? '',
    blocked: task.blocked_by_ids.join(','),
  })

  useEffect(() => {
    setTitle(task.title)
    setDescription(task.description)
    setPriority(task.priority)
    setStartDate(task.start_date ?? '')
    setDueDate(task.due_date ?? '')
    setDueMonth(task.start_date ?? '')
    setBlockedBy(task.blocked_by_ids)
    saved.current = {
      title: task.title,
      description: task.description,
      priority: task.priority,
      start: task.start_date ?? '',
      due: task.due_date ?? '',
      blocked: task.blocked_by_ids.join(','),
    }
  }, [task])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function persist(payload: Record<string, unknown>) {
    setError('')
    setSaveState('saving')
    try {
      await api(`/api/tasks/${task.id}/`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      })
      await onChanged()
      setSaveState('saved')
      window.setTimeout(() => setSaveState((current) => (current === 'saved' ? 'idle' : current)), 1800)
    } catch {
      setSaveState('idle')
      setError('Não foi possível salvar a tarefa.')
    }
  }

  async function saveDates(nextStart: string, nextDue: string) {
    if (nextStart && nextDue && nextDue < nextStart) return
    setStartDate(nextStart)
    setDueDate(nextDue)
    if (nextStart === saved.current.start && nextDue === saved.current.due) return
    saved.current.start = nextStart
    saved.current.due = nextDue
    await persist({ start_date: nextStart || null, due_date: nextDue || null })
  }

  async function saveText() {
    const nextTitle = title.trim()
    if (!nextTitle) {
      setTitle(saved.current.title)
      setError('O título não pode ficar vazio.')
      return
    }
    if (nextTitle === saved.current.title && description === saved.current.description) return
    saved.current.title = nextTitle
    saved.current.description = description
    setTitle(nextTitle)
    await persist({ title: nextTitle, description })
  }

  async function savePriority(next: Task['priority']) {
    setPriority(next)
    if (next === saved.current.priority) return
    saved.current.priority = next
    await persist({ priority: next })
  }

  async function saveBlockers(next: number[]) {
    setBlockedBy(next)
    const key = next.join(',')
    if (key === saved.current.blocked) return
    saved.current.blocked = key
    await persist({ blocked_by_ids: next })
  }

  async function addItem(event: FormEvent) {
    event.preventDefault()
    if (!itemTitle.trim()) return
    await api('/api/checklist-items/', {
      method: 'POST',
      body: JSON.stringify({ task: task.id, title: itemTitle.trim(), position: task.checklist_items.length }),
    })
    setItemTitle('')
    await onChanged()
    setSaveState('saved')
  }

  async function toggleItem(id: number, isDone: boolean) {
    await api(`/api/checklist-items/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify({ is_done: isDone }),
    })
    await onChanged()
    setSaveState('saved')
  }

  const statusLabel = saveState === 'saving' ? 'Salvando…' : saveState === 'saved' ? 'Salvo' : 'Salva automaticamente'

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/20" onClick={onClose}>
      <aside
        className="flex h-full w-full max-w-[min(48rem,100vw)] flex-col overflow-hidden border-l border-[var(--color-line)] bg-[var(--color-paper-raised)] md:flex-row"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="font-mono text-[11px] text-[var(--color-muted)]">MG-{task.id}</p>
            <div className="flex items-center gap-3">
              <p className="text-[11px] text-[var(--color-muted)]" aria-live="polite">
                {statusLabel}
              </p>
              <button type="button" onClick={onClose} aria-label="Fechar">
                <X size={16} />
              </button>
            </div>
          </div>
          <Input
            id="task-title"
            className="text-lg font-semibold"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onBlur={() => void saveText()}
            required
          />
          <div>
            <Label htmlFor="task-description">Descrição</Label>
            <Textarea
              id="task-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              onBlur={() => void saveText()}
            />
          </div>
          <section>
            <h3 className="mb-2 text-[13px] font-medium">Definição de pronto</h3>
            <ul className="space-y-1.5">
              {task.checklist_items.map((item) => (
                <li key={item.id} className="flex items-center gap-2 text-[13px]">
                  <input type="checkbox" checked={item.is_done} onChange={(event) => void toggleItem(item.id, event.target.checked)} />
                  <span className={item.is_done ? 'text-[var(--color-muted)] line-through' : ''}>{item.title}</span>
                </li>
              ))}
            </ul>
            <form className="mt-2 flex gap-2" onSubmit={(event) => void addItem(event)}>
              <Input value={itemTitle} onChange={(event) => setItemTitle(event.target.value)} placeholder="Novo item" />
              <Button type="submit" variant="secondary">
                Adicionar
              </Button>
            </form>
          </section>
          {error ? <p className="text-[13px] text-[var(--color-rose)]">{error}</p> : null}
          {onDelete ? (
            <div className="mt-auto">
              <Button type="button" variant="danger" onClick={() => void onDelete()}>
                Excluir
              </Button>
            </div>
          ) : null}
        </div>
        <div className="w-full min-w-0 shrink-0 space-y-3 overflow-x-hidden overflow-y-auto border-t border-[var(--color-line)] p-4 md:w-72 md:border-l md:border-t-0">
          <div>
            <Label htmlFor="task-priority">Prioridade</Label>
            <Select
              id="task-priority"
              value={priority}
              onChange={(event) => void savePriority(event.target.value as Task['priority'])}
            >
              <option value="low">Baixa</option>
              <option value="medium">Média</option>
              <option value="high">Alta</option>
              <option value="urgent">Urgente</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="task-start">Início</Label>
            <DatePicker
              id="task-start"
              value={startDate}
              projectId={task.project}
              rangeStart={startDate}
              rangeEnd={dueDate}
              onChange={(iso) => {
                setDueMonth(iso)
                setOpenDue(Boolean(iso))
                void saveDates(iso, dueDate)
              }}
            />
          </div>
          <div>
            <Label htmlFor="task-due">Prazo</Label>
            <DatePicker
              id="task-due"
              value={dueDate}
              projectId={task.project}
              minDate={startDate || undefined}
              rangeStart={startDate}
              rangeEnd={dueDate}
              openMonth={openDue ? dueMonth || startDate || undefined : undefined}
              autoOpen={openDue}
              showRelative
              completedAt={task.completed_at}
              onChange={(iso) => {
                setOpenDue(false)
                void saveDates(startDate, iso)
              }}
            />
            {dateError ? <p className="mt-1 text-[12px] text-[var(--color-rose)]">{dateError}</p> : null}
          </div>
          <div>
            <Label htmlFor="task-blockers">Bloqueada por</Label>
            <Select
              id="task-blockers"
              multiple
              className="min-h-24"
              value={blockedBy.map(String)}
              onChange={(event) => void saveBlockers(Array.from(event.target.selectedOptions).map((option) => Number(option.value)))}
            >
              {tasks
                .filter((item) => item.id !== task.id)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    MG-{item.id} {item.title}
                  </option>
                ))}
            </Select>
          </div>
          <div>
            <p className="mb-1 text-[12px] font-medium text-[var(--color-muted)]">Responsável</p>
            <p className="text-[13px]">{task.owner_detail.first_name || task.owner_detail.username}</p>
          </div>
        </div>
      </aside>
    </div>
  )
}
