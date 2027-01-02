import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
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

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

function sentence(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function longDate(value: string): string {
  return sentence(
    parseIso(value).toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
  )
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
  const [narrow, setNarrow] = useState(() => window.innerWidth < 560)
  const root = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const holdFocus = useRef(false)
  const [box, setBox] = useState({ top: 0, left: 0, width: 496 })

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
    function onResize() {
      setNarrow(window.innerWidth < 560)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    function place() {
      if (!root.current) return
      const rect = root.current.getBoundingClientRect()
      const pad = 8
      const width = Math.min(narrow ? window.innerWidth - pad * 2 : 496, window.innerWidth - pad * 2)
      const height = panel.current?.offsetHeight || 360
      let left = rect.left
      if (left + width > window.innerWidth - pad) left = rect.right - width
      left = Math.min(Math.max(pad, left), Math.max(pad, window.innerWidth - width - pad))
      let top = rect.bottom + 8
      if (top + height > window.innerHeight - pad) {
        const above = rect.top - height - 8
        top = above >= pad ? above : Math.max(pad, window.innerHeight - height - pad)
      }
      setBox({ top, left, width })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, cursor, narrow, value])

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
    if (holdFocus.current) {
      holdFocus.current = false
      return
    }
    if (!text.trim()) {
      if (value) onChange('')
      return
    }
    const iso = parseQuickDate(text)
    if (!iso || (minDate && iso < minDate)) {
      setText(value ? formatDate(value, 'numeric') : '')
      return
    }
    if (iso !== value) onChange(iso)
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

  const shortcutClass = (active: boolean) =>
    `flex h-9 shrink-0 items-center whitespace-nowrap px-2.5 text-left text-[13px] transition-colors ${
      active
        ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
        : 'text-[var(--color-muted)] hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]'
    }`

  return (
    <div ref={root} className="relative">
      <div className="flex min-w-[8.5rem] flex-wrap items-center gap-x-2 gap-y-1">
        <input
          id={id}
          value={text}
          placeholder="dd/mm/aaaa"
          autoComplete="off"
          className="min-w-[7.25rem] flex-1 rounded-[var(--radius-sm)] border border-[var(--color-line)] bg-transparent px-2.5 py-1.5 text-[13px] text-[var(--color-ink)] outline-none placeholder:text-[var(--color-muted)] focus:border-[var(--color-ink)]"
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
      {open
        ? createPortal(
            <div
              ref={panel}
              data-date-picker
              role="dialog"
              aria-label="Calendário"
              className="fixed z-50 border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4"
              style={{ top: box.top, left: box.left, width: box.width }}
              onMouseDown={() => {
                holdFocus.current = true
              }}
              onKeyDown={onGridKey}
            >
              {narrow ? (
                <div className="mb-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
                  {shortcuts.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      disabled={Boolean(minDate && item.iso < minDate)}
                      className={`${shortcutClass(item.iso === value)} border border-[var(--color-line)] disabled:opacity-40`}
                      onClick={() => commit(item.iso)}
                    >
                      {item.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`${shortcutClass(false)} border border-[var(--color-line)]`}
                    onClick={() => commit('')}
                  >
                    Limpar
                  </button>
                </div>
              ) : null}
              <div className={narrow ? '' : 'flex gap-4'}>
                {narrow ? null : (
                  <div className="flex w-44 shrink-0 flex-col gap-1 border-r border-[var(--color-line)] pr-4">
                    {shortcuts.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        disabled={Boolean(minDate && item.iso < minDate)}
                        className={`${shortcutClass(item.iso === value)} w-full disabled:opacity-40`}
                        onClick={() => commit(item.iso)}
                      >
                        {item.label}
                      </button>
                    ))}
                    <div className="mt-auto border-t border-[var(--color-line)] pt-2">
                      <button type="button" className={`${shortcutClass(false)} w-full`} onClick={() => commit('')}>
                        Limpar
                      </button>
                    </div>
                  </div>
                )}
                <div className={narrow ? 'mx-auto w-[252px] max-w-full' : 'min-w-0 flex-1'}>
                  <div className="mx-auto w-[252px] max-w-full">
                  <div className="mb-2 grid h-9 grid-cols-[36px_1fr_36px] items-center">
                    <button
                      type="button"
                      className="flex h-9 w-9 items-center justify-center text-[var(--color-muted)] hover:text-[var(--color-accent)]"
                      aria-label="Mês anterior"
                      onClick={() => shiftMonth(-1)}
                    >
                      ‹
                    </button>
                    <p className="text-center text-[13px] font-medium text-[var(--color-ink)]">{sentence(monthLabel(cursor))}</p>
                    <button
                      type="button"
                      className="flex h-9 w-9 items-center justify-center text-[var(--color-muted)] hover:text-[var(--color-accent)]"
                      aria-label="Próximo mês"
                      onClick={() => shiftMonth(1)}
                    >
                      ›
                    </button>
                  </div>
                  <div role="grid" aria-label="Dias do mês" className="grid grid-cols-7">
                    {WEEKDAYS.map((label) => (
                      <div key={label} className="flex h-8 items-center justify-center text-[11px] text-[var(--color-muted)]">
                        {label}
                      </div>
                    ))}
                    {days.map((day) => {
                      const outside = parseIso(day).getMonth() !== parseIso(cursor).getMonth()
                      const inRange = Boolean(rangeStart && rangeEnd && day >= rangeStart && day <= rangeEnd)
                      const blocked = Boolean(minDate && day < minDate)
                      const counts = load[day]
                      const selected = day === value
                      const focused = day === focusDay
                      return (
                        <button
                          key={day}
                          type="button"
                          role="gridcell"
                          aria-label={formatDate(day, 'numeric')}
                          aria-selected={selected}
                          disabled={blocked}
                          title={blocked ? 'Antes do início' : undefined}
                          className={`flex h-9 w-9 flex-col items-center justify-center ${
                            outside && !inRange && !selected ? 'opacity-40' : ''
                          } ${selected ? 'bg-[var(--color-accent)] text-[var(--color-accent-fg)]' : inRange ? 'bg-[color-mix(in_srgb,var(--color-accent)_24%,transparent)] text-[var(--color-ink)]' : 'text-[var(--color-ink)]'} ${
                            !selected && day === today ? 'text-[var(--color-accent)]' : ''
                          } ${focused && !selected ? 'outline outline-1 outline-[var(--color-accent)]' : ''} ${
                            blocked
                              ? 'cursor-not-allowed opacity-30'
                              : selected
                                ? ''
                                : 'hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]'
                          }`}
                          onClick={() => commit(day)}
                        >
                          <span className="text-[12px] leading-none tabular-nums">{parseIso(day).getDate()}</span>
                          <span className="mt-1 flex h-1 items-center justify-center gap-0.5" aria-hidden="true">
                            {counts?.tasks ? <span className={`h-1 w-1 ${selected ? 'bg-[var(--color-accent-fg)]' : 'bg-[var(--color-ink)]'}`} /> : null}
                            {counts?.milestones ? <span className={`h-1 w-1 ${selected ? 'bg-[var(--color-accent-fg)]' : 'bg-[var(--color-accent)]'}`} /> : null}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  </div>
                </div>
              </div>
              <p className="mt-4 border-t border-[var(--color-line)] pt-3 text-[12px] text-[var(--color-muted)]">
                {value ? longDate(value) : 'Nenhuma data selecionada'}
              </p>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}

export { DatePicker as DateField }
