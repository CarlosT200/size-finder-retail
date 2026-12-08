import { useState, type ReactNode } from 'react';
import { ExternalLink, Monitor, Moon, RefreshCw, RotateCcw, Star, Sun, Trash } from 'lucide-react';
import type { CategoryId } from '../types/size';
import { BRANDS, SIZE_BRANDS } from '../data/brands';
import { CATEGORIES, DEFAULT_RANGES } from '../data/categories';
import { BUNDLED_CATALOG } from '../data/catalog';
import { formatNumber, parseNumber } from '../lib/parse';
import { hostOf } from '../lib/display';
import { idbDel, KEYS, type ThemePref } from '../services/storage';
import { useAppState } from '../state/AppState';
import { InstallInstructions } from '../components/InstallInstructions';
import { Callout, cx, Segmented } from '../components/ui';
import { PageTitle } from '../components/Shell';
import { routeHref } from '../hooks/useHashRoute';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card space-y-3 p-4">
      <h2 className="section-title">{title}</h2>
      {children}
    </section>
  );
}

function RangeInput({ value, onCommit, label }: { value: number | null; onCommit: (v: number | null) => boolean; label: string }) {
  const [text, setText] = useState(value == null ? '' : formatNumber(value));
  const [bad, setBad] = useState(false);
  const commit = () => {
    const t = text.trim();
    const v = t ? parseNumber(t) : null;
    if (t && v == null) return setBad(true);
    const ok = onCommit(v);
    setBad(!ok);
    if (ok) setText(v == null ? '' : formatNumber(v));
  };
  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={label}
      placeholder="—"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      className={cx('field tabular min-h-11 w-full px-3 text-center font-bold', bad && 'border-red-500 ring-2 ring-red-500/30')}
    />
  );
}

export default function SettingsPage() {
  const { prefs, updatePrefs, resetPrefs, history, clearHistory, catalog, catalogSource, lastCatalogCheck, checkUpdates, resetCatalog, online, toast } =
    useAppState();
  const [checking, setChecking] = useState(false);
  const [rangeKey, setRangeKey] = useState(0);

  const setRange = (c: CategoryId, side: 'min' | 'max' | 'minUs', v: number | null): boolean => {
    const cur = prefs.ranges[c];
    const next = { ...cur, [side]: v };
    if (next.min != null && next.max != null && next.min > next.max) {
      toast('El mínimo no puede ser mayor que el máximo');
      return false;
    }
    updatePrefs((p) => ({ ranges: { ...p.ranges, [c]: next } }));
    return true;
  };

  const toggle = <T extends string>(list: T[], id: T) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const onCheck = async () => {
    setChecking(true);
    const r = await checkUpdates();
    setChecking(false);
    toast(
      r.status === 'updated'
        ? `Catálogo actualizado a v${r.catalog.version}`
        : r.status === 'current'
          ? 'El catálogo ya está al día'
          : r.status === 'offline'
            ? 'Sin conexión: se usa el catálogo guardado'
            : `No se pudo comprobar: ${r.message}`,
    );
  };

  return (
    <div className="space-y-4">
      <PageTitle title="Ajustes" />

      <Section title="Apariencia">
        <Segmented<ThemePref>
          ariaLabel="Tema"
          value={prefs.theme}
          onChange={(t) => updatePrefs({ theme: t })}
          options={[
            { value: 'system', label: <span className="flex items-center justify-center gap-1.5"><Monitor size={16} /> Auto</span> },
            { value: 'light', label: <span className="flex items-center justify-center gap-1.5"><Sun size={16} /> Claro</span> },
            { value: 'dark', label: <span className="flex items-center justify-center gap-1.5"><Moon size={16} /> Oscuro</span> },
          ]}
        />
      </Section>

      <Section title="Instalar en el teléfono">
        <InstallInstructions />
      </Section>

      <Section title="Rangos habituales de la tienda">
        <p className="text-sm text-zinc-600 dark:text-zinc-300">
          Definen qué tallas se muestran primero. Las equivalencias oficiales fuera del rango no se borran: se marcan como «fuera del rango».
          Valores en EUR, salvo el mínimo de Mujeres, que va en US mujer y se compara con la tabla oficial de cada marca.
        </p>
        <div key={rangeKey} className="space-y-2">
          <div className="grid grid-cols-[1fr_5.5rem_5.5rem] gap-2 px-1 text-xs font-bold text-zinc-500 uppercase">
            <span>Categoría</span>
            <span className="text-center">Mín.</span>
            <span className="text-center">Máx.</span>
          </div>
          {CATEGORIES.map((c) => {
            const usMin = c.minUnit === 'US';
            return (
              <div key={c.id} className="grid grid-cols-[1fr_5.5rem_5.5rem] items-center gap-2">
                <span className="text-sm font-semibold">
                  {c.label}
                  {c.id === 'unisex' && <span className="block text-xs font-normal text-zinc-500">vacío = sin límite</span>}
                  {usMin && <span className="block text-xs font-normal text-zinc-500">mín. US mujer · máx. EUR</span>}
                </span>
                <RangeInput
                  label={usMin ? `${c.label} mínimo (US mujer)` : `${c.label} mínimo`}
                  value={usMin ? (prefs.ranges[c.id].minUs ?? null) : prefs.ranges[c.id].min}
                  onCommit={(v) => setRange(c.id, usMin ? 'minUs' : 'min', v)}
                />
                <RangeInput label={`${c.label} máximo`} value={prefs.ranges[c.id].max} onCommit={(v) => setRange(c.id, 'max', v)} />
              </div>
            );
          })}
        </div>
        <label className="flex min-h-10 items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-5 w-5 accent-zinc-900"
            checked={prefs.showOutOfRange}
            onChange={(e) => updatePrefs({ showOutOfRange: e.target.checked })}
          />
          Mostrar siempre las tallas fuera del rango
        </label>
        <button
          type="button"
          className="btn btn-ghost w-full"
          onClick={() => {
            updatePrefs({ ranges: structuredClone(DEFAULT_RANGES) });
            setRangeKey((k) => k + 1);
            toast('Rangos restaurados');
          }}
        >
          <RotateCcw size={16} /> Restaurar rangos por defecto
        </button>
      </Section>

      <Section title="Favoritos">
        <p className="text-sm text-zinc-600 dark:text-zinc-300">Las marcas y categorías favoritas aparecen primero.</p>
        <div className="flex flex-wrap gap-2">
          {SIZE_BRANDS.map((b) => {
            const on = prefs.favoriteBrands.includes(b.id);
            return (
              <button key={b.id} type="button" aria-pressed={on} onClick={() => updatePrefs((p) => ({ favoriteBrands: toggle(p.favoriteBrands, b.id) }))} className={cx('chip', on ? 'chip-on' : 'chip-off')}>
                <Star size={13} className={cx(on && 'fill-current')} /> {b.short}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => {
            const on = prefs.favoriteCategories.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => updatePrefs((p) => ({ favoriteCategories: toggle(p.favoriteCategories, c.id) }))}
                className={cx('chip', on ? 'chip-on' : 'chip-off')}
              >
                <Star size={13} className={cx(on && 'fill-current')} /> {c.label}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Catálogo de tallas">
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="font-semibold">Versión</dt>
          <dd className="tabular">
            {catalog.version} {catalogSource === 'updated' ? '(actualizado)' : '(incluido en la app)'}
          </dd>
          <dt className="font-semibold">Tablas</dt>
          <dd>{catalog.brands.reduce((n, b) => n + b.tables.length, 0)} tablas oficiales · {catalog.brands.length} marcas + Jordan (tablas Nike)</dd>
          <dt className="font-semibold">Última revisión</dt>
          <dd>{lastCatalogCheck ? new Date(lastCatalogCheck).toLocaleString('es-CL') : 'Nunca'}</dd>
          <dt className="font-semibold">Conexión</dt>
          <dd>{online ? 'En línea' : 'Sin conexión (todo funciona con las tablas guardadas)'}</dd>
        </dl>
        <button type="button" className="btn btn-dark w-full" disabled={checking || !online} onClick={onCheck}>
          <RefreshCw size={16} className={cx(checking && 'animate-spin')} /> Buscar actualización del catálogo
        </button>
        {catalogSource === 'updated' && (
          <button
            type="button"
            className="btn btn-ghost w-full"
            onClick={async () => {
              await resetCatalog();
              toast(`Catálogo incluido v${BUNDLED_CATALOG.version}`);
            }}
          >
            Volver al catálogo incluido
          </button>
        )}
      </Section>

      <Section title="Fuentes oficiales">
        <p className="text-sm text-zinc-600 dark:text-zinc-300">
          Cada equivalencia proviene de estas tablas oficiales (detalle, fechas y limitaciones en <code>DATA_SOURCES.md</code> del proyecto).
          Las tablas completas están en{' '}
          <a className="font-semibold underline" href={routeHref('guias')}>
            Guías
          </a>
          .
        </p>
        <ul className="space-y-2.5 text-sm">
          {BRANDS.filter((b) => b.guides.length).map((b) => (
            <li key={b.id}>
              <div className="font-bold">{b.name}</div>
              <div className="flex flex-wrap gap-x-3 gap-y-1">
                {b.guides.map((g) => (
                  <a key={g.url} href={g.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2">
                    <ExternalLink size={12} /> {g.label} <span className="text-zinc-500">({hostOf(g.url)})</span>
                  </a>
                ))}
              </div>
            </li>
          ))}
        </ul>
        <Callout>
          Salomon, On y Vans están preparadas para búsqueda por código; sus tablas de tallas aún no están cargadas (no se inventan
          equivalencias).
        </Callout>
      </Section>

      <Section title="Datos guardados en este dispositivo">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className="btn btn-ghost"
            disabled={history.length === 0}
            onClick={() => {
              clearHistory();
              toast('Historial borrado');
            }}
          >
            <Trash size={16} /> Historial ({history.length})
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={async () => {
              await idbDel(KEYS.quiz);
              toast('Progreso de aprendizaje borrado');
            }}
          >
            <Trash size={16} /> Aprendizaje
          </button>
        </div>
        <button
          type="button"
          className="btn w-full border border-red-300 text-red-700 active:bg-red-50 dark:border-red-500/40 dark:text-red-300"
          onClick={async () => {
            if (!window.confirm('¿Restaurar todos los ajustes, favoritos, historial y progreso a los valores por defecto?')) return;
            resetPrefs();
            clearHistory();
            await idbDel(KEYS.quiz);
            setRangeKey((k) => k + 1);
            toast('Valores por defecto restaurados');
          }}
        >
          <RotateCcw size={16} /> Restaurar valores por defecto
        </button>
        <p className="text-xs text-zinc-500">
          Todo se guarda solo en este dispositivo (localStorage e IndexedDB). La app no usa cuentas, no envía datos personales y no tiene
          servicios de pago.
        </p>
      </Section>

      <p className="pb-2 text-center text-xs text-zinc-400">
        SIZE FINDER — RETAIL · Herramienta de consulta de tallas para vendedores. No es una tienda ni un inventario. Las equivalencias
        dependen del modelo: ante dudas, verifica la ficha oficial del producto.
      </p>
    </div>
  );
}
