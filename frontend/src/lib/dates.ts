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
