import { useEffect, useState } from 'react'
import { formatDate, parsePtBrDate } from '../../lib/dates'

export function DateField({
  id,
  value,
  onChange,
  className = '',
}: {
  id?: string
  value: string
  onChange: (iso: string) => void
  className?: string
}) {
  const [text, setText] = useState(value ? formatDate(value, 'numeric') : '')

  useEffect(() => {
    setText(value ? formatDate(value, 'numeric') : '')
  }, [value])

  return (
    <input
      id={id}
      inputMode="numeric"
      placeholder="dd/mm/aaaa"
      value={text}
      className={`w-full rounded-[var(--radius-sm)] border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-2.5 py-1.5 text-[13px] text-[var(--color-ink)] outline-none transition duration-150 placeholder:text-[var(--color-muted)] focus:border-[var(--color-accent)] ${className}`}
      onChange={(event) => setText(event.target.value)}
      onBlur={() => {
        if (!text.trim()) {
          onChange('')
          return
        }
        const iso = parsePtBrDate(text)
        if (iso) {
          onChange(iso)
          setText(formatDate(iso, 'numeric'))
        } else {
          setText(value ? formatDate(value, 'numeric') : '')
        }
      }}
    />
  )
}
