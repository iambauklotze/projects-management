import { useMemo, useState, type FormEvent } from 'react'
import type { Risk } from '../../api/types'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { DatePicker } from '../ui/DatePicker'
import { Input, Select } from '../ui/Input'

const levels = ['low', 'medium', 'high'] as const
const levelLabel = { low: 'Baixa', medium: 'Média', high: 'Alta' }

export function RiskBoard({
  risks,
  onCreate,
  onPatch,
}: {
  risks: Risk[]
  onCreate: (title: string) => Promise<void>
  onPatch: (id: number, data: Partial<Risk>) => Promise<void>
}) {
  const [title, setTitle] = useState('')
  const [sort, setSort] = useState<'exposure' | 'title'>('exposure')

  const sorted = useMemo(() => {
    return risks.slice().sort((a, b) => (sort === 'title' ? a.title.localeCompare(b.title) : b.exposure - a.exposure))
  }, [risks, sort])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) return
    await onCreate(title.trim())
    setTitle('')
  }

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form className="flex gap-2" onSubmit={(event) => void submit(event)}>
          <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Novo risco" aria-label="Novo risco" />
          <Button type="submit">Adicionar</Button>
        </form>
        <p className="mt-2 text-xs text-[var(--color-muted)]">Só o título é obrigatório. Exposição = probabilidade × impacto, com baixa=1, média=3 e alta=5.</p>
      </Card>

      <Card className="overflow-x-auto p-4">
        <h3 className="mb-3 font-medium">Matriz probabilidade × impacto</h3>
        <div className="grid grid-cols-[5rem_repeat(3,minmax(6rem,1fr))] gap-1 text-xs">
          <div />
          {levels.map((impact) => (
            <div key={impact} className="p-2 text-center text-[var(--color-muted)]">
              {levelLabel[impact]}
            </div>
          ))}
          {[...levels].reverse().map((likelihood) => (
            <div key={likelihood} className="contents">
              <div className="p-2 text-[var(--color-muted)]">{levelLabel[likelihood]}</div>
              {levels.map((impact) => {
                const cell = risks.filter((risk) => risk.likelihood === likelihood && risk.impact === impact && risk.status !== 'closed')
                const hot = likelihood === 'high' && impact === 'high'
                return (
                  <div key={impact} className={`min-h-16 rounded-[var(--radius-sm)] p-2 ${hot ? 'bg-[var(--color-rose-soft)]' : 'bg-[var(--color-paper)]'}`}>
                    {cell.map((risk) => (
                      <div key={risk.id} className="truncate">
                        {risk.title}
                      </div>
                    ))}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-medium">Lista</h3>
          <Select className="max-w-56" value={sort} onChange={(event) => setSort(event.target.value as 'exposure' | 'title')}>
            <option value="exposure">Ordenar por exposição</option>
            <option value="title">Ordenar por título</option>
          </Select>
        </div>
        <ul className="space-y-2">
          {sorted.map((risk) => (
            <li key={risk.id} className="grid gap-2 rounded-[var(--radius-md)] border border-[var(--color-line)] p-3 md:grid-cols-[1fr_9.5rem_9.5rem_10rem_9rem_11rem]">
              <div>
                <p className="font-medium">{risk.title}</p>
                <p className="text-xs text-[var(--color-muted)]">Exposição {risk.exposure}</p>
              </div>
              <Select value={risk.likelihood} onChange={(event) => void onPatch(risk.id, { likelihood: event.target.value as Risk['likelihood'] })}>
                <option value="low">Prob. baixa</option>
                <option value="medium">Prob. média</option>
                <option value="high">Prob. alta</option>
              </Select>
              <Select value={risk.impact} onChange={(event) => void onPatch(risk.id, { impact: event.target.value as Risk['impact'] })}>
                <option value="low">Impacto baixo</option>
                <option value="medium">Impacto médio</option>
                <option value="high">Impacto alto</option>
              </Select>
              <Select value={risk.status} onChange={(event) => void onPatch(risk.id, { status: event.target.value as Risk['status'] })}>
                <option value="open">Aberto</option>
                <option value="mitigating">Em mitigação</option>
                <option value="closed">Encerrado</option>
                <option value="materialized">Materializado</option>
              </Select>
              <Select value={risk.strategy} onChange={(event) => void onPatch(risk.id, { strategy: event.target.value as Risk['strategy'] })}>
                <option value="avoid">Evitar</option>
                <option value="mitigate">Mitigar</option>
                <option value="transfer">Transferir</option>
                <option value="accept">Aceitar</option>
              </Select>
              <DatePicker
                value={risk.review_date ?? ''}
                projectId={risk.project}
                onChange={(iso) => void onPatch(risk.id, { review_date: iso || null })}
              />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}
