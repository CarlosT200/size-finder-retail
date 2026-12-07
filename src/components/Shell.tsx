import { BookOpen, GraduationCap, Ruler, ScanLine, Search, Settings, WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { routeHref, type RouteId } from '../hooks/useHashRoute';
import { useAppState } from '../state/AppState';
import { cx } from './ui';

export function Header({ route }: { route: RouteId }) {
  const { online } = useAppState();
  return (
    <header className="pt-safe sticky top-0 z-30 bg-graphite text-white shadow-md">
      <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-3 px-4">
        <a href={routeHref('convertir')} className="flex items-baseline gap-2" aria-label="SIZE FINDER — RETAIL, inicio">
          <span className="text-lg font-black tracking-tight">
            SIZE<span className="text-accent">FINDER</span>
          </span>
          <span className="rounded bg-accent px-1.5 py-0.5 text-[10px] font-black tracking-widest text-zinc-950">RETAIL</span>
        </a>
        <div className="flex items-center gap-1">
          {!online && (
            <span className="flex items-center gap-1 rounded-full bg-zinc-700 px-2 py-1 text-xs font-semibold" title="Sin conexión: la conversión sigue funcionando">
              <WifiOff size={14} /> Offline
            </span>
          )}
          <a
            href={routeHref('ajustes')}
            aria-label="Ajustes"
            aria-current={route === 'ajustes' ? 'page' : undefined}
            className={cx('flex h-11 w-11 items-center justify-center rounded-xl', route === 'ajustes' ? 'bg-accent text-zinc-950' : 'active:bg-zinc-700')}
          >
            <Settings size={22} />
          </a>
        </div>
      </div>
    </header>
  );
}

const NAV: { id: RouteId; label: string; icon: ReactNode }[] = [
  { id: 'convertir', label: 'Convertir', icon: <Ruler size={22} /> },
  { id: 'buscar', label: 'Universal', icon: <Search size={22} /> },
  { id: 'guias', label: 'Guías', icon: <BookOpen size={22} /> },
  { id: 'codigo', label: 'Código', icon: <ScanLine size={22} /> },
  { id: 'aprender', label: 'Aprender', icon: <GraduationCap size={22} /> },
];

export function BottomNav({ route }: { route: RouteId }) {
  return (
    <nav
      aria-label="Secciones"
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-zinc-800 bg-graphite/95 text-zinc-300 backdrop-blur"
    >
      <ul className="mx-auto grid max-w-2xl grid-cols-5">
        {NAV.map((n) => {
          const on = n.id === route || (n.id === 'buscar' && route === 'comparar');
          return (
            <li key={n.id}>
              <a
                href={routeHref(n.id)}
                aria-current={on ? 'page' : undefined}
                className={cx('flex min-h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold', on ? 'text-accent' : 'active:text-white')}
              >
                <span className={cx('flex h-8 w-12 items-center justify-center rounded-full', on && 'bg-accent/15')}>{n.icon}</span>
                {n.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function Toast() {
  const { toastMessage } = useAppState();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-4">
      {toastMessage && (
        <div className="animate-pop rounded-full bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white shadow-lg ring-1 ring-zinc-700 dark:bg-zinc-100 dark:text-zinc-900">
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export function PageTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3 pt-4">
      <div>
        <h1 className="text-2xl font-black tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-zinc-500 dark:text-zinc-400">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}
