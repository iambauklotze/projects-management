import { Link, Outlet } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import { useTheme } from '../../theme/useTheme'
import { Button } from '../ui/Button'

export function AppShell() {
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-[var(--color-line)] bg-[color-mix(in_srgb,var(--color-paper)_86%,transparent)] backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-[var(--color-accent)] text-sm text-white dark:text-[#06211e]">
              N
            </span>
            Nexo
          </Link>
          <Link to="/metas" className="rounded-xl px-3 py-2 text-sm font-medium text-[var(--color-ink)] hover:bg-[var(--color-accent-soft)]">
            Metas
          </Link>
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={toggleTheme} aria-label="Alternar tema">
              {theme === 'dark' ? 'Claro' : 'Escuro'}
            </Button>
            <span className="hidden text-sm text-[var(--color-muted)] sm:inline">{user?.username}</span>
            <Button variant="secondary" onClick={() => void logout()}>
              Sair
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <Outlet />
      </main>
    </div>
  )
}
