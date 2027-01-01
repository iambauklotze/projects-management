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
  cycle: number | null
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

export type ProjectView = 'board' | 'list' | 'timeline' | 'calendar' | 'health' | 'risks' | 'retro'
export type Confidence = 'on_track' | 'at_risk' | 'off_track'
export type HealthStatus = 'clear' | 'at_risk' | 'critical'

export interface KeyResult {
  id: number
  objective: number
  title: string
  unit: string
  start_value: string
  target_value: string
  current_value: string
  progress_mode: 'manual' | 'derived'
  confidence: Confidence
  progress_percent: number
}

export interface Objective {
  id: number
  title: string
  description: string
  status: string
  start_date: string | null
  target_date: string | null
  project_ids: number[]
  key_results: KeyResult[]
  progress_percent: number
}

export interface HealthSummary {
  id: number
  name: string
  category: Category
  status: HealthStatus
  progress_percent: number
  reasons: string[]
  rule: string
}

export interface ProjectHealth {
  status: HealthStatus
  rule: string
  reasons: string[]
  progress_percent: number
  metrics: Metrics
  overdue_tasks: Array<{ id: number; title: string; due_date: string }>
  blocked_tasks: Array<{ id: number; title: string }>
  dependency_conflicts: Array<{ id: number; title: string }>
  bottlenecks: {
    over_wip_columns: Array<{ id: number; name: string; count: number; wip_limit: number | null }>
    oldest_in_progress: Array<{ id: number; title: string; started_at: string; column: string }>
  }
  upcoming_deadlines: Array<{ id: number; title: string; due_date: string }>
  milestones: Array<{ id: number; title: string; due_date: string | null; completed: boolean; slipped: boolean }>
  key_results: Array<{ id: number; title: string; confidence: Confidence; progress_percent: number }>
  throughput_weeks: Array<{ week_start: string; completed: number }>
  objectives: Array<{ id: number; title: string; progress_percent: number }>
}

export interface Risk {
  id: number
  project: number
  title: string
  description: string
  likelihood: 'low' | 'medium' | 'high'
  impact: 'low' | 'medium' | 'high'
  mitigation: string
  strategy: 'avoid' | 'mitigate' | 'transfer' | 'accept'
  review_date: string | null
  exposure: number
  status: 'open' | 'mitigating' | 'closed' | 'materialized'
  owner: number
}

export interface Cycle {
  id: number
  project: number
  name: string
  goal: string
  starts_on: string
  ends_on: string
  status: 'planned' | 'active' | 'closed'
}

export interface RetroAction {
  id: number
  title: string
  task: number | null
}

export interface Retrospective {
  id: number
  project: number
  cycle: number | null
  went_well: string
  to_improve: string
  actions: string
  evidence: {
    completed_tasks: number
    unfinished_tasks: number
    blocked_tasks: number
    materialized_risks: number
  }
  action_items: RetroAction[]
  created_at: string
}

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
