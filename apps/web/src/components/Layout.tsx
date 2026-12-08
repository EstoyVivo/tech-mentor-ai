import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import {
  LayoutDashboard, GraduationCap, Bot, Code2, MessagesSquare, LineChart, Library, Settings, LogOut, Moon, Sun, Monitor, Menu, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme, type Theme } from '../context/ThemeContext';
import { useStudyTimer } from '../hooks/useStudyTimer';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/tutor', label: 'AI Tutor', icon: Bot },
  { to: '/academy', label: 'Academia', icon: GraduationCap },
  { to: '/lab', label: 'Coding Lab', icon: Code2 },
  { to: '/interview', label: 'Entrevistas', icon: MessagesSquare },
  { to: '/analytics', label: 'Progreso', icon: LineChart },
  { to: '/knowledge', label: 'Knowledge Base', icon: Library },
];

function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  const opts: { v: Theme; icon: typeof Sun; label: string }[] = [
    { v: 'light', icon: Sun, label: 'Claro' },
    { v: 'dark', icon: Moon, label: 'Oscuro' },
    { v: 'system', icon: Monitor, label: 'Sistema' },
  ];
  return (
    <div className="flex rounded-lg border border-border bg-surface p-0.5">
      {opts.map(({ v, icon: Icon, label }) => (
        <button key={v} onClick={() => setTheme(v)} title={label} aria-label={`Tema ${label}`}
          className={clsx('flex flex-1 items-center justify-center rounded-md py-1', theme === v ? 'bg-surface-2 text-fg' : 'text-subtle hover:text-fg')}>
          <Icon className="size-3.5" />
        </button>
      ))}
    </div>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { profile, signOut, session } = useAuth();
  const name = profile?.display_name || session?.user.email || '';
  return (
    <div className="flex h-full flex-col gap-1 p-3">
      <div className="mb-4 flex items-center gap-2.5 px-2 pt-1">
        <div className="flex size-7 items-center justify-center rounded-lg bg-accent text-[13px] font-bold text-accent-fg">TM</div>
        <div className="leading-tight">
          <div className="text-[13px] font-semibold tracking-tight">TECH MENTOR</div>
          <div className="text-[11px] text-subtle">AI · Interview Prep</div>
        </div>
      </div>
      <nav className="flex flex-col gap-0.5">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} onClick={onNavigate}
            className={({ isActive }) => clsx('flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
              isActive ? 'bg-surface text-fg shadow-soft ring-1 ring-border' : 'text-muted hover:bg-surface/60 hover:text-fg')}>
            <Icon className="size-4" /> {label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto flex flex-col gap-2">
        <ThemeSwitch />
        <NavLink to="/settings" onClick={onNavigate}
          className={({ isActive }) => clsx('flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium', isActive ? 'bg-surface text-fg ring-1 ring-border' : 'text-muted hover:text-fg')}>
          <Settings className="size-4" /> Ajustes
        </NavLink>
        <div className="flex items-center gap-2 rounded-lg px-2.5 py-2">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">{name.slice(0, 1).toUpperCase()}</div>
          <div className="min-w-0 flex-1 truncate text-[13px]">{name}</div>
          <button onClick={signOut} className="text-subtle hover:text-fg" title="Cerrar sesión" aria-label="Cerrar sesión">
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function Layout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const { session } = useAuth();
  useStudyTimer(Boolean(session));
  useEffect(() => setOpen(false), [location.pathname]);
  const fullBleed = location.pathname.startsWith('/tutor') || location.pathname.startsWith('/interview/session') || /^\/lab\/.+/.test(location.pathname);

  return (
    <div className="flex h-full">
      <aside className="hidden w-60 shrink-0 border-r border-border bg-bg md:block">
        <Sidebar />
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <aside className="animate-fade-up absolute inset-y-0 left-0 w-64 border-r border-border bg-bg">
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 items-center gap-3 border-b border-border px-4 md:hidden">
          <button onClick={() => setOpen(!open)} aria-label="Menú">{open ? <X className="size-5" /> : <Menu className="size-5" />}</button>
          <span className="text-sm font-semibold">TECH MENTOR AI</span>
        </header>
        <main className={clsx('min-h-0 flex-1', fullBleed ? 'overflow-hidden' : 'overflow-y-auto')}>
          {fullBleed ? <Outlet /> : <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8"><Outlet /></div>}
        </main>
      </div>
    </div>
  );
}
