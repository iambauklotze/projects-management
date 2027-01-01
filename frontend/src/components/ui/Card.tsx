import type { HTMLAttributes, ReactNode } from 'react'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
}

export function Card({ className = '', children, ...props }: CardProps) {
  return (
    <div
      className={`rounded-[var(--radius-md)] border border-[var(--color-line)] bg-[var(--color-paper-raised)] ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}
