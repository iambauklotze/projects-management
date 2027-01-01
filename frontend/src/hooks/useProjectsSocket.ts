import { useEffect, useRef } from 'react'

export function useProjectsSocket(projectIds: number[], onEvent: () => void) {
  const handler = useRef(onEvent)
  const key = projectIds.slice().sort((a, b) => a - b).join(',')

  useEffect(() => {
    handler.current = onEvent
  }, [onEvent])

  useEffect(() => {
    if (!key) return
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const sockets = key.split(',').map((id) => {
      const socket = new WebSocket(`${protocol}://${window.location.host}/ws/projects/${id}/`)
      socket.onmessage = () => handler.current()
      return socket
    })
    return () => {
      sockets.forEach((socket) => socket.close())
    }
  }, [key])
}
