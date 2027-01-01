import type { Confidence, HealthStatus } from '../api/types'

export const healthLabel: Record<HealthStatus, string> = {
  clear: 'Saudável',
  at_risk: 'Em risco',
  critical: 'Crítico',
}

export const confidenceLabel: Record<Confidence, string> = {
  on_track: 'No caminho',
  at_risk: 'Em risco',
  off_track: 'Fora do caminho',
}

export function healthTone(status: HealthStatus): 'accent' | 'amber' | 'rose' {
  if (status === 'critical') return 'rose'
  if (status === 'at_risk') return 'amber'
  return 'accent'
}
