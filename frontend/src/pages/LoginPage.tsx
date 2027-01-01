import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Input, Label } from '../components/ui/Input'
import { useTheme } from '../theme/ThemeContext'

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
    <div className="grid min-h-screen place-items-center px-4">
      <Card className="animate-rise w-full max-w-md p-8">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-[var(--color-accent)]">Nexo</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">Entrar</h1>
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              Projetos acadêmicos, profissionais e pessoais, com fluxo visível.
            </p>
          </div>
          <Button variant="ghost" onClick={toggleTheme}>
            {theme === 'dark' ? 'Claro' : 'Escuro'}
          </Button>
        </div>
        <form className="space-y-4" onSubmit={(event) => void onSubmit(event)}>
          <div>
            <Label htmlFor="username">Usuário</Label>
            <Input
              id="username"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />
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
          {error ? <p className="text-sm text-[var(--color-rose)]">{error}</p> : null}
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Entrando…' : 'Entrar'}
          </Button>
        </form>
      </Card>
    </div>
  )
}
