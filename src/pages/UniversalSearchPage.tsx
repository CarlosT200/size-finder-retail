import { useEffect, useMemo, useRef, useState } from 'react';
import { Link2, Search, X } from 'lucide-react';
import type { CategoryId, KidsSuffix, SizeSystem, UsGender } from '../types/size';
import { BRAND_BY_ID, SIZE_BRANDS } from '../data/brands';
import { CATEGORY_BY_ID } from '../data/categories';
import { displayLabel, gridOptions, kidsSuffixInAdultCategory, rangeStatus } from '../lib/convert';
import { compareBrands, type BrandComparison } from '../lib/compare';
import { groupRecords, type ResultGroup } from '../lib/results';
import { formatNumber, parseUserInput } from '../lib/parse';
import { availableSystems, resolveSystem } from '../lib/systems';
import { cmLabelText, footText, labelText, NOT_VERIFIED, rangeText, SYSTEM_HELP, SYSTEM_LABEL, SYSTEM_SHORT } from '../lib/display';
import { useAppState } from '../state/AppState';
import { BrandSelector, CategorySelector, CmExplainer, SystemSelector } from '../components/Selectors';
import { SizeGrid } from '../components/SizeGrid';
import { AltRow, SourceSheet } from '../components/ResultCard';
import { Callout, cx, Pill, StatusBadge } from '../components/ui';
import { PageTitle } from '../components/Shell';
import { KIDS_SUFFIX_IN_ADULT } from './ConverterPage';

const CATS: CategoryId[] = ['bebes', 'ninos', 'juveniles', 'hombres', 'mujeres', 'unisex'];
const SYSTEMS: SizeSystem[] = ['US', 'EUR', 'CM', 'FOOT', 'UK', 'CHL'];
const SUFFIXES: KidsSuffix[] = ['C', 'Y', 'K', 'TD', 'PS', 'GS'];
/** Todas las marcas con tablas: una marca nueva en el catálogo aparece aquí sin cambiar este archivo. */
const ALL_BRANDS = SIZE_BRANDS.map((b) => b.id);

interface Query {
  value: number;
  suffix: KidsSuffix | null;
}

const PLACEHOLDER: Record<SizeSystem, string> = {
  US: 'US: 9 · 11,5 · 12C',
  EUR: 'EUR: 44 · 42 2/3 · 44,5',
  CM: 'CM etiqueta: 27 · 29,5',
  FOOT: 'CM pie: 26,5',
  UK: 'UK: 8 · 10,5',
  CHL: 'CHL: 40.5',
};

interface Cell {
  k: string;
  label: string;
  value: string;
  hl: boolean;
}

function ExactBlock({ group, system, usGender }: { group: ResultGroup; system: SizeSystem; usGender?: UsGender }) {
  const { prefs, records } = useAppState();
  const [open, setOpen] = useState(false);
  const r = group.primary;
  const cells: Cell[] = [];
  if (r.category === 'unisex') {
    cells.push({ k: 'USH', label: 'US H', value: labelText(r.usMen), hl: system === 'US' && usGender !== 'women' });
    cells.push({ k: 'USM', label: 'US M', value: labelText(r.usWomen), hl: system === 'US' && usGender === 'women' });
  } else {
    cells.push({ k: 'US', label: 'US', value: labelText(r.us), hl: system === 'US' });
  }
  cells.push({ k: 'EUR', label: 'EUR', value: labelText(r.eur), hl: system === 'EUR' });
  cells.push({ k: 'CM', label: SYSTEM_SHORT.CM, value: cmLabelText(r), hl: system === 'CM' });
  cells.push({ k: 'FOOT', label: SYSTEM_SHORT.FOOT, value: footText(r), hl: system === 'FOOT' });
  if (system === 'UK') cells.push({ k: 'UK', label: 'UK', value: labelText(r.uk), hl: true });
  const pairedChl = group.paired.find((p) => p.chl);
  if (system === 'CHL') cells.push({ k: 'CHL', label: 'CHL', value: labelText(r.chl ?? pairedChl?.chl), hl: true });
  const range = rangeStatus(r, prefs.ranges, records);
  return (
    <div className="space-y-1.5">
      <div className={cx('grid gap-1.5', cells.length <= 4 ? 'grid-cols-4' : 'grid-cols-3')}>
        {cells.map((c) => {
          const missing = c.value === NOT_VERIFIED;
          return (
            <div
              key={c.k}
              className={cx(
                'flex min-w-0 flex-col rounded-lg border px-2 py-1.5',
                c.hl ? 'border-accent bg-accent/15' : 'border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/50',
              )}
            >
              <span className="text-[10px] font-bold whitespace-nowrap text-zinc-500 uppercase dark:text-zinc-400">{c.label}</span>
              <span
                className={cx(
                  'tabular font-black',
                  missing ? 'text-[11px] leading-tight font-semibold text-zinc-400' : c.value.length > 4 ? 'text-lg leading-tight' : 'text-2xl leading-tight',
                )}
              >
                {c.value}
              </span>
            </div>
          );
        })}
      </div>
      {group.paired.map((p) => (
        <p key={p.id} className="rounded-lg bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-600 dark:bg-zinc-800/50 dark:text-zinc-300">
          <span className="font-semibold">{p.tableTitle}:</span>{' '}
          {p.chl && <strong className={cx(system === 'CHL' && 'text-amber-700 dark:text-accent')}>CHL {displayLabel(p.chl)}</strong>}
          {p.cmLabel != null && <> · CM etiq. {formatNumber(p.cmLabel)}</>}
          {p.chl && <span className="text-zinc-500"> (CHL no es EUR)</span>}
          {p.status === 'conflict' && <span className="ml-1 font-semibold text-amber-700 dark:text-amber-300">⚠ conflicto en la fuente</span>}
        </p>
      ))}
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
        <span>{r.segment}</span>
        {r.status !== 'verified' && <StatusBadge status={r.status} />}
        {range === 'out' && <Pill tone="warn">Fuera de rango tienda</Pill>}
        <button type="button" onClick={() => setOpen(true)} className="ml-auto inline-flex min-h-8 items-center gap-1 rounded-lg px-2 font-semibold underline">
          <Link2 size={13} /> Fuente
        </button>
      </div>
      <SourceSheet records={groupRecords(group)} open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

function BrandCard({ c, system, usGender, category }: { c: BrandComparison; system: SizeSystem; usGender?: UsGender; category: CategoryId }) {
  const { prefs, records } = useAppState();
  const [revealed, setRevealed] = useState(false);
  const b = BRAND_BY_ID[c.brand];
  const show = prefs.showOutOfRange || revealed;
  const inRange = (grp: ResultGroup) => rangeStatus(grp.primary, prefs.ranges, records) !== 'out';
  const exact = c.exact.filter((grp) => show || inRange(grp));
  const lower = c.lower.filter((grp) => show || inRange(grp));
  const upper = c.upper.filter((grp) => show || inRange(grp));
  const hiddenExact = c.exact.length - exact.length;
  const catLabel = CATEGORY_BY_ID[category].label.toLowerCase();
  const brandHasFoot = records.some((r) => r.brand === c.brand && r.category === category && r.footLengthCm != null);

  let badge: { tone: 'ok' | 'warn' | 'muted' | 'info'; text: string };
  if (!c.available) badge = { tone: 'muted', text: 'Sin tabla' };
  else if (!c.systemAvailable) badge = { tone: 'muted', text: `No publica ${SYSTEM_LABEL[system]}` };
  else if (exact.length === 0 && hiddenExact > 0) badge = { tone: 'muted', text: 'Fuera de rango' };
  else if (exact.length === 1) badge = { tone: 'ok', text: 'Exacta' };
  else if (exact.length > 1) badge = { tone: 'warn', text: `${exact.length} equivalencias` };
  else badge = { tone: 'muted', text: 'Sin equivalencia exacta' };

  return (
    <article className="card space-y-2.5 p-3.5" aria-label={`Resultado ${b?.name ?? c.brand}`}>
      <header className="flex items-center justify-between gap-2">
        <h3 className="text-base font-black tracking-wide">{b?.short ?? c.brand}</h3>
        <Pill tone={badge.tone}>{badge.text}</Pill>
      </header>
      {!c.available && <p className="text-sm text-zinc-500">Sin tabla oficial cargada para {catLabel}.</p>}
      {c.available && !c.systemAvailable && (
        <p className="text-sm text-zinc-500">
          {b?.name} no publica {SYSTEM_LABEL[system]} para {catLabel}.
          {system === 'CM' && brandHasFoot ? ' Publica CM pie (largo del pie), que es otra medida.' : ''}
        </p>
      )}
      {exact.map((grp) => (
        <ExactBlock key={grp.primary.id} group={grp} system={system} usGender={usGender} />
      ))}
      {exact.length === 0 && hiddenExact > 0 && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 px-3 py-2 text-sm text-zinc-600 dark:bg-zinc-800/50 dark:text-zinc-300">
          <span>Talla fuera del rango de la tienda{rangeText(category, prefs.ranges) ? ` (${rangeText(category, prefs.ranges)})` : ''}.</span>
          <button type="button" className="min-h-9 shrink-0 font-semibold underline" onClick={() => setRevealed(true)}>
            Ver igual
          </button>
        </div>
      )}
      {c.available && c.systemAvailable && c.exact.length === 0 && (
        <div className="space-y-1.5">
          {lower.length + upper.length === 0 && <p className="text-sm text-zinc-500">Sin tallas oficiales cercanas dentro del rango.</p>}
          {lower.map((grp) => (
            <AltRow key={grp.primary.id} group={grp} direction="lower" system={system} usGender={usGender} />
          ))}
          {upper.map((grp) => (
            <AltRow key={grp.primary.id} group={grp} direction="upper" system={system} usGender={usGender} />
          ))}
        </div>
      )}
    </article>
  );
}

export default function UniversalSearchPage({ params }: { params: URLSearchParams }) {
  const { prefs, updatePrefs, records } = useAppState();

  // Los parámetros explícitos (enlace desde el conversor) tienen prioridad sobre las preferencias guardadas.
  const pc = params.get('c');
  const ps = params.get('s');
  const pg = params.get('g');
  const pb = params.get('b');
  const pv = params.get('v');
  const px = params.get('x');
  const initialCat: CategoryId = (CATS as string[]).includes(pc ?? '')
    ? (pc as CategoryId)
    : prefs.compareCategory !== 'all'
      ? prefs.compareCategory
      : 'hombres';
  const initialSuffix = (SUFFIXES as string[]).includes(px ?? '') ? (px as KidsSuffix) : null;
  const initialQuery: Query | null =
    pv && !Number.isNaN(Number(pv)) && !kidsSuffixInAdultCategory(initialSuffix, initialCat) ? { value: Number(pv), suffix: initialSuffix } : null;

  const [category, setCategory] = useState<CategoryId>(initialCat);
  const [brandFilter, setBrandFilter] = useState<string>(pb && BRAND_BY_ID[pb]?.hasSizeTables ? pb : 'all');
  const [systemPref, setSystemPref] = useState<SizeSystem>((SYSTEMS as string[]).includes(ps ?? '') ? (ps as SizeSystem) : prefs.compareSystem);
  const [usGender, setUsGender] = useState<UsGender>(pg === 'women' || pg === 'men' ? pg : prefs.usGender);
  const [query, setQuery] = useState<Query | null>(initialQuery);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const resultsRef = useRef<HTMLElement>(null);

  const brands = useMemo(() => (brandFilter === 'all' ? ALL_BRANDS : [brandFilter]), [brandFilter]);
  const poolFor = (c: CategoryId, bs: string[]) => records.filter((r) => r.category === c && bs.includes(r.brand));
  const pool = useMemo(() => poolFor(category, brands), [records, category, brands]); // poolFor solo depende de records
  const systems = useMemo(() => availableSystems(pool), [pool]);
  const system: SizeSystem = resolveSystem(systemPref, systems) ?? 'US';
  const g = category === 'unisex' && system === 'US' ? usGender : undefined;

  const options = useMemo(() => gridOptions(pool, { system, usGender: g }, prefs.ranges), [pool, system, g, prefs.ranges]);
  const visible = prefs.showOutOfRange ? options : options.filter((o) => !o.outOfRange);

  const comparisons = useMemo(
    () => (query ? compareBrands(records, query, { brands, category, system, usGender: g }) : []),
    [records, query, brands, category, system, g],
  );

  useEffect(() => {
    if (query) resultsRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, [query]);

  const clear = () => {
    setQuery(null);
    setText('');
    setError(null);
  };

  /** Mantiene un sistema válido al cambiar categoría o marca; avisa si cambia. */
  const resolveFor = (c: CategoryId, bs: string[]): SizeSystem => {
    const next = resolveSystem(system, availableSystems(poolFor(c, bs))) ?? 'US';
    setNotice(next !== system ? `${SYSTEM_LABEL[system]} no está publicado para esta selección: se cambió a ${SYSTEM_LABEL[next]}.` : null);
    return next;
  };

  const onCategory = (c: CategoryId) => {
    if (c === category) return;
    clear(); // una talla de otra categoría nunca se reutiliza
    const next = resolveFor(c, brands);
    setCategory(c);
    setSystemPref(next);
    updatePrefs({ compareCategory: c, compareSystem: next });
  };

  const onBrandFilter = (b: string) => {
    if (b === brandFilter) return;
    const bs = b === 'all' ? ALL_BRANDS : [b];
    const next = resolveFor(category, bs);
    if (next !== system) clear();
    setBrandFilter(b);
    setSystemPref(next);
  };

  const onSystem = (s: SizeSystem) => {
    if (!systems.has(s)) return;
    clear();
    setNotice(null);
    setSystemPref(s);
    updatePrefs({ compareSystem: s });
  };

  const onText = (t: string) => {
    setText(t);
    setNotice(null);
    // Vacío o inválido: nunca quedan resultados de la búsqueda anterior.
    if (!t.trim()) {
      setQuery(null);
      setError(null);
      return;
    }
    const p = parseUserInput(t);
    if (!p) {
      setQuery(null);
      setError('No reconozco esa talla. Ejemplos: 11.5 · 11,5 · 42 2/3 · 12C · 29 cm · EU 44');
      return;
    }
    const label = `${formatNumber(p.value)}${p.suffix ?? ''}`;
    if (kidsSuffixInAdultCategory(p.suffix, category)) {
      setQuery(null);
      setError(KIDS_SUFFIX_IN_ADULT(label));
      return;
    }
    let sys = system;
    if (p.system && p.system !== system && !(p.system === 'CM' && system === 'FOOT' && !/jp|mm/i.test(t))) sys = p.system;
    if (sys !== system) {
      if (!systems.has(sys)) {
        setQuery(null);
        setError(`Ninguna marca seleccionada publica ${SYSTEM_LABEL[sys]} para ${CATEGORY_BY_ID[category].label.toLowerCase()}.`);
        return;
      }
      setSystemPref(sys);
      updatePrefs({ compareSystem: sys });
    }
    setError(null);
    setQuery({ value: p.value, suffix: p.suffix });
  };

  const inRangeCount = comparisons.filter((c) =>
    c.exact.some((grp) => prefs.showOutOfRange || rangeStatus(grp.primary, prefs.ranges, records) !== 'out'),
  ).length;
  const outOfRangeCount = comparisons.filter((c) => c.exact.length > 0).length - inRangeCount;
  const rText = rangeText(category, prefs.ranges);
  const queryLabel = query ? `${formatNumber(query.value)}${query.suffix ?? ''}` : '';

  return (
    <div className="space-y-4">
      <PageTitle title="Búsqueda universal" subtitle="Una talla, todas las marcas. Solo equivalencias oficiales exactas." />

      <section className="space-y-1.5">
        <h2 className="section-title">Categoría</h2>
        <CategorySelector value={category} onChange={(c) => onCategory(c as CategoryId)} favorites={prefs.favoriteCategories} />
        <p className="px-1 text-xs text-zinc-500 dark:text-zinc-400">
          {category === 'unisex' ? 'Unisex: tabla oficial de cada marca (US hombre y US mujer).' : `Rango de la tienda: ${rText ?? 'sin límite'}.`}
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="section-title">Buscar por</h2>
        <SystemSelector
          system={system}
          onSystem={onSystem}
          usGender={usGender}
          onUsGender={(u) => {
            setUsGender(u);
            clear();
          }}
          showUsGender={category === 'unisex'}
          available={systems}
        />
        <p className="px-1 text-xs text-zinc-500 dark:text-zinc-400">{SYSTEM_HELP[system]}</p>
        <CmExplainer />
        {notice && <Callout>{notice}</Callout>}
      </section>

      <section className="space-y-1.5">
        <h2 className="section-title">Marcas</h2>
        <BrandSelector value={brandFilter} onChange={onBrandFilter} favorites={prefs.favoriteBrands} allOption="Todas" />
      </section>

      <div className="relative">
        <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-zinc-400" />
        <input
          type="text"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          aria-label="Escribir talla para buscar en todas las marcas"
          placeholder={PLACEHOLDER[system]}
          value={text}
          onChange={(e) => onText(e.target.value)}
          className="field pr-11 pl-10"
        />
        {text && (
          <button
            type="button"
            aria-label="Borrar"
            onClick={() => onText('')}
            className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400"
          >
            <X size={18} />
          </button>
        )}
      </div>
      {error && <p className="text-sm font-medium text-amber-700 dark:text-amber-300">{error}</p>}

      <SizeGrid
        options={visible}
        selected={query}
        onPick={(o) => {
          setQuery({ value: o.value, suffix: o.suffix });
          setText('');
          setError(null);
          setNotice(null);
        }}
        dense
      />
      <p className="px-1 text-xs text-zinc-500 dark:text-zinc-400">
        Tallas {SYSTEM_LABEL[system]} publicadas por al menos una marca{rText ? ` · rango ${rText}` : ''}
        {options.length > visible.length && (
          <>
            {' '}
            ·{' '}
            <button type="button" className="font-semibold underline" onClick={() => updatePrefs({ showOutOfRange: true })}>
              ver {options.length - visible.length} fuera de rango
            </button>
          </>
        )}
      </p>

      {query && (
        <section ref={resultsRef} className="scroll-mt-16 space-y-3" aria-live="polite" aria-label="Resultados por marca">
          <h2 className="text-lg font-black">
            {SYSTEM_LABEL[system]} {queryLabel} · {CATEGORY_BY_ID[category].label}
            <span className="ml-2 text-sm font-semibold text-zinc-500">
              {inRangeCount}/{comparisons.length} {comparisons.length === 1 ? 'marca' : 'marcas'} con equivalencia exacta
              {outOfRangeCount > 0 ? ` · ${outOfRangeCount} fuera de rango` : ''}
            </span>
          </h2>
          {comparisons.some((c) => c.available && c.systemAvailable && c.exact.length === 0) && (
            <Callout>
              Si una marca no publica esa talla exacta se muestran sus tallas oficiales inferior y superior como alternativas. No son
              equivalencias.
            </Callout>
          )}
          {comparisons.map((c) => (
            <BrandCard key={c.brand} c={c} system={system} usGender={g} category={category} />
          ))}
          <p className="px-1 text-[11px] text-zinc-500">
            Equivalencias de las tablas oficiales de cada marca. No indican stock: la app no tiene acceso al inventario de BOLD.
          </p>
        </section>
      )}
    </div>
  );
}
