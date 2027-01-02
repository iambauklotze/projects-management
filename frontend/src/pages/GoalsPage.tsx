import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api } from '../api/client'
import type { Confidence, Objective, Paginated, Project } from '../api/types'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Input, Label, Select, Textarea } from '../components/ui/Input'
import { ProgressRing } from '../components/ui/ProgressRing'
import { DatePicker } from '../components/ui/DatePicker'
import { TickProgress } from '../components/ui/TickProgress'
import { confidenceLabel } from '../lib/health'

export function GoalsPage() {
  const [objectives, setObjectives] = useState<Objective[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [projectId, setProjectId] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const [objectiveData, projectData] = await Promise.all([
      api<Paginated<Objective>>('/api/objectives/?page_size=100'),
      api<Paginated<Project>>('/api/projects/?page_size=100'),
    ])
    setObjectives(objectiveData.results)
    setProjects(projectData.results)
  }, [])

  useEffect(() => {
    void load().catch(() => setError('Não foi possível carregar as metas.'))
  }, [load])

  async function createObjective(event: FormEvent) {
    event.preventDefault()
    await api('/api/objectives/', {
      method: 'POST',
      body: JSON.stringify({
        title,
        description,
        status: 'active',
        project_ids: projectId ? [Number(projectId)] : [],
      }),
    })
    setTitle('')
    setDescription('')
    await load()
  }

  async function addKeyResult(objectiveId: number, krTitle: string) {
    if (!krTitle.trim()) return
    await api('/api/key-results/', {
      method: 'POST',
      body: JSON.stringify({
        objective: objectiveId,
        title: krTitle.trim(),
        progress_mode: 'manual',
        start_value: 0,
        target_value: 100,
        current_value: 0,
      }),
    })
    await load()
  }

  async function setConfidence(id: number, confidence: Confidence) {
    try {
      await api(`/api/key-results/${id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ confidence }),
      })
      await load()
    } catch {
      setError('Não foi possível atualizar a confiança.')
    }
  }

  return (
    <div className="animate-rise space-y-6">
      <div>
          <p className="kicker text-[var(--color-accent)]">02</p>
          <h1 className="heading mt-1 text-2xl">Metas</h1>
          <div className="ruler mt-3" />
        <p className="mt-1 text-[13px] text-[var(--color-muted)]">
          Objetivos qualitativos e resultados mensuráveis. O progresso sai dos valores ou das entregas ligadas.
        </p>
      </div>

      <Card className="p-5">
        <form className="grid gap-3 md:grid-cols-2" onSubmit={(event) => void createObjective(event)}>
          <div className="md:col-span-2">
            <Label htmlFor="goal-title">Objetivo</Label>
            <Input id="goal-title" value={title} onChange={(event) => setTitle(event.target.value)} required />
          </div>
          <div className="md:col-span-2">
            <Label htmlFor="goal-description">Descrição</Label>
            <Textarea id="goal-description" value={description} onChange={(event) => setDescription(event.target.value)} />
          </div>
          <div>
            <Label htmlFor="goal-project">Projeto (opcional)</Label>
            <Select id="goal-project" value={projectId} onChange={(event) => setProjectId(event.target.value)}>
              <option value="">Pessoal / vários projetos depois</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex items-end">
            <Button type="submit">Criar meta</Button>
          </div>
        </form>
      </Card>

      {error ? <p className="text-sm text-[var(--color-rose)]">{error}</p> : null}

      <div className="grid gap-4">
        {objectives.map((objective) => (
          <ObjectiveCard
            key={objective.id}
            objective={objective}
            onAddKeyResult={addKeyResult}
            onConfidence={setConfidence}
            onDates={async (id, data) => {
              await api(`/api/objectives/${id}/`, { method: 'PATCH', body: JSON.stringify(data) })
              await load()
            }}
          />
        ))}
      </div>
    </div>
  )
}

function ObjectiveCard({
  objective,
  onAddKeyResult,
  onConfidence,
  onDates,
}: {
  objective: Objective
  onAddKeyResult: (objectiveId: number, title: string) => Promise<void>
  onConfidence: (id: number, confidence: Confidence) => Promise<void>
  onDates: (id: number, data: { start_date?: string | null; target_date?: string | null }) => Promise<void>
}) {
  const [krTitle, setKrTitle] = useState('')

  return (
    <Card className="p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 className="text-xl font-semibold">{objective.title}</h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">{objective.description || 'Sem descrição.'}</p>
        </div>
        <ProgressRing value={objective.progress_percent} label="progresso" />
      </div>
      <div className="mt-3 grid gap-2 md:grid-cols-2">
        <DatePicker
          value={objective.start_date ?? ''}
          rangeStart={objective.start_date ?? ''}
          rangeEnd={objective.target_date ?? ''}
          onChange={(iso) => void onDates(objective.id, { start_date: iso || null })}
        />
        <DatePicker
          value={objective.target_date ?? ''}
          minDate={objective.start_date ?? undefined}
          rangeStart={objective.start_date ?? ''}
          rangeEnd={objective.target_date ?? ''}
          showRelative
          onChange={(iso) => void onDates(objective.id, { target_date: iso || null })}
        />
      </div>
      <ul className="mt-4 space-y-3">
        {objective.key_results.map((result) => (
          <li key={result.id} className="rounded-[var(--radius-md)] border border-[var(--color-line)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">{result.title}</span>
              <Badge tone={result.confidence === 'on_track' ? 'accent' : result.confidence === 'at_risk' ? 'amber' : 'rose'}>
                {confidenceLabel[result.confidence]}
              </Badge>
            </div>
            <div className="mt-2">
              <TickProgress value={result.progress_percent} ticks={16} />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--color-muted)]">
              <span>
                {result.progress_percent}%
                {result.progress_mode === 'manual' ? ` · ${result.current_value}/${result.target_value} ${result.unit}` : ' · derivado das entregas'}
              </span>
              <Select
                className="w-40"
                value={result.confidence}
                onChange={(event) => void onConfidence(result.id, event.target.value as Confidence)}
              >
                <option value="on_track">No caminho</option>
                <option value="at_risk">Em risco</option>
                <option value="off_track">Fora do caminho</option>
              </Select>
            </div>
          </li>
        ))}
      </ul>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          void onAddKeyResult(objective.id, krTitle).then(() => setKrTitle(''))
        }}
      >
        <Input value={krTitle} onChange={(event) => setKrTitle(event.target.value)} placeholder="Novo resultado-chave" />
        <Button type="submit" variant="secondary">
          Adicionar
        </Button>
      </form>
    </Card>
  )
}
