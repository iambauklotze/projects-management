import { useEffect, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { api } from '../../api/client'
import type { Task } from '../../api/types'
import { Button } from '../ui/Button'
import { DatePicker } from '../ui/DatePicker'
import { Input, Label, Select, Textarea } from '../ui/Input'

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

  useEffect(() => {
    setTitle(task.title)
    setDescription(task.description)
    setPriority(task.priority)
    setStartDate(task.start_date ?? '')
    setDueDate(task.due_date ?? '')
    setDueMonth(task.start_date ?? '')
    setBlockedBy(task.blocked_by_ids)
  }, [task])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function saveDates(nextStart: string, nextDue: string) {
    if (nextStart && nextDue && nextDue < nextStart) return
    setStartDate(nextStart)
    setDueDate(nextDue)
    try {
      await api(`/api/tasks/${task.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ start_date: nextStart || null, due_date: nextDue || null }),
      })
      await onChanged()
    } catch {
      setError('Não foi possível salvar as datas.')
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (dateError) {
      setError(dateError)
      return
    }
    try {
      await api(`/api/tasks/${task.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({
          title,
          description,
          priority,
          start_date: startDate || null,
          due_date: dueDate || null,
          blocked_by_ids: blockedBy,
        }),
      })
      await onChanged()
    } catch {
      setError('Não foi possível salvar a tarefa.')
    }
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
  }

  async function toggleItem(id: number, isDone: boolean) {
    await api(`/api/checklist-items/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify({ is_done: isDone }),
    })
    await onChanged()
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/20" onClick={onClose}>
      <aside
        className="flex h-full w-full max-w-[min(48rem,100vw)] flex-col overflow-hidden border-l border-[var(--color-line)] bg-[var(--color-paper-raised)] md:flex-row"
        onClick={(event) => event.stopPropagation()}
      >
        <form className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-5" onSubmit={(event) => void save(event)}>
          <div className="flex items-center justify-between">
            <p className="font-mono text-[11px] text-[var(--color-muted)]">MG-{task.id}</p>
            <button type="button" onClick={onClose} aria-label="Fechar">
              <X size={16} />
            </button>
          </div>
          <Input id="task-title" className="text-lg font-semibold" value={title} onChange={(event) => setTitle(event.target.value)} required />
          <div>
            <Label htmlFor="task-description">Descrição</Label>
            <Textarea id="task-description" value={description} onChange={(event) => setDescription(event.target.value)} />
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
            <div className="mt-2 flex gap-2">
              <Input value={itemTitle} onChange={(event) => setItemTitle(event.target.value)} placeholder="Novo item" />
              <Button type="button" variant="secondary" onClick={(event) => void addItem(event as unknown as FormEvent)}>
                Adicionar
              </Button>
            </div>
          </section>
          {error ? <p className="text-[13px] text-[var(--color-rose)]">{error}</p> : null}
          <div className="mt-auto flex gap-2">
            <Button type="submit">Salvar</Button>
            {onDelete ? (
              <Button type="button" variant="danger" onClick={() => void onDelete()}>
                Excluir
              </Button>
            ) : null}
          </div>
        </form>
        <div className="w-full min-w-0 shrink-0 space-y-3 overflow-x-hidden overflow-y-auto border-t border-[var(--color-line)] p-4 md:w-72 md:border-l md:border-t-0">
          <div>
            <Label htmlFor="task-priority">Prioridade</Label>
            <Select id="task-priority" value={priority} onChange={(event) => setPriority(event.target.value as Task['priority'])}>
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
              openMonth={dueMonth || undefined}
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
              onChange={(event) => setBlockedBy(Array.from(event.target.selectedOptions).map((option) => Number(option.value)))}
            >
              {tasks
                .filter((item) => item.id !== task.id)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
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
