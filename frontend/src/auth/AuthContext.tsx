import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, ensureCsrf } from '../api/client'
import type { User } from '../api/types'
import { AuthContext, type AuthContextValue } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        await ensureCsrf()
        const me = await api<User>('/api/auth/me/')
        if (active) setUser(me)
      } catch {
        if (active) setUser(null)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      login: async (username, password) => {
        await ensureCsrf()
        const logged = await api<User>('/api/auth/login/', {
          method: 'POST',
          body: JSON.stringify({ username, password }),
        })
        setUser(logged)
      },
      logout: async () => {
        await api('/api/auth/logout/', { method: 'POST' })
        setUser(null)
      },
    }),
    [user, loading],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
