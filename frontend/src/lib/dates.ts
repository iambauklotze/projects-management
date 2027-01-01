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
