import { useEffect, useId, type ReactNode } from 'react';
import { BadgeCheck, CircleX, Info, TriangleExclamationPoint, X } from 'lucide-react';
import type { ValidationStatus } from '../types/size';
import { STATUS_INFO } from '../lib/display';

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

// ---------- Selector segmentado ----------

export interface SegOption<T extends string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
  title?: string;
  /** Nombre accesible cuando la etiqueta visual es compuesta (p. ej. «CM» + «etiqueta»). */
  ariaLabel?: string;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md',
}: {
  options: SegOption<T>[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel: string;
  size?: 'md' | 'sm';
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="flex w-full rounded-xl border border-zinc-300 bg-zinc-200/70 p-1 dark:border-zinc-700 dark:bg-zinc-800/70"
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={o.ariaLabel}
            disabled={o.disabled}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={cx(
              'flex-1 rounded-lg font-bold transition-colors disabled:opacity-35',
              size === 'md' ? 'min-h-11 text-base' : 'min-h-9 text-sm',
              on
                ? 'bg-zinc-900 text-white shadow dark:bg-accent dark:text-zinc-950'
                : 'text-zinc-600 active:bg-zinc-300 dark:text-zinc-300 dark:active:bg-zinc-700',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// ---------- Estado de validación ----------

const TONE: Record<string, string> = {
  ok: 'bg-green-100 text-green-800 ring-green-600/30 dark:bg-green-500/15 dark:text-green-300 dark:ring-green-400/30',
  info: 'bg-zinc-100 text-zinc-700 ring-zinc-400/40 dark:bg-zinc-800 dark:text-zinc-200 dark:ring-zinc-600',
  warn: 'bg-amber-100 text-amber-900 ring-amber-500/40 dark:bg-amber-400/15 dark:text-amber-200 dark:ring-amber-400/30',
  muted: 'bg-zinc-100 text-zinc-500 ring-zinc-300 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700',
};

export function StatusBadge({ status, label }: { status: ValidationStatus; label?: string }) {
  const info = STATUS_INFO[status];
  const Icon = info.tone === 'ok' ? BadgeCheck : info.tone === 'warn' ? TriangleExclamationPoint : info.tone === 'muted' ? CircleX : Info;
  return (
    <span
      title={info.help}
      className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset', TONE[info.tone])}
    >
      <Icon size={13} aria-hidden />
      {label ?? info.label}
    </span>
  );
}

export function Pill({ tone = 'info', children, title }: { tone?: 'ok' | 'info' | 'warn' | 'muted'; children: ReactNode; title?: string }) {
  return (
    <span title={title} className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset', TONE[tone])}>
      {children}
    </span>
  );
}

// ---------- Hoja inferior (modal) ----------

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="presentation">
      <button type="button" aria-label="Cerrar" className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className="animate-pop pb-safe relative max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl dark:bg-zinc-900"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 id={id} className="text-lg font-bold">
            {title}
          </h2>
          <button type="button" onClick={onClose} className="btn btn-ghost -mt-1 -mr-1 min-h-10 px-2.5" aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ---------- Aviso ----------

export function Callout({ tone = 'info', icon, children }: { tone?: 'info' | 'warn' | 'ok'; icon?: ReactNode; children: ReactNode }) {
  const cls =
    tone === 'warn'
      ? 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-100'
      : tone === 'ok'
        ? 'border-green-300 bg-green-50 text-green-950 dark:border-green-400/30 dark:bg-green-400/10 dark:text-green-100'
        : 'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-300';
  return (
    <div className={cx('flex gap-2 rounded-xl border p-3 text-sm leading-snug', cls)}>
      {icon ?? (tone === 'warn' ? <TriangleExclamationPoint size={18} className="mt-0.5 shrink-0" /> : <Info size={18} className="mt-0.5 shrink-0" />)}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function ExternalA({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cx('underline decoration-zinc-400 underline-offset-2', className)}>
      {children}
    </a>
  );
}

/** Copia texto al portapapeles (con alternativa para navegadores sin API Clipboard). */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
