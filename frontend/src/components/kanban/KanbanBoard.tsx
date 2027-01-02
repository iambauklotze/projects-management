import {
  DndContext,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { BoardColumn, Task } from '../../api/types'
import { formatDue } from '../../lib/dates'
import { priorityLabel } from '../../lib/labels'
import { Badge } from '../ui/Badge'

const priorityTone = {
  low: 'neutral',
  medium: 'accent',
  high: 'amber',
  urgent: 'rose',
} as const

function TaskCard({ task, onOpen }: { task: Task; onOpen: (task: Task) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `task-${task.id}`,
    data: { task },
  })

  return (
    <button
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`w-full rounded-[var(--radius-sm)] border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-2.5 text-left transition duration-150 ${
        isDragging ? 'opacity-60' : 'hover:border-[var(--color-accent)]'
      }`}
      onClick={() => onOpen(task)}
      {...attributes}
      {...listeners}
    >
      <p className="kicker text-[var(--color-muted)]">MG-{task.id}</p>
      <div className="mt-1 flex items-start justify-between gap-2">
        <p className="text-sm font-medium">{task.title}</p>
        <Badge tone={priorityTone[task.priority]}>{priorityLabel[task.priority]}</Badge>
      </div>
      <div className="mt-2 flex flex-wrap gap-2 text-xs text-[var(--color-muted)]">
        {task.is_blocked ? <Badge tone="rose">Bloqueada</Badge> : null}
        {task.checklist_progress.total > 0 ? (
          <span>
            Checklist {task.checklist_progress.done}/{task.checklist_progress.total}
          </span>
        ) : null}
        {task.due_date ? <span>Prazo {formatDue(task.due_date, task.completed_at)}</span> : null}
      </div>
    </button>
  )
}

function Column({
  column,
  tasks,
  onOpen,
}: {
  column: BoardColumn
  tasks: Task[]
  onOpen: (task: Task) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `column-${column.id}`, data: { column } })
  const overWip = Boolean(column.wip_limit && tasks.length > column.wip_limit)

  return (
    <div
      className={`flex min-h-[28rem] w-[15.5rem] shrink-0 flex-col rounded-[var(--radius-md)] border border-[var(--color-line)] bg-[var(--color-paper)] p-2 ${isOver ? 'ring-1 ring-[var(--color-accent)]' : ''}`}
    >
      <div className="mb-3 flex items-center justify-between gap-2 px-1">
        <h3 className="kicker text-[var(--color-ink)]">{column.name}</h3>
        <span className={`tabular text-xs ${overWip ? 'text-[var(--color-rose)]' : 'text-[var(--color-muted)]'}`}>
          {tasks.length}
          {column.wip_limit ? ` / ${column.wip_limit}` : ''}
        </span>
      </div>
      <div ref={setNodeRef} className="flex flex-1 flex-col gap-2">
        <SortableContext items={tasks.map((task) => `task-${task.id}`)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} onOpen={onOpen} />
          ))}
        </SortableContext>
      </div>
    </div>
  )
}

export function KanbanBoard({
  columns,
  tasks,
  onOpen,
  onMove,
}: {
  columns: BoardColumn[]
  tasks: Task[]
  onOpen: (task: Task) => void
  onMove: (taskId: number, columnId: number, position: number) => Promise<void>
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  async function handleDragEnd(event: DragEndEvent) {
    const task = event.active.data.current?.task as Task | undefined
    if (!task || !event.over) return

    const overId = String(event.over.id)
    let columnId = task.column
    if (overId.startsWith('column-')) {
      columnId = Number(overId.replace('column-', ''))
    } else if (overId.startsWith('task-')) {
      const overTask = tasks.find((item) => `task-${item.id}` === overId)
      if (overTask) columnId = overTask.column
    }
    if (columnId === task.column && overId === `task-${task.id}`) return
    const position = tasks.filter((item) => item.column === columnId && item.id !== task.id).length
    await onMove(task.id, columnId, position)
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={(event) => void handleDragEnd(event)}>
      <div className="flex gap-4 overflow-x-auto pb-2">
        {columns.map((column) => (
          <Column
            key={column.id}
            column={column}
            tasks={tasks.filter((task) => task.column === column.id).sort((a, b) => a.position - b.position)}
            onOpen={onOpen}
          />
        ))}
      </div>
    </DndContext>
  )
}
