import { useMemo, useState, type KeyboardEvent } from 'react'
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { BoardColumn, Priority, ProjectMember, Task } from '../../api/types'
import { priorityLabel } from '../../lib/labels'
import { Badge } from '../ui/Badge'
import { Card } from '../ui/Card'
import { DatePicker } from '../ui/DatePicker'
import { Input, Select } from '../ui/Input'

type GroupBy = 'none' | 'status' | 'priority' | 'milestone'

export function TaskListView({
  tasks,
  columns,
  members,
  onOpen,
  onPatch,
  onReorder,
}: {
  tasks: Task[]
  columns: BoardColumn[]
  members: ProjectMember[]
  onOpen: (task: Task) => void
  onPatch: (taskId: number, data: Partial<Task>) => Promise<void>
  onReorder: (orderedIds: number[]) => Promise<void>
}) {
  const [query, setQuery] = useState('')
  const [priority, setPriority] = useState('')
  const [columnId, setColumnId] = useState('')
  const [groupBy, setGroupBy] = useState<GroupBy>('none')
  const [activeId, setActiveId] = useState<number | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  const filtered = useMemo(() => {
    return tasks
      .filter((task) => {
        const needle = query.trim().toLowerCase()
        if (!needle) return true
        return task.title.toLowerCase().includes(needle) || `mg-${task.id}`.includes(needle)
      })
      .filter((task) => (priority ? task.priority === priority : true))
      .filter((task) => (columnId ? String(task.column) === columnId : true))
      .slice()
      .sort((a, b) => a.rank - b.rank || a.id - b.id)
  }, [tasks, query, priority, columnId])

  const groups = useMemo(() => {
    if (groupBy === 'none') return [{ key: 'all', label: 'Backlog', items: filtered }]
    const map = new Map<string, Task[]>()
    for (const task of filtered) {
      const key =
        groupBy === 'status'
          ? task.column_name
          : groupBy === 'priority'
            ? priorityLabel[task.priority]
            : task.milestone_title || 'Sem marco'
      map.set(key, [...(map.get(key) ?? []), task])
    }
    return Array.from(map.entries()).map(([label, items]) => ({ key: label, label, items }))
  }, [filtered, groupBy])

  async function handleDragEnd(event: DragEndEvent) {
    if (groupBy !== 'none' || !event.over || event.active.id === event.over.id) return
    const ids = filtered.map((task) => task.id)
    const oldIndex = ids.indexOf(Number(event.active.id))
    const newIndex = ids.indexOf(Number(event.over.id))
    if (oldIndex < 0 || newIndex < 0) return
    await onReorder(arrayMove(ids, oldIndex, newIndex))
  }

  function onKey(event: KeyboardEvent) {
    if (!filtered.length) return
    const index = Math.max(0, filtered.findIndex((task) => task.id === activeId))
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveId(filtered[Math.min(filtered.length - 1, index + 1)].id)
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveId(filtered[Math.max(0, index - 1)].id)
    }
    if (event.key === 'Enter' && activeId) {
      const task = filtered.find((item) => item.id === activeId)
      if (task) onOpen(task)
    }
  }

  return (
    <Card className="p-4" tabIndex={0} onKeyDown={onKey}>
      <div className="mb-3 grid gap-2 md:grid-cols-4">
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar tarefa" />
        <Select value={priority} onChange={(event) => setPriority(event.target.value)}>
          <option value="">Todas as prioridades</option>
          <option value="urgent">Urgente</option>
          <option value="high">Alta</option>
          <option value="medium">Média</option>
          <option value="low">Baixa</option>
        </Select>
        <Select value={columnId} onChange={(event) => setColumnId(event.target.value)}>
          <option value="">Todos os status</option>
          {columns.map((column) => (
            <option key={column.id} value={column.id}>
              {column.name}
            </option>
          ))}
        </Select>
        <Select value={groupBy} onChange={(event) => setGroupBy(event.target.value as GroupBy)}>
          <option value="none">Sem agrupamento</option>
          <option value="status">Agrupar por status</option>
          <option value="priority">Agrupar por prioridade</option>
          <option value="milestone">Agrupar por marco</option>
        </Select>
      </div>
      <p className="mb-3 text-xs text-[var(--color-muted)]">
        Setas para navegar, Enter para abrir. Arraste para mudar a ordem do backlog.
      </p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(event) => void handleDragEnd(event)}>
        <div className="space-y-4">
          {groups.map((group) => (
            <section key={group.key}>
              {groupBy !== 'none' ? <h3 className="mb-2 text-sm font-medium">{group.label}</h3> : null}
              <SortableContext items={group.items.map((task) => task.id)} strategy={verticalListSortingStrategy}>
                <div className="divide-y divide-[var(--color-line)] rounded-[var(--radius-md)] border border-[var(--color-line)]">
                  {group.items.map((task) => (
                    <ListRow
                      key={task.id}
                      task={task}
                      columns={columns}
                      members={members}
                      active={task.id === activeId}
                      draggable={groupBy === 'none'}
                      onFocus={() => setActiveId(task.id)}
                      onOpen={() => onOpen(task)}
                      onPatch={onPatch}
                    />
                  ))}
                </div>
              </SortableContext>
            </section>
          ))}
        </div>
      </DndContext>
    </Card>
  )
}

function ListRow({
  task,
  columns,
  members,
  active,
  draggable,
  onFocus,
  onOpen,
  onPatch,
}: {
  task: Task
  columns: BoardColumn[]
  members: ProjectMember[]
  active: boolean
  draggable: boolean
  onFocus: () => void
  onOpen: () => void
  onPatch: (taskId: number, data: Partial<Task>) => Promise<void>
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: task.id,
    disabled: !draggable,
  })

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`grid grid-cols-1 gap-2 bg-[var(--color-paper-raised)] px-3 py-2 md:grid-cols-[auto_minmax(7rem,1fr)_11.5rem_7.5rem_7rem_11.5rem] md:items-center ${
        active ? 'ring-2 ring-inset ring-[var(--color-accent)]' : ''
      }`}
      onClick={onFocus}
    >
      <button
        className="cursor-grab text-[var(--color-muted)]"
        aria-label="Reordenar"
        {...attributes}
        {...listeners}
      >
        ⋮⋮
      </button>
      <button className="text-left text-sm font-medium" onClick={onOpen}>
        <span className="kicker mr-2 text-[var(--color-muted)]">MG-{task.id}</span>
        {task.title}
        <span className="ml-2 inline-flex gap-1">
          {task.is_blocked ? <Badge tone="rose">Bloqueada</Badge> : null}
          {task.has_schedule_conflict ? <Badge tone="amber">Conflito</Badge> : null}
        </span>
      </button>
      <Select
        value={task.column}
        onChange={(event) => void onPatch(task.id, { column: Number(event.target.value) })}
      >
        {columns.map((column) => (
          <option key={column.id} value={column.id}>
            {column.name}
          </option>
        ))}
      </Select>
      <Select
        value={task.priority}
        onChange={(event) => void onPatch(task.id, { priority: event.target.value as Priority })}
      >
        <option value="low">Baixa</option>
        <option value="medium">Média</option>
        <option value="high">Alta</option>
        <option value="urgent">Urgente</option>
      </Select>
      <Select
        value={task.owner}
        onChange={(event) => void onPatch(task.id, { owner: Number(event.target.value) })}
      >
        {members.map((member) => (
          <option key={member.id} value={member.id}>
            {member.first_name || member.username}
          </option>
        ))}
      </Select>
      <DatePicker
        value={task.due_date ?? ''}
        projectId={task.project}
        minDate={task.start_date ?? undefined}
        showRelative
        completedAt={task.completed_at}
        onChange={(iso) => void onPatch(task.id, { due_date: iso || null })}
      />
    </div>
  )
}
