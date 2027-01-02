export function TickProgress({ value, ticks = 12 }: { value: number; ticks?: number }) {
  const filled = Math.round((Math.max(0, Math.min(100, value)) / 100) * ticks)
  return (
    <span className="inline-flex items-end gap-0.5" aria-hidden="true">
      {Array.from({ length: ticks }, (_, index) => (
        <span
          key={index}
          className={`w-px ${index < filled ? 'h-3 bg-[var(--color-accent)]' : 'h-2 bg-[var(--color-line)]'}`}
        />
      ))}
    </span>
  )
}
