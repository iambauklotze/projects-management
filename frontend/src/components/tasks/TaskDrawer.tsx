import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../../api/client'
import type { Task } from '../../api/types'
import { Button } from '../ui/Button'
import { Input, Label, Select, Textarea } from '../ui/Input'

export function TaskDrawer({
  task,
  tasks,
  onClose,
  onChanged,
}: {
  task: Task
  tasks: Task[]
  onClose: () => void
  onChanged: () => Promise<void>
}) {
  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description)
  const [priority, setPriority] = useState(task.priority)
  const [startDate, setStartDate] = useState(task.start_date ?? '')
  const [dueDate, setDueDate] = useState(task.due_date ?? '')
  const [blockedBy, setBlockedBy] = useState<number[]>(task.blocked_by_ids)
  const [itemTitle, setItemTitle] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    setTitle(task.title)
    setDescription(task.description)
    setPriority(task.priority)
    setStartDate(task.start_date ?? '')
    setDueDate(task.due_date ?? '')
    setBlockedBy(task.blocked_by_ids)
  }, [task])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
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
    <div className="fixed inset-0 z-40 flex justify-end bg-black/30" onClick={onClose}>
      <aside
        className="animate-rise h-full w-full max-w-lg overflow-y-auto border-l border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Tarefa</h2>
          <Button variant="ghost" onClick={onClose}>
            Fechar
          </Button>
        </div>
        <form className="space-y-4" onSubmit={(event) => void save(event)}>
          <div>
            <Label htmlFor="task-title">Título</Label>
            <Input id="task-title" value={title} onChange={(event) => setTitle(event.target.value)} required />
          </div>
          <div>
            <Label htmlFor="task-description">Descrição</Label>
            <Textarea
              id="task-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="task-priority">Prioridade</Label>
              <Select
                id="task-priority"
                value={priority}
                onChange={(event) => setPriority(event.target.value as Task['priority'])}
              >
                <option value="low">Baixa</option>
                <option value="medium">Média</option>
                <option value="high">Alta</option>
                <option value="urgent">Urgente</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="task-start">Início</Label>
              <Input
                id="task-start"
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="task-due">Prazo</Label>
              <Input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="task-blockers">Bloqueada por</Label>
            <Select
              id="task-blockers"
              multiple
              className="min-h-24"
              value={blockedBy.map(String)}
              onChange={(event) =>
                setBlockedBy(Array.from(event.target.selectedOptions).map((option) => Number(option.value)))
              }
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
          {error ? <p className="text-sm text-[var(--color-rose)]">{error}</p> : null}
          <Button type="submit">Salvar</Button>
        </form>

        <section className="mt-8">
          <h3 className="mb-3 font-medium">Checklist / definição de pronto</h3>
          <ul className="space-y-2">
            {task.checklist_items.map((item) => (
              <li key={item.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={item.is_done}
                  onChange={(event) => void toggleItem(item.id, event.target.checked)}
                />
                <span className={item.is_done ? 'text-[var(--color-muted)] line-through' : ''}>{item.title}</span>
              </li>
            ))}
          </ul>
          <form className="mt-3 flex gap-2" onSubmit={(event) => void addItem(event)}>
            <Input
              value={itemTitle}
              onChange={(event) => setItemTitle(event.target.value)}
              placeholder="Novo item"
            />
            <Button type="submit" variant="secondary">
              Adicionar
            </Button>
          </form>
        </section>
      </aside>
    </div>
  )
}
