import { useMemo, useState } from 'react';
import { ExternalLink, Search, X } from 'lucide-react';
import type { CategoryId, SizeLabel, SizeRecord } from '../types/size';
import { BRAND_BY_ID, SIZE_BRANDS } from '../data/brands';
import { CATEGORY_BY_ID } from '../data/categories';
import { checkSuffix, displayLabel, rangeStatus } from '../lib/convert';
import { formatNumber, parseUserInput, sameNumber, type ParsedInput } from '../lib/parse';
import { hostOf, rangeText } from '../lib/display';
import { useAppState } from '../state/AppState';
import { BrandSelector, CategorySelector } from '../components/Selectors';
import { Callout, cx, Pill, StatusBadge } from '../components/ui';
import { PageTitle } from '../components/Shell';

interface Col {
  key: string;
  label: string;
  get: (r: SizeRecord) => string | null;
}

const lab = (v: SizeLabel | null) => (v ? displayLabel(v) : null);
const num = (n: number | null) => (n == null ? null : formatNumber(n));

function columnsFor(rows: SizeRecord[], category: CategoryId): Col[] {
  const any = (f: (r: SizeRecord) => unknown) => rows.some((r) => f(r) != null);
  const cols: Col[] = [];
  const kids = rows[0]?.usBasis === 'kids';
  const usM: Col = { key: 'usMen', label: kids ? 'US hombre' : 'US hombre', get: (r) => lab(r.usMen) };
  const usW: Col = { key: 'usWomen', label: 'US mujer', get: (r) => lab(r.usWomen) };
  if (kids) cols.push({ key: 'us', label: 'US niños', get: (r) => lab(r.us) });
  if (category === 'mujeres') {
    if (any((r) => r.usWomen)) cols.push(usW);
    if (any((r) => r.usMen)) cols.push(usM);
  } else {
    if (any((r) => r.usMen)) cols.push(usM);
    if (any((r) => r.usWomen)) cols.push(usW);
  }
  if (any((r) => r.uk)) cols.push({ key: 'uk', label: 'UK', get: (r) => lab(r.uk) });
  if (any((r) => r.eur)) cols.push({ key: 'eur', label: 'EUR', get: (r) => lab(r.eur) });
  if (any((r) => r.chl)) cols.push({ key: 'chl', label: 'CHL (Chile)', get: (r) => lab(r.chl) });
  if (any((r) => r.cmLabel)) cols.push({ key: 'cm', label: 'CM etiqueta', get: (r) => num(r.cmLabel) });
  if (any((r) => r.jpMm)) cols.push({ key: 'jp', label: 'JP (mm)', get: (r) => num(r.jpMm) });
  if (any((r) => r.footLengthCm)) cols.push({ key: 'foot', label: 'CM pie', get: (r) => num(r.footLengthCm) });
  if (any((r) => r.footLengthIn)) cols.push({ key: 'footIn', label: 'Pie (in)', get: (r) => r.footLengthIn });
  const extraKeys = [...new Set(rows.flatMap((r) => Object.keys(r.extras)))];
  for (const k of extraKeys) {
    const label = rows.find((r) => r.extras[k])?.extras[k].label ?? k;
    cols.push({ key: `x:${k}`, label, get: (r) => r.extras[k]?.value ?? null });
  }
  return cols;
}

/** ¿La fila contiene la talla buscada en algún sistema (o en el sistema indicado)? */
function rowMatches(r: SizeRecord, q: ParsedInput): boolean {
  const labels: [string, SizeLabel | null][] = [
    ['US', r.usMen],
    ['US', r.usWomen],
    ['US', r.us],
    ['EUR', r.eur],
    ['UK', r.uk],
    ['EUR', r.chl],
  ];
  for (const [sys, l] of labels) {
    if (!l || (q.system && q.system !== sys)) continue;
    if (sameNumber(l.value, q.value) && checkSuffix(r, l, q.suffix).ok) return true;
  }
  if (q.suffix) return false;
  if (!q.system || q.system === 'CM') {
    if (r.cmLabel != null && sameNumber(r.cmLabel, q.value)) return true;
    if (r.footLengthCm != null && sameNumber(r.footLengthCm, q.value)) return true;
  }
  return false;
}

function TableCard({ rows, categories, query, onlyMatches }: { rows: SizeRecord[]; categories: CategoryId[]; query: ParsedInput | null; onlyMatches: boolean }) {
  const { prefs, records } = useAppState();
  const first = rows[0];
  const category = categories[0];
  const cols = useMemo(() => columnsFor(rows, category), [rows, category]);
  const shown = query && onlyMatches ? rows.filter((r) => rowMatches(r, query)) : rows;
  const rText = rangeText(category, prefs.ranges);
  const conflicts = rows.filter((r) => r.status === 'conflict').length;
  const partnerTitle = first.pairedTableIds.length
    ? records.find((x) => x.brand === first.brand && x.category === category && first.pairedTableIds.includes(x.tableId))?.tableTitle
    : undefined;
  if (query && onlyMatches && shown.length === 0) return null;

  return (
    <article className="card overflow-hidden">
      <header className="space-y-1.5 border-b border-zinc-200 p-3.5 dark:border-zinc-800">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-black">{first.tableTitle}</h3>
          <StatusBadge status={rows.find((r) => r.status !== 'conflict')?.status ?? 'conflict'} />
          {conflicts > 0 && <StatusBadge status="conflict" label={`${conflicts} fila(s) con conflicto`} />}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <Pill key={c}>{CATEGORY_BY_ID[c].label}</Pill>
          ))}
          <Pill tone="muted">{first.region}</Pill>
          <Pill tone="muted">Verificado {first.verifiedAt}</Pill>
        </div>
        {first.cmLabelMeaning && <p className="text-xs text-zinc-600 dark:text-zinc-300">📏 CM etiqueta: {first.cmLabelMeaning}</p>}
        {first.footLengthMeaning && <p className="text-xs text-zinc-600 dark:text-zinc-300">🦶 CM pie: {first.footLengthMeaning}</p>}
        {!first.footLengthMeaning && rows.every((r) => r.footLengthCm == null) && (
          <p className="text-xs text-zinc-600 dark:text-zinc-300">🦶 CM pie: esta tabla no publica largo del pie.</p>
        )}
        {partnerTitle && (
          <p className="text-xs text-zinc-600 dark:text-zinc-300">
            🔗 Tabla complementaria de «{partnerTitle}»: misma talla US, otro sistema ({first.chl ? 'aquí CHL, allí EUR' : 'aquí EUR, allí CHL'}). CHL no es
            EUR; en los resultados ambas se muestran juntas, cada una con su fuente.
          </p>
        )}
        {(() => {
          const tableNotes = first.notes.filter((n) => rows.every((r) => r.notes.includes(n)));
          return tableNotes.length > 0 ? (
            <details className="text-xs text-zinc-600 dark:text-zinc-300">
              <summary className="cursor-pointer font-semibold">Notas ({tableNotes.length})</summary>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                {tableNotes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </details>
          ) : null;
        })()}
        <a href={first.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-2">
          <ExternalLink size={14} /> {first.sourceName} ({hostOf(first.sourceUrl)})
        </a>
      </header>
      <div className="max-h-[70dvh] overflow-auto">
        <table className="tabular w-full border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-zinc-100 dark:bg-zinc-800">
            <tr>
              {cols.map((c, i) => (
                <th
                  key={c.key}
                  scope="col"
                  className={cx(
                    'px-2.5 py-2 text-left text-[11px] font-bold whitespace-nowrap text-zinc-600 uppercase dark:text-zinc-300',
                    i === 0 && 'sticky left-0 bg-zinc-100 dark:bg-zinc-800',
                  )}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const match = query ? rowMatches(r, query) : false;
              const out = rangeStatus(r, prefs.ranges, records) === 'out';
              const conflict = r.status === 'conflict';
              return (
                <tr
                  key={r.id}
                  title={conflict ? r.notes[0] : out ? `Fuera del rango habitual de la tienda${rText ? ` (${rText})` : ''}` : undefined}
                  className={cx(
                    'border-t border-zinc-100 dark:border-zinc-800',
                    match ? 'bg-accent/25' : conflict ? 'bg-amber-50 dark:bg-amber-400/10' : out && 'text-zinc-400 dark:text-zinc-500',
                  )}
                >
                  {cols.map((c, i) => {
                    const v = c.get(r);
                    return (
                      <td
                        key={c.key}
                        className={cx(
                          'px-2.5 py-2 whitespace-nowrap',
                          i === 0 && 'sticky left-0 font-bold',
                          i === 0 && (match ? 'bg-accent/40' : conflict ? 'bg-amber-50 dark:bg-zinc-900' : 'bg-white dark:bg-zinc-900'),
                          v == null && 'text-zinc-300 dark:text-zinc-600',
                        )}
                      >
                        {v ?? '—'}
                        {i === 0 && conflict && <span className="ml-1 text-amber-600" aria-label="conflicto en la fuente">⚠</span>}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="border-t border-zinc-100 px-3.5 py-2 text-[11px] text-zinc-500 dark:border-zinc-800">
        — = la fuente no publica el dato (No verificado). Filas grises: fuera del rango de la tienda. ⚠ = conflicto en la fuente.
      </p>
    </article>
  );
}

export default function GuidesPage({ params }: { params: URLSearchParams }) {
  const { prefs, records } = useAppState();
  const pb = params.get('b');
  const [brand, setBrand] = useState<string>(pb && BRAND_BY_ID[pb]?.hasSizeTables ? pb : BRAND_BY_ID[prefs.brand]?.hasSizeTables ? prefs.brand : SIZE_BRANDS[0].id);
  const pc = params.get('c');
  const [category, setCategory] = useState<CategoryId | 'all'>(pc && pc in CATEGORY_BY_ID ? (pc as CategoryId) : prefs.category);
  const [text, setText] = useState('');
  const [onlyMatches, setOnlyMatches] = useState(true);
  const query = text.trim() ? parseUserInput(text) : null;

  const tables = useMemo(() => {
    const scoped = records.filter((r) => r.brand === brand && (category === 'all' || r.category === category));
    const map = new Map<string, { rows: SizeRecord[]; categories: CategoryId[] }>();
    for (const r of scoped) {
      let t = map.get(r.tableId);
      if (!t) {
        t = { rows: [], categories: [] };
        map.set(r.tableId, t);
      }
      if (!t.categories.includes(r.category)) t.categories.push(r.category);
      if (r.category === t.categories[0]) t.rows.push(r);
    }
    return [...map.entries()].map(([id, t]) => ({ id, ...t }));
  }, [records, brand, category]);

  const matchCount = query ? tables.reduce((n, t) => n + t.rows.filter((r) => rowMatches(r, query)).length, 0) : 0;
  const b = BRAND_BY_ID[brand];

  return (
    <div className="space-y-4">
      <PageTitle title="Guías de tallas" subtitle="Tablas oficiales completas, con su fuente." />
      <BrandSelector value={brand} onChange={setBrand} favorites={prefs.favoriteBrands} />
      <CategorySelector value={category} onChange={(c) => setCategory(c as CategoryId | 'all')} favorites={prefs.favoriteCategories} allOption="Todas" />

      <div className="relative">
        <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-zinc-400" />
        <input
          type="text"
          autoComplete="off"
          spellCheck={false}
          aria-label="Buscar talla en las tablas"
          placeholder="Buscar talla: 44 · US 10 · 28 cm · 3Y"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="field pr-11 pl-10"
        />
        {text && (
          <button type="button" aria-label="Borrar búsqueda" onClick={() => setText('')} className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400">
            <X size={18} />
          </button>
        )}
      </div>
      {text.trim() && (
        <div className="flex items-center justify-between gap-2 px-1 text-sm">
          <span className={cx('font-semibold', !query && 'text-amber-700 dark:text-amber-300')}>
            {query ? `${matchCount} fila(s) coinciden${query.system ? ` en ${query.system}` : ' en cualquier sistema'}` : 'No reconozco esa talla'}
          </span>
          {query && (
            <label className="flex min-h-9 items-center gap-2">
              <input type="checkbox" checked={onlyMatches} onChange={(e) => setOnlyMatches(e.target.checked)} className="h-5 w-5 accent-zinc-900" />
              Solo coincidencias
            </label>
          )}
        </div>
      )}

      <Callout>
        <strong>CM etiqueta ≠ CM pie.</strong> «CM etiqueta» (CM/JP) es la talla nominal impresa en la caja. «CM pie» es la
        medida del pie que la marca asocia a esa talla. Cada tabla indica qué publica la marca.
      </Callout>
      {b?.tablesFrom && (
        <Callout>
          {b.name} no publica una tabla de calzado propia: se usan las tablas oficiales de {BRAND_BY_ID[b.tablesFrom].name} (marca matriz).
        </Callout>
      )}

      <div className="space-y-4">
        {tables.map((t) => (
          <TableCard key={t.id} rows={t.rows} categories={t.categories} query={query} onlyMatches={onlyMatches} />
        ))}
        {tables.length === 0 && <p className="text-sm text-zinc-500">No hay tablas para esta selección.</p>}
      </div>

      {b && b.guides.length > 0 && (
        <section className="card space-y-2 p-4">
          <h2 className="section-title">Guías oficiales de {b.name}</h2>
          <ul className="space-y-1.5">
            {b.guides.map((gd) => (
              <li key={gd.url}>
                <a href={gd.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm font-semibold underline underline-offset-2">
                  <ExternalLink size={14} /> {gd.label} <span className="font-normal text-zinc-500">({hostOf(gd.url)})</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
