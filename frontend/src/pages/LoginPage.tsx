import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/useAuth'
import { Logo } from '../components/brand/Logo'
import { Button } from '../components/ui/Button'
import { Input, Label } from '../components/ui/Input'
import { APP_NAME } from '../lib/brand'
import { useTheme } from '../theme/useTheme'

export function LoginPage() {
  const { user, loading, login } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!loading && user) return <Navigate to="/" replace />

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      await login(username, password)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Falha ao entrar.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login-hero relative min-h-screen overflow-hidden text-[var(--color-ink)]">
      <div className="relative z-10 flex min-h-screen flex-col px-6 py-8 md:px-12">
        <div className="flex items-center justify-between">
          <Logo />
          <Button variant="ghost" onClick={toggleTheme} aria-label="Alternar tema">
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </Button>
        </div>
        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-12 py-16 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl">
            <p className="kicker text-[var(--color-accent)]">01 — Gestão de projetos</p>
            <h1 className="heading mt-4 text-4xl md:text-6xl">O trabalho visível, sem relatório manual.</h1>
            <p className="mt-5 max-w-md text-sm leading-7 text-[var(--color-muted)]">
              Projetos, fluxo, riscos e metas no mesmo lugar. O progresso sai do que foi feito.
            </p>
          </div>
          <form className="w-full max-w-sm space-y-4 border border-white/20 bg-black/40 p-6" onSubmit={(event) => void onSubmit(event)}>
            <div>
              <h2 className="heading text-2xl">Entrar</h2>
              <p className="mt-2 text-[13px] text-[var(--color-muted)]">Use a conta do seu espaço de trabalho.</p>
            </div>
            <div>
              <Label htmlFor="username">Usuário</Label>
              <Input id="username" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required />
            </div>
            <div>
              <Label htmlFor="password">Senha</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>
            {error ? <p className="text-[13px] text-[var(--color-rose)]">{error}</p> : null}
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Entrando…' : 'Entrar'}
            </Button>
          </form>
        </div>
        <p className="kicker text-[var(--color-muted)]">{APP_NAME}</p>
      </div>
    </div>
  )
}
