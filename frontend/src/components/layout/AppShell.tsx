import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  LogOut,
  Moon,
  Plus,
  Search,
  Star,
  Sun,
  Target,
} from 'lucide-react'
import { api } from '../../api/client'
import type { Category, Paginated, Project } from '../../api/types'
import { useAuth } from '../../auth/useAuth'
import { readFavorites, toggleFavorite } from '../../lib/favorites'
import { APP_NAME } from '../../lib/brand'
import { categoryLabel } from '../../lib/labels'
import { useTheme } from '../../theme/useTheme'
import { Logo } from '../brand/Logo'
import { Button } from '../ui/Button'
import { CommandPalette } from './CommandPalette'

const categoryDot: Record<Category, string> = {
  academic: 'var(--color-academic)',
  professional: 'var(--color-professional)',
  personal: 'var(--color-personal)',
}

export function AppShell() {
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const location = useLocation()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(false)
  const [projects, setProjects] = useState<Project[]>([])
  const [favorites, setFavorites] = useState<number[]>(() => readFavorites())
  const [palette, setPalette] = useState(false)
  const [menu, setMenu] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    setMenu(false)
    void api<Paginated<Project>>('/api/projects/?page_size=100').then((data) => setProjects(data.results))
  }, [location.pathname])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPalette(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const grouped = useMemo(() => {
    const groups: Record<Category, Project[]> = { academic: [], professional: [], personal: [] }
    for (const project of projects) groups[project.category].push(project)
    return groups
  }, [projects])

  const crumbs = useMemo(() => {
    if (location.pathname === '/') return ['Projetos']
    if (location.pathname.startsWith('/metas')) return ['Metas']
    if (location.pathname.startsWith('/calendario')) return ['Calendário']
    const match = location.pathname.match(/^\/projects\/(\d+)/)
    if (match) {
      const project = projects.find((item) => item.id === Number(match[1]))
      return ['Projetos', project?.name ?? 'Projeto']
    }
    return [APP_NAME]
  }, [location.pathname, projects])

  const sidebar = (
    <aside
      className={`flex h-full flex-col border-r border-[var(--color-line)] bg-[var(--color-canvas)] ${
        collapsed ? 'w-14' : 'w-60'
      }`}
    >
      <div className="flex h-12 items-center justify-between px-3">
        <Link to="/" aria-label={APP_NAME}>
          <Logo compact={collapsed} />
        </Link>
        <button
          className="hidden text-[var(--color-muted)] md:inline"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? 'Expandir barra' : 'Recolher barra'}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-2 py-3 text-[12px]">
        <NavLink to="/" icon={<FolderKanban size={15} />} collapsed={collapsed} label="Projetos" active={location.pathname === '/'} />
        <NavLink to="/metas" icon={<Target size={15} />} collapsed={collapsed} label="Metas" active={location.pathname.startsWith('/metas')} />
        <NavLink
          to="/calendario"
          icon={<CalendarDays size={15} />}
          collapsed={collapsed}
          label="Calendário"
          active={location.pathname.startsWith('/calendario')}
        />
        {favorites.length && !collapsed ? (
          <div>
            <p className="kicker px-2 pb-1 text-[var(--color-muted)]">Favoritos</p>
            {projects
              .filter((project) => favorites.includes(project.id))
              .map((project) => (
                <ProjectLink key={project.id} project={project} />
              ))}
          </div>
        ) : null}
        {(Object.keys(grouped) as Category[]).map((category) =>
          grouped[category].length ? (
            <div key={category}>
              {!collapsed ? (
                <p className="kicker px-2 pb-1 text-[var(--color-muted)]">
                  {categoryLabel[category]}
                </p>
              ) : null}
              {grouped[category].map((project) => (
                <div key={project.id} className="group flex items-center">
                  <ProjectLink project={project} collapsed={collapsed} dot={categoryDot[category]} />
                  {!collapsed ? (
                    <button
                      className="mr-1 text-[var(--color-muted)] opacity-0 group-hover:opacity-100"
                      aria-label="Favoritar"
                      onClick={() => setFavorites(toggleFavorite(project.id))}
                    >
                      <Star size={13} fill={favorites.includes(project.id) ? 'currentColor' : 'none'} />
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null,
        )}
      </nav>
    </aside>
  )

  return (
    <div className="flex min-h-screen bg-[var(--color-canvas)]">
      <div className="hidden md:block">{sidebar}</div>
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setMobileOpen(false)} />
          <div className="relative h-full w-60">{sidebar}</div>
        </div>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 border-b border-[var(--color-line)] bg-[var(--color-canvas)] px-4">
          <button className="md:hidden" onClick={() => setMobileOpen(true)} aria-label="Abrir menu">
            <FolderKanban size={16} />
          </button>
          <p className="kicker min-w-0 truncate text-[var(--color-muted)]">
            {crumbs.map((crumb, index) => (
              <span key={crumb}>
                {index ? ' / ' : ''}
                <span className={index === crumbs.length - 1 ? 'text-[var(--color-ink)]' : ''}>{crumb}</span>
              </span>
            ))}
          </p>
          <button
            className="ml-auto flex h-8 items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-line)] px-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--color-muted)]"
            onClick={() => setPalette(true)}
          >
            <Search size={14} />
            <span className="hidden sm:inline">Buscar</span>
            <kbd className="hidden rounded border border-[var(--color-line)] px-1 font-mono text-[10px] sm:inline">⌘K</kbd>
          </button>
          <Button variant="ghost" onClick={() => navigate('/?novo=1')} aria-label="Novo projeto">
            <Plus size={15} />
          </Button>
          <div className="relative">
            <button
              className="flex h-8 items-center rounded-[var(--radius-sm)] px-2 text-[13px]"
              onClick={() => setMenu((value) => !value)}
            >
              {user?.username}
            </button>
            {menu ? (
              <div className="absolute right-0 z-30 mt-1 w-44 rounded-[var(--radius-md)] border border-[var(--color-line)] bg-[var(--color-canvas)] p-1">
                <button
                  className="flex w-full items-center gap-2 px-2 py-1.5 text-left text-[13px]"
                  onClick={() => {
                    toggleTheme()
                    setMenu(false)
                  }}
                >
                  {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
                  {theme === 'dark' ? 'Tema claro' : 'Tema escuro'}
                </button>
                <button
                  className="flex w-full items-center gap-2 px-2 py-1.5 text-left text-[13px]"
                  onClick={() => void logout()}
                >
                  <LogOut size={14} />
                  Sair
                </button>
              </div>
            ) : null}
          </div>
        </header>
        <main className="min-w-0 flex-1 overflow-auto p-5 md:p-8">
          <Outlet />
        </main>
      </div>
      <CommandPalette
        open={palette}
        onClose={() => setPalette(false)}
        projects={projects}
        onNewProject={() => navigate('/?novo=1')}
      />
    </div>
  )
}

function NavLink({
  to,
  icon,
  label,
  collapsed,
  active,
}: {
  to: string
  icon: ReactNode
  label: string
  collapsed: boolean
  active: boolean
}) {
  return (
    <Link
      to={to}
      className={`flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 ${
        active ? 'text-[var(--color-accent)]' : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
      }`}
    >
      {icon}
      {collapsed ? null : <span className="font-bold uppercase tracking-[0.14em]">{label}</span>}
    </Link>
  )
}

function ProjectLink({ project, collapsed, dot }: { project: Project; collapsed?: boolean; dot?: string }) {
  return (
    <Link
      to={`/projects/${project.id}`}
      className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-[var(--color-muted)] hover:text-[var(--color-ink)]"
      title={project.name}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: dot ?? 'var(--color-accent)' }} />
      {collapsed ? null : <span className="truncate">{project.name}</span>}
    </Link>
  )
}
