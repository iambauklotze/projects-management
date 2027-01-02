import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Paginated, Retrospective } from '../api/types'
import { Card } from '../components/ui/Card'
import { Input } from '../components/ui/Input'

export function LessonsPage() {
  const { projectId } = useParams()
  const [retros, setRetros] = useState<Retrospective[]>([])
  const [query, setQuery] = useState('')

  useEffect(() => {
    void api<Paginated<Retrospective>>(`/api/retrospectives/?project=${projectId}&page_size=100`).then((data) => {
      setRetros(data.results)
    })
  }, [projectId])

  const filtered = useMemo(() => {
    const needle = query.toLowerCase()
    return retros.filter((retro) =>
      [retro.went_well, retro.to_improve, retro.actions].join(' ').toLowerCase().includes(needle),
    )
  }, [retros, query])

  return (
    <div className="animate-rise space-y-4">
      <Link to={`/projects/${projectId}`} className="kicker text-[var(--color-muted)]">
        Voltar ao projeto
      </Link>
      <p className="kicker text-[var(--color-accent)]">04</p>
      <h1 className="heading text-2xl">Lições aprendidas</h1>
      <div className="ruler" />
      <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar nas retrospectivas" />
      {filtered.length === 0 ? (
        <p className="text-sm text-[var(--color-muted)]">Nenhuma lição encontrada.</p>
      ) : null}
      {filtered.map((retro) => (
        <Card key={retro.id} className="p-4 text-sm">
          <p><strong>Funcionou:</strong> {retro.went_well || '—'}</p>
          <p><strong>Não funcionou:</strong> {retro.to_improve || '—'}</p>
          <p><strong>Mudar:</strong> {retro.actions || '—'}</p>
        </Card>
      ))}
    </div>
  )
}
