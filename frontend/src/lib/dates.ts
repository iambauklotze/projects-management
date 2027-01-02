export function todayIso(): string {
  const now = new Date()
  const offset = now.getTimezoneOffset()
  const local = new Date(now.getTime() - offset * 60_000)
  return local.toISOString().slice(0, 10)
}

export function parseIso(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function toIso(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDays(value: string, days: number): string {
  const date = parseIso(value)
  date.setDate(date.getDate() + days)
  return toIso(date)
}

export function diffDays(from: string, to: string): number {
  const ms = parseIso(to).getTime() - parseIso(from).getTime()
  return Math.round(ms / 86_400_000)
}

export function startOfMonth(value: string): string {
  const date = parseIso(value)
  return toIso(new Date(date.getFullYear(), date.getMonth(), 1))
}

export function endOfMonth(value: string): string {
  const date = parseIso(value)
  return toIso(new Date(date.getFullYear(), date.getMonth() + 1, 0))
}

export function startOfWeek(value: string): string {
  const date = parseIso(value)
  const weekday = (date.getDay() + 6) % 7
  date.setDate(date.getDate() - weekday)
  return toIso(date)
}

export function monthLabel(value: string): string {
  return parseIso(value).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
}

export function isOverdue(due: string | null, completedAt: string | null): boolean {
  if (!due || completedAt) return false
  return due < todayIso()
}

export function formatDate(value: string | null | undefined, style: 'short' | 'numeric' = 'short'): string {
  if (!value) return '—'
  const date = parseIso(value.slice(0, 10))
  if (Number.isNaN(date.getTime())) return '—'
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  if (style === 'numeric') return `${day}/${month}/${date.getFullYear()}`
  const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
  return `${day} ${months[date.getMonth()]}`
}

export function formatDue(value: string | null | undefined, completedAt?: string | null): string {
  if (!value) return '—'
  const iso = value.slice(0, 10)
  const delta = diffDays(todayIso(), iso)
  if (!completedAt && delta < 0) {
    const days = Math.abs(delta)
    return days === 1 ? 'atrasada 1 dia' : `atrasada ${days} dias`
  }
  if (delta === 0) return 'hoje'
  if (delta === 1) return 'amanhã'
  if (delta === -1) return 'ontem'
  return formatDate(iso)
}

const WEEKDAYS: Record<string, number> = {
  dom: 0,
  domingo: 0,
  seg: 1,
  segunda: 1,
  ter: 2,
  terca: 2,
  terça: 2,
  qua: 3,
  quarta: 3,
  qui: 4,
  quinta: 4,
  sex: 5,
  sexta: 5,
  sab: 6,
  sabado: 6,
  sáb: 6,
  sábado: 6,
}

function validDate(year: number, month: number, day: number): string | null {
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return toIso(date)
}

function upcomingMonthDay(day: number, month: number, today: string): string | null {
  const year = parseIso(today).getFullYear()
  const candidate = validDate(year, month, day)
  if (!candidate) return null
  if (candidate < today) return validDate(year + 1, month, day)
  return candidate
}

function nextWeekday(target: number, today: string): string {
  const current = parseIso(today).getDay()
  const delta = (target - current + 7) % 7 || 7
  return addDays(today, delta)
}

export function parseQuickDate(value: string, today = todayIso()): string | null {
  const raw = value.trim().toLowerCase()
  if (!raw) return null
  if (raw === 'hoje') return today
  if (raw === 'amanha' || raw === 'amanhã') return addDays(today, 1)
  if (WEEKDAYS[raw] !== undefined) return nextWeekday(WEEKDAYS[raw], today)

  const relative = /^\+(\d+)([ds])$/.exec(raw)
  if (relative) {
    const amount = Number(relative[1])
    return addDays(today, relative[2] === 's' ? amount * 7 : amount)
  }

  const full = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw)
  if (full) return validDate(Number(full[3]), Number(full[2]), Number(full[1]))

  const dayMonth = /^(\d{1,2})\/(\d{1,2})$/.exec(raw)
  if (dayMonth) return upcomingMonthDay(Number(dayMonth[1]), Number(dayMonth[2]), today)

  const dayOnly = /^(\d{1,2})$/.exec(raw)
  if (dayOnly) {
    const day = Number(dayOnly[1])
    const current = parseIso(today)
    const thisMonth = validDate(current.getFullYear(), current.getMonth() + 1, day)
    if (thisMonth && thisMonth >= today) return thisMonth
    const next = new Date(current.getFullYear(), current.getMonth() + 1, 1)
    return validDate(next.getFullYear(), next.getMonth() + 1, day)
  }

  return parsePtBrDate(value)
}

export function relativeDueLabel(value: string, completedAt?: string | null, today = todayIso()): string {
  if (completedAt) return formatDate(value)
  const delta = diffDays(today, value)
  if (delta === 0) return 'hoje'
  if (delta === 1) return 'amanhã'
  if (delta > 1) return `em ${delta} dias`
  const late = Math.abs(delta)
  return late === 1 ? 'atrasada 1 dia' : `atrasada ${late} dias`
}

export function parsePtBrDate(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed)
  if (iso) return trimmed
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed)
  if (!match) return null
  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return toIso(date)
}
