import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/useAuth'
import { Logo } from '../components/brand/Logo'
import { Button } from '../components/ui/Button'
import { Input, Label } from '../components/ui/Input'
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
    <div className="grid min-h-screen md:grid-cols-[1.1fr_0.9fr]">
      <section className="hidden flex-col justify-between bg-[#1F4E68] p-10 text-[#F3F4F3] md:flex">
        <span className="inline-flex items-center gap-2">
          <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="#F3F4F3" />
            <path d="M8 22V10h3.2l5.2 7.4V10H20v12h-3.1L11.6 14.4V22H8Z" fill="#1F4E68" />
            <circle cx="23.5" cy="11.5" r="2.2" fill="#7BA8C4" />
          </svg>
          <span className="heading text-[15px] font-semibold">Nexo</span>
        </span>
        <div>
          <h1 className="heading max-w-md text-4xl font-semibold leading-tight">O trabalho visível, sem relatório manual.</h1>
          <p className="mt-4 max-w-sm text-sm text-[#d5e2ea]">
            Projetos, fluxo, riscos e metas no mesmo lugar. O progresso sai do que foi feito.
          </p>
        </div>
        <p className="text-xs opacity-70">Nexo</p>
      </section>
      <section className="flex flex-col bg-[var(--color-canvas)] px-6 py-8">
        <div className="flex items-center justify-between md:justify-end">
          <span className="md:hidden">
            <Logo />
          </span>
          <Button variant="ghost" onClick={toggleTheme} aria-label="Alternar tema">
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </Button>
        </div>
        <form className="mx-auto mt-16 w-full max-w-sm space-y-4" onSubmit={(event) => void onSubmit(event)}>
          <div>
            <h2 className="heading text-2xl font-semibold">Entrar</h2>
            <p className="mt-1 text-[13px] text-[var(--color-muted)]">Use a conta do seu espaço de trabalho.</p>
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
      </section>
    </div>
  )
}
