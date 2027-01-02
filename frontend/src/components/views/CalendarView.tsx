import { useMemo, useState } from 'react'
import type { Category, Milestone, Task } from '../../api/types'
import {
  addDays,
  endOfMonth,
  isOverdue,
  monthLabel,
  parseIso,
  startOfMonth,
  startOfWeek,
  todayIso,
  toIso,
} from '../../lib/dates'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'

const categoryClass: Record<Category, string> = {
  academic: 'bg-[var(--color-accent-soft)] text-[var(--color-ink)]',
  professional: 'bg-[var(--color-accent-soft)] text-[var(--color-ink)]',
  personal: 'bg-[var(--color-accent-soft)] text-[var(--color-muted)]',
}

export function CalendarView({
  tasks,
  milestones,
  onOpenTask,
  onMoveDue,
  onCreateOnDay,
}: {
  tasks: Task[]
  milestones: Milestone[]
  onOpenTask?: (task: Task) => void
  onMoveDue: (taskId: number, due: string) => Promise<void>
  onCreateOnDay?: (day: string) => Promise<void>
}) {
  const [cursor, setCursor] = useState(todayIso())
  const [mode, setMode] = useState<'month' | 'week'>('month')

  const days = useMemo(() => {
    if (mode === 'week') {
      const start = startOfWeek(cursor)
      return Array.from({ length: 7 }, (_, index) => addDays(start, index))
    }
    const start = startOfWeek(startOfMonth(cursor))
    const end = endOfMonth(cursor)
    const items: string[] = []
    let current = start
    while (current <= end || items.length % 7 !== 0) {
      items.push(current)
      current = addDays(current, 1)
      if (items.length > 42) break
    }
    return items
  }, [cursor, mode])

  function shift(amount: number) {
    const date = parseIso(cursor)
    if (mode === 'week') date.setDate(date.getDate() + amount * 7)
    else date.setMonth(date.getMonth() + amount)
    setCursor(toIso(date))
  }

  return (
    <Card className="p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="heading text-lg">{mode === 'week' ? 'Semana' : monthLabel(cursor)}</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => shift(-1)}>
            Anterior
          </Button>
          <Button variant="secondary" onClick={() => setCursor(todayIso())}>
            Hoje
          </Button>
          <Button variant="secondary" onClick={() => shift(1)}>
            Próximo
          </Button>
          <Button variant={mode === 'month' ? 'primary' : 'secondary'} onClick={() => setMode('month')}>
            Mês
          </Button>
          <Button variant={mode === 'week' ? 'primary' : 'secondary'} onClick={() => setMode('week')}>
            Semana
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-[var(--color-muted)]">
        {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((label) => (
          <div key={label} className="py-1">
            {label}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((day) => {
          const dayTasks = tasks.filter((task) => task.due_date === day)
          const dayMarks = milestones.filter((item) => item.due_date === day)
          const outside = mode === 'month' && parseIso(day).getMonth() !== parseIso(cursor).getMonth()
          return (
            <div
              key={day}
              className={`min-h-24 rounded-[var(--radius-md)] border border-[var(--color-line)] p-1.5 ${
                outside ? 'opacity-40' : 'bg-[var(--color-paper)]'
              } ${day === todayIso() ? 'ring-1 ring-[var(--color-accent)]' : ''}`}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                const taskId = Number(event.dataTransfer.getData('text/task-id'))
                if (taskId) void onMoveDue(taskId, day)
              }}
              onClick={() => {
                if (dayTasks.length === 0 && dayMarks.length === 0) void onCreateOnDay?.(day)
              }}
            >
              <div className="mb-1 text-xs text-[var(--color-muted)]">{parseIso(day).getDate()}</div>
              <div className="space-y-1">
                {dayMarks.map((item) => (
                  <div
                    key={`m-${item.id}`}
                    className="truncate rounded-[4px] bg-[var(--color-amber-soft)] px-1 text-[10px] text-[var(--color-amber)]"
                    onClick={(event) => event.stopPropagation()}
                  >
                    {item.title}
                  </div>
                ))}
                {dayTasks.map((task) => (
                  <button
                    key={task.id}
                    draggable
                    onDragStart={(event) => event.dataTransfer.setData('text/task-id', String(task.id))}
                    onClick={(event) => {
                      event.stopPropagation()
                      onOpenTask?.(task)
                    }}
                    className={`block w-full truncate rounded-[2px] px-1 text-left text-[10px] ${categoryClass[task.project_category]} ${
                      isOverdue(task.due_date, task.completed_at) ? 'ring-1 ring-[var(--color-rose)]' : ''
                    }`}
                    title={task.project_name}
                  >
                    {task.title}
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
