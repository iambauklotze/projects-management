import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react'
import { Check, ChevronDown } from 'lucide-react'

interface Option {
  value: string
  label: string
  disabled?: boolean
}

function readOptions(children: ReactNode): Option[] {
  const options: Option[] = []
  Children.forEach(children, (child) => {
    if (!isValidElement<{ value?: string | number; children?: ReactNode; disabled?: boolean }>(child)) return
    if (child.type !== 'option') return
    options.push({
      value: String(child.props.value ?? ''),
      label: String(child.props.children ?? ''),
      disabled: child.props.disabled,
    })
  })
  return options
}

function emit(
  onChange: SelectHTMLAttributes<HTMLSelectElement>['onChange'],
  value: string,
  selected: string[],
) {
  onChange?.({
    target: {
      value,
      selectedOptions: selected.map((item) => ({ value: item })),
    },
  } as unknown as ChangeEvent<HTMLSelectElement>)
}

export function Select({
  className = '',
  children,
  value,
  onChange,
  multiple,
  id,
  disabled,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  const options = useMemo(() => readOptions(children), [children])
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const listId = useId()
  const selected = multiple
    ? (Array.isArray(value) ? value.map(String) : [])
    : [String(value ?? '')]
  const label = multiple
    ? selected.length
      ? `${selected.length} selecionada(s)`
      : 'Nenhuma'
    : options.find((option) => option.value === selected[0])?.label || 'Selecionar'

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  return (
    <div ref={root} className={`relative ${className}`} {...(props as object)}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        className="flex h-8 w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-2.5 text-left text-[13px] text-[var(--color-ink)] transition duration-150 hover:border-[var(--color-accent)] disabled:opacity-50"
        onClick={() => setOpen((current) => !current)}
      >
        <span className="truncate">{label}</span>
        <ChevronDown size={14} className="shrink-0 text-[var(--color-muted)]" />
      </button>
      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-multiselectable={multiple || undefined}
          className="absolute z-30 mt-1 max-h-56 w-full min-w-40 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--color-line)] bg-[var(--color-paper-raised)] py-1 shadow-sm"
        >
          {options.map((option) => {
            const active = selected.includes(option.value)
            return (
              <li key={option.value || option.label}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  disabled={option.disabled}
                  className={`flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-[13px] ${
                    active ? 'bg-[var(--color-accent-soft)]' : 'hover:bg-[var(--color-paper)]'
                  }`}
                  onClick={() => {
                    if (multiple) {
                      const next = active ? selected.filter((item) => item !== option.value) : [...selected, option.value]
                      emit(onChange, next[0] ?? '', next)
                      return
                    }
                    emit(onChange, option.value, [option.value])
                    setOpen(false)
                  }}
                >
                  <span className="truncate">{option.label}</span>
                  {active ? <Check size={13} /> : null}
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
