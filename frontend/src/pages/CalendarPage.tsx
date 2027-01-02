import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import type { Milestone, Paginated, Task } from '../api/types'
import { PageSkeleton } from '../components/ui/Skeleton'
import { CalendarView } from '../components/views/CalendarView'

export function CalendarPage() {
  const [tasks, setTasks] = useState<Task[] | null>(null)
  const [milestones, setMilestones] = useState<Milestone[]>([])

  const load = useCallback(async () => {
    const [taskData, milestoneData] = await Promise.all([
      api<Paginated<Task>>('/api/tasks/?page_size=300'),
      api<Paginated<Milestone>>('/api/milestones/?page_size=200'),
    ])
    setTasks(taskData.results)
    setMilestones(milestoneData.results)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  if (!tasks) return <PageSkeleton />

  return (
    <div className="space-y-4">
      <div>
        <p className="kicker text-[var(--color-accent)]">03</p>
        <h1 className="heading mt-1 text-2xl">Calendário</h1>
        <div className="ruler mt-3" />
        <p className="mt-1 text-[13px] text-[var(--color-muted)]">Prazos de todos os projetos. Arraste uma tarefa para mudar a data.</p>
      </div>
      <CalendarView
        tasks={tasks}
        milestones={milestones}
        onMoveDue={async (taskId, due) => {
          await api(`/api/tasks/${taskId}/`, { method: 'PATCH', body: JSON.stringify({ due_date: due }) })
          await load()
        }}
      />
    </div>
  )
}
