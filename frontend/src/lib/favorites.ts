const KEY = 'magnetar-favorites'

export function readFavorites(): number[] {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as number[]) : []
  } catch {
    return []
  }
}

export function toggleFavorite(id: number): number[] {
  const current = readFavorites()
  const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
  localStorage.setItem(KEY, JSON.stringify(next))
  return next
}
