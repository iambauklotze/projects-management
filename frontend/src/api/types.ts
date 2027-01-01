export type Category = 'academic' | 'professional' | 'personal'
export type ProjectStatus = 'planning' | 'active' | 'paused' | 'completed' | 'cancelled'
export type Priority = 'low' | 'medium' | 'high' | 'urgent'

export interface User {
  id: number
  username: string
  email: string
  first_name: string
}

export interface BoardColumn {
  id: number
  name: string
  slug: string
  position: number
  wip_limit: number | null
  is_done: boolean
  is_blocked: boolean
  task_count: number
}

export interface ChecklistItem {
  id: number
  task: number
  title: string
  is_done: boolean
  position: number
}

export interface Task {
  id: number
  project: number
  column: number
  title: string
  description: string
  priority: Priority
  owner: number
  owner_detail: { id: number; username: string; first_name: string }
  start_date: string | null
  due_date: string | null
  position: number
  rank: number
  milestone: number | null
  milestone_title: string | null
  column_name: string
  project_name: string
  project_category: Category
  has_schedule_conflict: boolean
  started_at: string | null
  completed_at: string | null
  blocked_by_ids: number[]
  is_blocked: boolean
  checklist_items: ChecklistItem[]
  checklist_progress: { done: number; total: number }
  created_at: string
  updated_at: string
}

export interface ProjectMember {
  id: number
  username: string
  first_name: string
  role: string
}

export interface Project {
  id: number
  name: string
  description: string
  category: Category
  status: ProjectStatus
  start_date: string | null
  due_date: string | null
  objective: number | null
  uses_cycles: boolean
  owner: number
  columns: BoardColumn[]
  members: ProjectMember[]
  progress_percent: number
  task_counts: { total: number; completed: number }
  created_at: string
  updated_at: string
}

export interface Milestone {
  id: number
  project: number
  project_name: string
  project_category: Category
  title: string
  description: string
  due_date: string | null
  completed_at: string | null
  position: number
}

export type ProjectView = 'board' | 'list' | 'timeline' | 'calendar'

export interface Metrics {
  total_tasks: number
  completed_tasks: number
  in_progress_tasks: number
  blocked_tasks: number
  progress_percent: number
  lead_time_hours: number | null
  cycle_time_hours: number | null
  throughput_14d: number
  columns: Array<{
    id: number
    name: string
    slug: string
    count: number
    wip_limit: number | null
    over_wip: boolean
  }>
}

export interface HistoryEntry {
  id: number
  entity: string
  entity_id: number
  title: string
  history_type: string
  history_date: string
  history_user: string | null
  summary: string
}

export interface Paginated<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}
