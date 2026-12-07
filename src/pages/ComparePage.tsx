import { useEffect, useMemo, useRef, useState } from 'react';
import { Link2, Search, X } from 'lucide-react';
import type { CategoryId, KidsSuffix, SizeSystem, UsGender } from '../types/size';
import { BRAND_BY_ID, SIZE_BRANDS } from '../data/brands';
import { CATEGORY_BY_ID } from '../data/categories';
import { gridOptions, rangeStatus, type RecordGroup } from '../lib/convert';
import { compareBrands, type BrandComparison } from '../lib/compare';
import { formatNumber, parseUserInput } from '../lib/parse';
import { cmDisplay, labelText, NOT_VERIFIED, rangeText, SYSTEM_LABEL } from '../lib/display';
import { useAppState } from '../state/AppState';
import { availableSystems, CategorySelector, SystemSelector } from '../components/Selectors';
import { SizeGrid } from '../components/SizeGrid';
import { AltRow, SourceSheet } from '../components/ResultCard';
import { Callout, cx, Pill, StatusBadge } from '../components/ui';
import { PageTitle } from '../components/Shell';

const CATS: CategoryId[] = ['bebes', 'ninos', 'juveniles', 'hombres', 'mujeres', 'unisex'];
const SYSTEMS: SizeSystem[] = ['US', 'EUR', 'CM', 'FOOT', 'UK'];
const SUFFIXES: KidsSuffix[] = ['C', 'Y', 'K', 'TD', 'PS', 'GS'];
const BRAND_IDS = SIZE_BRANDS.map((b) => b.id);

function ExactLine({ group, system, usGender }: { group: RecordGroup; system: SizeSystem; usGender?: UsGender }) {
  const { prefs, records } = useAppState();
  const [open, setOpen] = useState(false);
  const r = group.primary;
  const cm = cmDisplay(r);
  const usVal = r.category === 'unisex' ? (usGender === 'women' ? r.usWomen : r.usMen) : r.us;
  const items: { k: string; label: string; value: string; hl: boolean }[] = [
    { k: 'US', label: r.category === 'unisex' ? (usGender === 'women' ? 'US M' : 'US H') : 'US', value: labelText(usVal), hl: system === 'US' },
    { k: 'EUR', label: 'EUR', value: labelText(r.eur), hl: system === 'EUR' },
    { k: 'CM', label: cm.kind === 'foot' ? 'Pie cm' : 'CM', value: cm.value, hl: system === 'CM' || system === 'FOOT' },
  ];
  if (system === 'UK') items.push({ k: 'UK', label: 'UK', value: labelText(r.uk), hl: true });
  const range = rangeStatus(r, prefs.ranges, records);
  return (
    <div className="space-y-1.5">
      <div className="flex items-stretch gap-1.5">
        {items.map((i) => (
          <div
            key={i.k}
            className={cx(
              'flex min-w-0 flex-1 flex-col rounded-lg border px-2 py-1.5',
              i.hl ? 'border-accent bg-accent/15' : 'border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/50',
            )}
          >
            <span className="text-[10px] font-bold text-zinc-500 uppercase dark:text-zinc-400">{i.label}</span>
            <span className={cx('tabular font-black', i.value === NOT_VERIFIED ? 'text-[11px] leading-tight font-semibold text-zinc-400' : 'truncate text-xl')}>{i.value}</span>
          </div>
        ))}
        <button type="button" aria-label="Ver fuente" onClick={() => setOpen(true)} className="btn btn-ghost min-h-0 shrink-0 px-2.5">
          <Link2 size={16} />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
        <span>{r.segment}</span>
        {r.status !== 'verified' && <StatusBadge status={r.status} />}
        {range === 'out' && <Pill tone="warn">Fuera de rango tienda</Pill>}
        {r.chl && <Pill tone="info">CHL {labelText(r.chl)} (no es EUR)</Pill>}
      </div>
      <SourceSheet records={group.records} open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

function BrandRow({ c, system, usGender }: { c: BrandComparison; system: SizeSystem; usGender?: UsGender }) {
  const b = BRAND_BY_ID[c.brand];
  return (
    <article className="card space-y-2.5 p-3.5">
      <header className="flex items-center justify-between gap-2">
        <h3 className="text-base font-black tracking-wide">{b?.short ?? c.brand}</h3>
        {c.exact.length > 1 && <Pill tone="warn">{c.exact.length} equivalencias</Pill>}
        {c.available && c.exact.length === 0 && <Pill tone="muted">Sin equivalencia exacta</Pill>}
      </header>
      {!c.available && <p className="text-sm text-zinc-500">Sin tabla oficial cargada para esta categoría.</p>}
      {c.exact.map((g) => (
        <ExactLine key={g.primary.id} group={g} system={system} usGender={usGender} />
      ))}
      {c.available && c.exact.length === 0 && (
        <div className="space-y-1.5">
          {c.lower.length + c.upper.length === 0 && <p className="text-sm text-zinc-500">No hay tallas oficiales cercanas en este sistema.</p>}
          {c.lower.map((g) => (
            <AltRow key={g.primary.id} group={g} direction="lower" system={system} usGender={usGender} />
          ))}
          {c.upper.map((g) => (
            <AltRow key={g.primary.id} group={g} direction="upper" system={system} usGender={usGender} />
          ))}
        </div>
      )}
    </article>
  );
}

export default function ComparePage({ params }: { params: URLSearchParams }) {
  const { prefs, updatePrefs, records } = useAppState();

  const initialCat = (CATS as string[]).includes(params.get('c') ?? '')
    ? (params.get('c') as CategoryId)
    : prefs.compareCategory !== 'all'
      ? prefs.compareCategory
      : 'hombres';
  const initialSys = (SYSTEMS as string[]).includes(params.get('s') ?? '') ? (params.get('s') as SizeSystem) : prefs.compareSystem;
  const pv = params.get('v');
  const px = params.get('x');
  const initialQuery =
    pv && !Number.isNaN(Number(pv))
      ? { value: Number(pv), suffix: (SUFFIXES as string[]).includes(px ?? '') ? (px as KidsSuffix) : null }
      : null;

  const [category, setCategory] = useState<CategoryId>(initialCat);
  const [system, setSystem] = useState<SizeSystem>(initialSys);
  const [usGender, setUsGender] = useState<UsGender>(params.get('g') === 'women' ? 'women' : prefs.usGender);
  const [query, setQuery] = useState<{ value: number; suffix: KidsSuffix | null } | null>(initialQuery);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const catRecords = useMemo(() => records.filter((r) => r.category === category), [records, category]);
  const systems = useMemo(() => availableSystems(catRecords), [catRecords]);
  const g = category === 'unisex' && system === 'US' ? usGender : undefined;
  const options = useMemo(() => gridOptions(catRecords, { system, usGender: g }, prefs.ranges), [catRecords, system, g, prefs.ranges]);
  const visible = prefs.showOutOfRange ? options : options.filter((o) => !o.outOfRange);

  const comparisons = useMemo(
    () => (query ? compareBrands(records, query, { brands: BRAND_IDS, category, system, usGender: g }) : []),
    [records, query, category, system, g],
  );

  const setCat = (c: CategoryId) => {
    setCategory(c);
    updatePrefs({ compareCategory: c });
  };
  const setSys = (s: SizeSystem) => {
    setSystem(s);
    setQuery(null);
    setText('');
    updatePrefs({ compareSystem: s });
  };

  const onText = (t: string) => {
    setText(t);
    if (!t.trim()) {
      setError(null);
      return;
    }
    const p = parseUserInput(t);
    if (!p) {
      setError('No reconozco esa talla.');
      return;
    }
    setError(null);
    if (p.system && p.system !== system && !(p.system === 'CM' && system === 'FOOT')) {
      setSystem(p.system);
      updatePrefs({ compareSystem: p.system });
    }
    setQuery({ value: p.value, suffix: p.suffix });
  };

  const resultsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (query) resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [query]);

  const exactCount = comparisons.filter((c) => c.exact.length > 0).length;
  const rText = rangeText(category, prefs.ranges);

  return (
    <div className="space-y-4">
      <PageTitle title="Comparar marcas" subtitle="La misma talla en cada tabla oficial, sin redondear." />

      <section className="space-y-1.5">
        <h2 className="section-title">Categoría</h2>
        <CategorySelector value={category} onChange={(c) => setCat(c as CategoryId)} favorites={prefs.favoriteCategories} />
      </section>
      <section className="space-y-1.5">
        <h2 className="section-title">Talla de origen</h2>
        <SystemSelector
          system={system}
          onSystem={setSys}
          usGender={usGender}
          onUsGender={(u) => {
            setUsGender(u);
            setQuery(null);
          }}
          showUsGender={category === 'unisex'}
          available={systems}
        />
      </section>

      <div className="relative">
        <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-zinc-400" />
        <input
          type="text"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          aria-label="Escribir talla a comparar"
          placeholder={`Talla ${SYSTEM_LABEL[system]} (p. ej. 44 · 10,5 · 28 cm)`}
          value={text}
          onChange={(e) => onText(e.target.value)}
          className="field pr-11 pl-10"
        />
        {text && (
          <button
            type="button"
            aria-label="Borrar"
            onClick={() => {
              setText('');
              setError(null);
            }}
            className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400"
          >
            <X size={18} />
          </button>
        )}
      </div>
      {error && <p className="text-sm font-medium text-amber-700 dark:text-amber-300">{error}</p>}

      <SizeGrid options={visible} selected={query} onPick={(o) => {
        setQuery({ value: o.value, suffix: o.suffix });
        setText('');
        setError(null);
      }} dense />
      <p className="px-1 text-xs text-zinc-500 dark:text-zinc-400">
        Tallas publicadas por al menos una marca · {CATEGORY_BY_ID[category].label} {rText ? `· rango tienda ${rText}` : ''}
        {options.length > visible.length && (
          <>
            {' '}
            ·{' '}
            <button type="button" className="font-semibold underline" onClick={() => updatePrefs({ showOutOfRange: true })}>
              ver {options.length - visible.length} más
            </button>
          </>
        )}
      </p>

      {query && (
        <section ref={resultsRef} className="scroll-mt-16 space-y-3" aria-live="polite">
          <h2 className="text-lg font-black">
            {SYSTEM_LABEL[system]} {formatNumber(query.value)}
            {query.suffix ?? ''} · {CATEGORY_BY_ID[category].label}
            <span className="ml-2 text-sm font-semibold text-zinc-500">
              {exactCount}/{comparisons.length} marcas con equivalencia exacta
            </span>
          </h2>
          {comparisons.some((c) => c.available && c.exact.length === 0) && (
            <Callout>
              Cuando una marca no publica esa talla exacta se muestran sus tallas oficiales inmediatamente inferior y superior como
              alternativas. No son equivalencias.
            </Callout>
          )}
          {comparisons.map((c) => (
            <BrandRow key={c.brand} c={c} system={system} usGender={g} />
          ))}
        </section>
      )}
    </div>
  );
}
