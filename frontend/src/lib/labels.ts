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
  return formatDuration(value).text
}

export function formatDuration(value: number | null): { text: string; hint?: string } {
  if (value === null) {
    return { text: '—', hint: 'Ainda não há tarefas concluídas para medir esta duração.' }
  }
  if (value <= 0) {
    return { text: '—', hint: 'A duração medida ainda é menor que uma hora, então não há um valor útil para mostrar.' }
  }
  if (value < 1) {
    return { text: `${Math.max(1, Math.round(value * 60)).toLocaleString('pt-BR')} min` }
  }
  if (value < 24) {
    return { text: `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h` }
  }
  const days = value / 24
  const label = days === 1 ? 'dia' : 'dias'
  return { text: `${days.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${label}` }
}

export function formatDateTime(value: string): string {
  return new Date(value).toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}
