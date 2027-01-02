import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { api } from '../../api/client'
import {
  addDays,
  endOfMonth,
  formatDate,
  monthLabel,
  parseIso,
  parseQuickDate,
  relativeDueLabel,
  startOfMonth,
  startOfWeek,
  todayIso,
  toIso,
} from '../../lib/dates'

interface DayLoad {
  tasks: number
  milestones: number
}

export function DatePicker({
  id,
  value,
  onChange,
  projectId,
  minDate,
  rangeStart,
  rangeEnd,
  openMonth,
  autoOpen = false,
  showRelative = false,
  completedAt,
}: {
  id?: string
  value: string
  onChange: (iso: string) => void
  projectId?: number
  minDate?: string
  rangeStart?: string
  rangeEnd?: string
  openMonth?: string
  autoOpen?: boolean
  showRelative?: boolean
  completedAt?: string | null
}) {
  const today = todayIso()
  const [text, setText] = useState(value ? formatDate(value, 'numeric') : '')
  const [open, setOpen] = useState(autoOpen)
  const [cursor, setCursor] = useState(value || openMonth || today)
  const [focusDay, setFocusDay] = useState(value || today)
  const [load, setLoad] = useState<Record<string, DayLoad>>({})
  const root = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ top: 0, left: 0 })

  useEffect(() => {
    setText(value ? formatDate(value, 'numeric') : '')
    if (value) {
      setCursor(value)
      setFocusDay(value)
    }
  }, [value])

  useEffect(() => {
    if (autoOpen) setOpen(true)
  }, [autoOpen])

  useEffect(() => {
    if (openMonth) setCursor(openMonth)
  }, [openMonth])

  useEffect(() => {
    if (!open || !root.current) return
    const rect = root.current.getBoundingClientRect()
    const width = 288
    const left = Math.min(Math.max(8, rect.right - width), window.innerWidth - width - 8)
    setBox({ top: rect.bottom + 4, left })
  }, [open])

  useEffect(() => {
    if (!open) return
    const start = startOfWeek(startOfMonth(cursor))
    const end = addDays(start, 41)
    const project = projectId ? `&project=${projectId}` : ''
    void api<{ days: Record<string, DayLoad> }>(`/api/calendar/load/?start=${start}&end=${end}${project}`)
      .then((data) => setLoad(data.days))
      .catch(() => setLoad({}))
  }, [open, cursor, projectId])

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      const target = event.target as Node
      if (root.current?.contains(target)) return
      if (target instanceof Element && target.closest('[data-date-picker]')) return
      setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    return () => document.removeEventListener('mousedown', onPointer)
  }, [])

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursor))
    return Array.from({ length: 42 }, (_, index) => addDays(start, index))
  }, [cursor])

  function commit(iso: string) {
    if (minDate && iso && iso < minDate) return
    onChange(iso)
    setText(iso ? formatDate(iso, 'numeric') : '')
    setOpen(false)
  }

  function applyTyped() {
    if (!text.trim()) {
      onChange('')
      return
    }
    const iso = parseQuickDate(text)
    if (!iso || (minDate && iso < minDate)) {
      setText(value ? formatDate(value, 'numeric') : '')
      return
    }
    onChange(iso)
    setText(formatDate(iso, 'numeric'))
  }

  function shiftMonth(amount: number) {
    const date = parseIso(startOfMonth(cursor))
    date.setMonth(date.getMonth() + amount)
    const next = toIso(date)
    setCursor(next)
    setFocusDay(next)
  }

  function onGridKey(event: KeyboardEvent) {
    const moves: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    }
    if (event.key in moves) {
      event.preventDefault()
      const next = addDays(focusDay, moves[event.key])
      setFocusDay(next)
      setCursor(next)
    } else if (event.key === 'PageUp') {
      event.preventDefault()
      shiftMonth(-1)
    } else if (event.key === 'PageDown') {
      event.preventDefault()
      shiftMonth(1)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      commit(focusDay)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
    }
  }

  const shortcuts: Array<{ label: string; iso: string }> = [
    { label: 'Hoje', iso: today },
    { label: 'Amanhã', iso: addDays(today, 1) },
    { label: 'Próxima segunda', iso: parseQuickDate('seg', today) ?? today },
    { label: 'Em 1 semana', iso: addDays(today, 7) },
    { label: 'Fim do mês', iso: endOfMonth(today) },
  ]

  return (
    <div ref={root} className="relative">
      <div className="flex items-center gap-2">
        <input
          id={id}
          value={text}
          placeholder="dd/mm/aaaa"
          autoComplete="off"
          className="w-full rounded-[var(--radius-sm)] border border-[var(--color-line)] bg-transparent px-2.5 py-1.5 text-[13px] text-[var(--color-ink)] outline-none placeholder:text-[var(--color-muted)] focus:border-[var(--color-ink)]"
          onChange={(event) => setText(event.target.value)}
          onFocus={() => setOpen(true)}
          onBlur={applyTyped}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              applyTyped()
              setOpen(false)
            }
            if (event.key === 'Escape') setOpen(false)
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setOpen(true)
            }
          }}
        />
        {showRelative && value ? (
          <span className="shrink-0 text-[11px] text-[var(--color-muted)]">{relativeDueLabel(value, completedAt)}</span>
        ) : null}
      </div>
      {open ? createPortal(
        <div
          data-date-picker
          role="dialog"
          aria-label="Calendário"
          className="fixed z-50 w-72 border border-[var(--color-line)] bg-[var(--color-canvas)] p-2"
          style={{ top: box.top, left: box.left }}
          onKeyDown={onGridKey}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <button type="button" className="px-1 text-[var(--color-muted)]" aria-label="Mês anterior" onClick={() => shiftMonth(-1)}>
              ‹
            </button>
            <p className="kicker text-[var(--color-ink)]">{monthLabel(cursor)}</p>
            <button type="button" className="px-1 text-[var(--color-muted)]" aria-label="Próximo mês" onClick={() => shiftMonth(1)}>
              ›
            </button>
          </div>
          <div className="mb-2 flex flex-wrap gap-1">
            {shortcuts.map((item) => (
              <button
                key={item.label}
                type="button"
                className="border border-[var(--color-line)] px-1.5 py-0.5 text-[10px] uppercase tracking-[0.08em] text-[var(--color-muted)] hover:text-[var(--color-ink)]"
                onClick={() => commit(item.iso)}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              className="border border-[var(--color-line)] px-1.5 py-0.5 text-[10px] uppercase tracking-[0.08em] text-[var(--color-muted)]"
              onClick={() => commit('')}
            >
              Limpar
            </button>
          </div>
          <div role="grid" aria-label="Dias do mês" className="grid grid-cols-7 gap-0.5">
            {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((label) => (
              <div key={label} className="py-1 text-center text-[10px] text-[var(--color-muted)]">
                {label}
              </div>
            ))}
            {days.map((day) => {
              const outside = parseIso(day).getMonth() !== parseIso(cursor).getMonth()
              const inRange = Boolean(rangeStart && rangeEnd && day >= rangeStart && day <= rangeEnd)
              const blocked = Boolean(minDate && day < minDate)
              const counts = load[day]
              return (
                <button
                  key={day}
                  type="button"
                  role="gridcell"
                  aria-label={formatDate(day, 'numeric')}
                  aria-selected={day === value}
                  disabled={blocked}
                  className={`min-h-8 px-0.5 text-[11px] ${outside ? 'opacity-40' : ''} ${
                    day === today ? 'text-[var(--color-accent)]' : 'text-[var(--color-ink)]'
                  } ${day === value || day === focusDay ? 'border border-[var(--color-accent)]' : 'border border-transparent'} ${
                    inRange ? 'bg-[var(--color-accent-soft)]' : ''
                  }`}
                  onClick={() => commit(day)}
                >
                  <span>{parseIso(day).getDate()}</span>
                  {counts?.tasks || counts?.milestones ? (
                    <span className="mt-0.5 flex justify-center gap-0.5" aria-hidden="true">
                      {counts.tasks ? <span className="h-1 w-1 bg-[var(--color-ink)]" /> : null}
                      {counts.milestones ? <span className="h-1 w-1 bg-[var(--color-accent)]" /> : null}
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  )
}

export { DatePicker as DateField }
