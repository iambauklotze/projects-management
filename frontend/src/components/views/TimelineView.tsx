import { useMemo, useRef, useState, type PointerEvent } from 'react'
import type { Milestone, Task } from '../../api/types'
import { addDays, diffDays, formatDate, parseIso, todayIso } from '../../lib/dates'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'

type Zoom = 'weeks' | 'months'

export function TimelineView({
  tasks,
  milestones,
  onOpen,
  onReschedule,
}: {
  tasks: Task[]
  milestones: Milestone[]
  onOpen: (task: Task) => void
  onReschedule: (taskId: number, start: string, due: string) => Promise<void>
}) {
  const [zoom, setZoom] = useState<Zoom>('weeks')
  const dayWidth = zoom === 'weeks' ? 28 : 10

  const dated = tasks.filter((task) => task.start_date || task.due_date)
  const range = useMemo(() => {
    const dates = [
      ...dated.flatMap((task) => [task.start_date, task.due_date].filter(Boolean) as string[]),
      ...milestones.map((item) => item.due_date).filter(Boolean) as string[],
      todayIso(),
    ]
    dates.sort()
    const start = addDays(dates[0] ?? todayIso(), -3)
    const end = addDays(dates[dates.length - 1] ?? todayIso(), 7)
    return { start, end, days: diffDays(start, end) + 1 }
  }, [dated, milestones])

  const ticks = useMemo(() => {
    const items: Array<{ iso: string; label: string }> = []
    for (let i = 0; i < range.days; i += zoom === 'weeks' ? 7 : 1) {
      const iso = addDays(range.start, i)
      const date = parseIso(iso)
      const label =
        zoom === 'weeks'
          ? date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
          : date.getDate() === 1
            ? date.toLocaleDateString('pt-BR', { month: 'short' })
            : ''
      if (label) items.push({ iso, label })
    }
    return items
  }, [range, zoom])

  function xFor(iso: string) {
    return diffDays(range.start, iso) * dayWidth
  }

  return (
    <Card className="overflow-hidden p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm text-[var(--color-muted)]">
          Barras vão do início ao prazo. Losangos são marcos. Arraste para mover ou redimensionar.
        </p>
        <div className="flex gap-2">
          <Button variant={zoom === 'weeks' ? 'primary' : 'secondary'} onClick={() => setZoom('weeks')}>
            Semanas
          </Button>
          <Button variant={zoom === 'months' ? 'primary' : 'secondary'} onClick={() => setZoom('months')}>
            Meses
          </Button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <div className="relative" style={{ width: range.days * dayWidth, minHeight: 80 + (dated.length + milestones.length) * 44 }}>
          <div className="relative mb-2 h-8 border-b border-[var(--color-line)]">
            {ticks.map((tick) => (
              <span
                key={tick.iso}
                className="absolute top-1 text-[10px] text-[var(--color-muted)]"
                style={{ left: xFor(tick.iso) }}
              >
                {tick.label}
              </span>
            ))}
            <span
              className="absolute top-0 h-full w-px bg-[var(--color-accent)]"
              style={{ left: xFor(todayIso()) }}
            />
          </div>
          <svg className="pointer-events-none absolute inset-0" width={range.days * dayWidth} height="100%">
            {dated.flatMap((task) =>
              task.blocked_by_ids.map((blockerId) => {
                const blocker = tasks.find((item) => item.id === blockerId)
                if (!blocker) return null
                const from = blocker.due_date || blocker.start_date
                const to = task.start_date || task.due_date
                if (!from || !to) return null
                const y1 = 48 + milestones.length * 36 + dated.findIndex((item) => item.id === blocker.id) * 44
                const y2 = 48 + milestones.length * 36 + dated.findIndex((item) => item.id === task.id) * 44
                return (
                  <line
                    key={`${blockerId}-${task.id}`}
                    x1={xFor(from)}
                    y1={y1}
                    x2={xFor(to)}
                    y2={y2}
                    stroke={task.has_schedule_conflict ? 'var(--color-rose)' : 'var(--color-muted)'}
                    strokeWidth="1.5"
                  />
                )
              }),
            )}
          </svg>
          {milestones
            .filter((item) => item.due_date)
            .map((item, index) => (
              <div key={item.id} className="relative h-9">
                <span
                  className="absolute top-2 h-3 w-3 rotate-45 bg-[var(--color-amber)]"
                  style={{ left: xFor(item.due_date as string) }}
                  title={item.title}
                />
                <span className="absolute top-1 text-xs" style={{ left: xFor(item.due_date as string) + 16 }}>
                  {item.title}
                </span>
                <span className="sr-only">{index}</span>
              </div>
            ))}
          {dated.map((task) => (
            <TimelineBar
              key={task.id}
              task={task}
              dayWidth={dayWidth}
              left={xFor(task.start_date || task.due_date || range.start)}
              onOpen={() => onOpen(task)}
              onReschedule={onReschedule}
            />
          ))}
        </div>
      </div>
    </Card>
  )
}

function TimelineBar({
  task,
  dayWidth,
  left,
  onOpen,
  onReschedule,
}: {
  task: Task
  dayWidth: number
  left: number
  onOpen: () => void
  onReschedule: (taskId: number, start: string, due: string) => Promise<void>
}) {
  const start = task.start_date || task.due_date || todayIso()
  const due = task.due_date || task.start_date || start
  const drag = useRef<{ mode: 'move' | 'start' | 'end'; originX: number; start: string; due: string } | null>(null)
  const [preview, setPreview] = useState<{ start: string; due: string } | null>(null)
  const shownStart = preview?.start ?? start
  const shownDue = preview?.due ?? due
  const shownLeft = left + diffDays(start, shownStart) * dayWidth
  const shownWidth = Math.max(dayWidth, (diffDays(shownStart, shownDue) + 1) * dayWidth)

  function onPointerDown(mode: 'move' | 'start' | 'end', event: PointerEvent<HTMLElement>) {
    event.stopPropagation()
    ;(event.target as HTMLElement).setPointerCapture(event.pointerId)
    drag.current = { mode, originX: event.clientX, start, due }
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    if (!drag.current) return
    const delta = Math.round((event.clientX - drag.current.originX) / dayWidth)
    let nextStart = drag.current.start
    let nextDue = drag.current.due
    if (drag.current.mode === 'move') {
      nextStart = addDays(drag.current.start, delta)
      nextDue = addDays(drag.current.due, delta)
    } else if (drag.current.mode === 'start') {
      nextStart = addDays(drag.current.start, delta)
      if (nextStart > nextDue) nextStart = nextDue
    } else {
      nextDue = addDays(drag.current.due, delta)
      if (nextDue < nextStart) nextDue = nextStart
    }
    setPreview({ start: nextStart, due: nextDue })
  }

  async function onPointerUp() {
    if (!drag.current) return
    const next = preview
    drag.current = null
    setPreview(null)
    if (next && (next.start !== start || next.due !== due)) {
      await onReschedule(task.id, next.start, next.due)
    }
  }

  const tone = task.has_schedule_conflict
    ? 'bg-[var(--color-rose)]'
    : task.is_blocked
      ? 'bg-[var(--color-amber)]'
      : 'bg-[var(--color-accent)]'

  return (
    <div className="relative h-11">
      <div
        className={`absolute top-2 flex h-7 items-center rounded-[var(--radius-sm)] px-2 text-xs text-[var(--color-accent-fg)] ${tone}`}
        style={{ left: shownLeft, width: shownWidth }}
        onPointerDown={(event) => onPointerDown('move', event)}
        onPointerMove={onPointerMove}
        onPointerUp={() => void onPointerUp()}
        onDoubleClick={onOpen}
        title={`${task.title} · ${formatDate(shownStart, 'numeric')} → ${formatDate(shownDue, 'numeric')}${task.has_schedule_conflict ? ' · conflito de dependência' : ''}`}
      >
        <span
          className="absolute left-0 top-0 h-full w-2 cursor-ew-resize"
          onPointerDown={(event) => onPointerDown('start', event)}
        />
        <span className="truncate">
          {task.title}
          {task.has_schedule_conflict ? ' · conflito' : ''}
        </span>
        <span
          className="absolute right-0 top-0 h-full w-2 cursor-ew-resize"
          onPointerDown={(event) => onPointerDown('end', event)}
        />
      </div>
    </div>
  )
}
