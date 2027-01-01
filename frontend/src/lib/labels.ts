import type { Category, Priority, ProjectStatus } from '../api/types'

export const categoryLabel: Record<Category, string> = {
  academic: 'Acadêmico',
  professional: 'Profissional',
  personal: 'Pessoal',
}

export const statusLabel: Record<ProjectStatus, string> = {
  planning: 'Planejamento',
  active: 'Ativo',
  paused: 'Pausado',
  completed: 'Concluído',
  cancelled: 'Cancelado',
}

export const priorityLabel: Record<Priority, string> = {
  low: 'Baixa',
  medium: 'Média',
  high: 'Alta',
  urgent: 'Urgente',
}

export function formatHours(value: number | null): string {
  if (value === null) return '—'
  if (value < 24) return `${value.toLocaleString('pt-BR')} h`
  return `${(value / 24).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} d`
}

export function formatDateTime(value: string): string {
  return new Date(value).toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}
