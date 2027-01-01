import { useState, type FormEvent } from 'react'
import type { Cycle, Retrospective } from '../../api/types'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Input, Label, Textarea } from '../ui/Input'

export function RetroPanel({
  cycles,
  retros,
  facts,
  onCreate,
  onActionToTask,
}: {
  cycles: Cycle[]
  retros: Retrospective[]
  facts: Retrospective['evidence'] | null
  onCreate: (payload: { went_well: string; to_improve: string; actions: string; actionTitle: string; cycle: number | null }) => Promise<void>
  onActionToTask: (retroId: number, actionId: number) => Promise<void>
}) {
  const [wentWell, setWentWell] = useState('')
  const [toImprove, setToImprove] = useState('')
  const [actions, setActions] = useState('')
  const [actionTitle, setActionTitle] = useState('')
  const active = cycles.find((cycle) => cycle.status === 'closed') ?? cycles[0]

  async function submit(event: FormEvent) {
    event.preventDefault()
    await onCreate({
      went_well: wentWell,
      to_improve: toImprove,
      actions,
      actionTitle,
      cycle: active?.id ?? null,
    })
    setWentWell('')
    setToImprove('')
    setActions('')
    setActionTitle('')
  }

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <h2 className="text-lg font-semibold">Retrospectiva</h2>
        {facts ? (
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Fatos: {facts.completed_tasks} concluída(s), {facts.unfinished_tasks} em aberto, {facts.blocked_tasks} bloqueada(s),{' '}
            {facts.materialized_risks} risco(s) materializado(s).
          </p>
        ) : null}
        <form className="mt-4 space-y-3" onSubmit={(event) => void submit(event)}>
          <div>
            <Label htmlFor="went-well">O que funcionou</Label>
            <Textarea id="went-well" value={wentWell} onChange={(event) => setWentWell(event.target.value)} />
          </div>
          <div>
            <Label htmlFor="to-improve">O que não funcionou</Label>
            <Textarea id="to-improve" value={toImprove} onChange={(event) => setToImprove(event.target.value)} />
          </div>
          <div>
            <Label htmlFor="actions">O que vamos mudar</Label>
            <Textarea id="actions" value={actions} onChange={(event) => setActions(event.target.value)} />
          </div>
          <div>
            <Label htmlFor="action-title">Ação</Label>
            <Input id="action-title" value={actionTitle} onChange={(event) => setActionTitle(event.target.value)} placeholder="Vira tarefa com um clique depois" />
          </div>
          <Button type="submit">Salvar retrospectiva</Button>
        </form>
      </Card>
      {retros.map((retro) => (
        <Card key={retro.id} className="p-4">
          <p className="text-sm"><strong>Funcionou:</strong> {retro.went_well || '—'}</p>
          <p className="text-sm"><strong>Não funcionou:</strong> {retro.to_improve || '—'}</p>
          <p className="text-sm"><strong>Mudar:</strong> {retro.actions || '—'}</p>
          <ul className="mt-2 space-y-1">
            {retro.action_items.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-2 text-sm">
                <span>{item.title}</span>
                {item.task ? (
                  <span className="text-[var(--color-muted)]">Já é tarefa</span>
                ) : (
                  <Button variant="secondary" onClick={() => void onActionToTask(retro.id, item.id)}>
                    Virar tarefa
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  )
}
