import { useEffect, useRef } from 'react'

interface SocketMessage {
  event: string
  payload: unknown
}

export function useProjectSocket(projectId: number | null, onEvent: (message: SocketMessage) => void) {
  const handler = useRef(onEvent)

  useEffect(() => {
    handler.current = onEvent
  }, [onEvent])

  useEffect(() => {
    if (!projectId) return
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const socket = new WebSocket(`${protocol}://${window.location.host}/ws/projects/${projectId}/`)

    socket.onmessage = (event) => {
      try {
        handler.current(JSON.parse(event.data) as SocketMessage)
      } catch {
        // Ignora mensagens malformadas.
      }
    }

    return () => {
      socket.close()
    }
  }, [projectId])
}
