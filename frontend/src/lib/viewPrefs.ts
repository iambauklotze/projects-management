import type { ProjectView } from '../api/types'

const VIEWS: ProjectView[] = ['board', 'list', 'timeline', 'calendar', 'health', 'risks', 'retro']

export function readProjectView(projectId: number): ProjectView {
  const stored = localStorage.getItem(`magnetar:project-view:${projectId}`)
  return VIEWS.includes(stored as ProjectView) ? (stored as ProjectView) : 'board'
}

export function writeProjectView(projectId: number, view: ProjectView) {
  localStorage.setItem(`magnetar:project-view:${projectId}`, view)
}
