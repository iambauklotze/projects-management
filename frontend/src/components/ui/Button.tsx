import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const styles: Record<Variant, string> = {
  primary:
    'border border-[var(--color-ink)] bg-transparent text-[var(--color-ink)] hover:bg-[var(--color-ink)] hover:text-[var(--color-canvas)]',
  secondary:
    'border border-[var(--color-line)] bg-transparent text-[var(--color-muted)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]',
  ghost: 'border border-transparent bg-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)]',
  danger:
    'border border-[var(--color-rose)] bg-transparent text-[var(--color-rose)] hover:bg-[var(--color-rose)] hover:text-[var(--color-canvas)]',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  children: ReactNode
}

export function Button({ variant = 'primary', className = '', children, ...props }: ButtonProps) {
  return (
    <button
      className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-[var(--radius-sm)] px-3 text-[12px] font-bold uppercase tracking-[0.14em] transition duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
