import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Clock, Search, Star, X } from 'lucide-react';
import type { CategoryId, KidsSuffix, SizeRecord, SizeSystem, UsGender } from '../types/size';
import { BRAND_BY_ID, SIZE_BRANDS } from '../data/brands';
import { CATEGORY_BY_ID } from '../data/categories';
import {
  convert,
  displayLabel,
  gridOptions,
  kidsSuffixInAdultCategory,
  systemValue,
  type ConversionResult,
  type GridOption,
} from '../lib/convert';
import { formatNumber, parseUserInput } from '../lib/parse';
import { availableSystems, resolveSystem } from '../lib/systems';
import { buildResultGroups } from '../lib/results';
import { brandTitle, cmLabelText, footText, labelText, NOT_VERIFIED, rangeText, SYSTEM_HELP, SYSTEM_LABEL } from '../lib/display';
import { useAppState } from '../state/AppState';
import { routeHref, type RouteId } from '../hooks/useHashRoute';
import { BrandSelector, CategorySelector, CmExplainer, SystemSelector } from '../components/Selectors';
import { SizeGrid } from '../components/SizeGrid';
import { NoExactCard, RecordCard } from '../components/ResultCard';
import { Callout, cx } from '../components/ui';

const PLACEHOLDER: Record<SizeSystem, string> = {
  US: 'Escribe US: 9 · 11,5 · 12C · 3.5Y',
  EUR: 'Escribe EUR: 42 · 42 2/3 · 44,5',
  CM: 'CM etiqueta: 27 · 29,5 · JP 295',
  FOOT: 'CM pie (largo del pie): 26,5',
  UK: 'Escribe UK: 8 · 10,5',
  CHL: 'Escribe CHL: 40.5 · 42',
};

export const KIDS_SUFFIX_IN_ADULT = (label: string) =>
  `«${label}» es una talla infantil (sufijo C, K o Y): elige Bebés, Niños o Juveniles. No se convierte en talla adulta.`;

interface Query {
  value: number;
  suffix: KidsSuffix | null;
  label: string;
  notes: string[];
}

/** Resumen corto de un resultado (para el historial). */
export function summarize(res: ConversionResult, system: SizeSystem, usGender: UsGender | undefined, pool: SizeRecord[]): string {
  if (!res.exact.length) return 'Sin equivalencia exacta';
  const r = res.exact[0];
  const parts: string[] = [];
  if (system !== 'US') parts.push(`US ${labelText(usGender === 'women' ? r.usWomen : r.category === 'unisex' ? r.usMen : r.us)}`);
  if (system !== 'EUR') parts.push(`EUR ${labelText(r.eur)}`);
  if (system !== 'CM' && cmLabelText(r) !== NOT_VERIFIED) parts.push(`CM etiq. ${cmLabelText(r)}`);
  if (system !== 'FOOT' && footText(r) !== NOT_VERIFIED) parts.push(`CM pie ${footText(r)}`);
  const groups = buildResultGroups(res.exact, pool).length;
  return parts.join(' · ') + (groups > 1 ? ` (+${groups - 1})` : '');
}

function FavToggle({ on, onToggle, label }: { on: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={on}
      className="flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-zinc-500 active:bg-zinc-200 dark:text-zinc-400 dark:active:bg-zinc-800"
    >
      <Star size={14} className={cx(on && 'fill-accent text-accent-strong')} />
      {on ? `${label} favorita` : 'Marcar favorita'}
    </button>
  );
}

export default function ConverterPage({ navigate }: { navigate: (id: RouteId, params?: Record<string, string>) => void }) {
  const { prefs, updatePrefs, records, addHistory, history } = useAppState();
  const brand = BRAND_BY_ID[prefs.brand]?.hasSizeTables ? prefs.brand : SIZE_BRANDS[0].id;
  const { usGender, ranges, showOutOfRange } = prefs;

  const brandRecords = useMemo(() => records.filter((r) => r.brand === brand), [records, brand]);
  const availableCats = useMemo(() => new Set(brandRecords.map((r) => r.category)), [brandRecords]);
  const category: CategoryId = availableCats.has(prefs.category) ? prefs.category : ([...availableCats][0] ?? prefs.category);
  const scoped = useMemo(() => brandRecords.filter((r) => r.category === category), [brandRecords, category]);
  const systems = useMemo(() => availableSystems(scoped), [scoped]);
  // Nunca queda seleccionado un sistema que la marca/categoría no publica.
  const system: SizeSystem = resolveSystem(prefs.system, systems) ?? 'US';
  const g: UsGender | undefined = category === 'unisex' && system === 'US' ? usGender : undefined;

  const allOptions = useMemo(() => gridOptions(scoped, { system, usGender: g }, ranges), [scoped, system, g, ranges]);
  const visible = showOutOfRange ? allOptions : allOptions.filter((o) => !o.outOfRange);
  const hiddenCount = allOptions.length - allOptions.filter((o) => !o.outOfRange).length;

  const [query, setQuery] = useState<Query | null>(null);
  const [text, setText] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const scrollPending = useRef(false);

  // Guardar en preferencias la categoría/sistema corregidos (p. ej. preferencias antiguas).
  useEffect(() => {
    if (category !== prefs.category || system !== prefs.system) updatePrefs({ category, system });
  }, [category, system, prefs.category, prefs.system, updatePrefs]);

  const clearQuery = () => {
    setQuery(null);
    setText('');
    setInputError(null);
  };

  const result = useMemo(
    () => (query ? convert(scoped, { value: query.value, suffix: query.suffix }, { system, usGender: g }) : null),
    [query, scoped, system, g],
  );
  const groups = useMemo(() => (result ? buildResultGroups(result.exact, scoped) : []), [result, scoped]);

  useEffect(() => {
    if (scrollPending.current && result) {
      scrollPending.current = false;
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [result]);

  const record = (q: Query, sys = system, gen = g) => {
    const res = convert(scoped, { value: q.value, suffix: q.suffix }, { system: sys, usGender: gen });
    addHistory({ brand, category, system: sys, usGender: gen, value: q.value, suffix: q.suffix, label: q.label, summary: summarize(res, sys, gen, scoped) });
  };

  const pick = (o: GridOption) => {
    const q: Query = { value: o.value, suffix: o.suffix, label: o.label, notes: [] };
    setQuery(q);
    setText('');
    setInputError(null);
    setNotice(null);
    scrollPending.current = true;
    record(q);
  };

  const pickRecord = (r: SizeRecord) => {
    const v = systemValue(r, system, g);
    if (!v) return;
    pick({ key: '', value: v.value, suffix: v.suffix ?? null, label: displayLabel(v), outOfRange: false, order: 0 });
  };

  /** Sistema válido para una marca/categoría; avisa si hubo que cambiarlo. */
  const systemFor = (b: string, c: CategoryId): SizeSystem => {
    const sys = availableSystems(records.filter((r) => r.brand === b && r.category === c));
    const next = resolveSystem(system, sys) ?? 'US';
    if (next !== system) {
      setNotice(
        `${BRAND_BY_ID[b]?.name ?? b} no publica ${SYSTEM_LABEL[system]} en ${CATEGORY_BY_ID[c].label.toLowerCase()}: se cambió a ${SYSTEM_LABEL[next]}.`,
      );
    } else setNotice(null);
    return next;
  };

  const onBrand = (b: string) => {
    if (b === brand) return;
    const cats = new Set(records.filter((r) => r.brand === b).map((r) => r.category));
    const nextCat = cats.has(category) ? category : ([...cats][0] ?? category);
    const nextSys = systemFor(b, nextCat);
    // La consulta se conserva solo si su significado no cambia (misma categoría y mismo sistema).
    if (nextCat !== category || nextSys !== system) clearQuery();
    updatePrefs({ brand: b, category: nextCat, system: nextSys });
  };

  const onCategory = (c: CategoryId) => {
    if (c === category) return;
    // Una talla de otra categoría nunca se reutiliza (p. ej. US 9 adulto ≠ 9C infantil).
    clearQuery();
    updatePrefs({ category: c, system: systemFor(brand, c) });
  };

  const onSystem = (s: SizeSystem) => {
    if (!systems.has(s)) return;
    updatePrefs({ system: s });
    clearQuery();
    setNotice(null);
  };

  const onText = (t: string) => {
    setText(t);
    setNotice(null);
    if (!t.trim()) {
      setQuery(null);
      setInputError(null);
      return;
    }
    const p = parseUserInput(t);
    if (!p) {
      setQuery(null);
      setInputError('No reconozco esa talla. Ejemplos: 11.5 · 11,5 · 42 2/3 · 12C · 29.5 cm · EU 44');
      return;
    }
    const label = `${formatNumber(p.value)}${p.suffix ?? ''}`;
    if (kidsSuffixInAdultCategory(p.suffix, category)) {
      setQuery(null);
      setInputError(KIDS_SUFFIX_IN_ADULT(label));
      return;
    }
    let sys: SizeSystem = system;
    if (p.system && p.system !== system) {
      // «27 cm» con CM pie elegido se mantiene como CM pie; JP/mm siempre es CM etiqueta.
      const keepFoot = p.system === 'CM' && system === 'FOOT' && !/jp|mm/i.test(t);
      if (!keepFoot) sys = p.system;
    }
    if (sys !== system) {
      if (!systems.has(sys)) {
        setQuery(null);
        const onlyFoot = sys === 'CM' && systems.has('FOOT') ? ' Solo publica CM pie (largo del pie).' : '';
        setInputError(`${BRAND_BY_ID[brand].name} no publica ${SYSTEM_LABEL[sys]} para ${CATEGORY_BY_ID[category].label.toLowerCase()}.${onlyFoot}`);
        return;
      }
      updatePrefs({ system: sys });
    }
    setInputError(null);
    setQuery({ value: p.value, suffix: p.suffix, label, notes: p.notes });
  };

  const commitText = () => {
    if (query && text.trim()) record(query, system, g);
  };

  const restore = (h: (typeof history)[number]) => {
    if (!BRAND_BY_ID[h.brand]?.hasSizeTables) return;
    updatePrefs({ brand: h.brand, category: h.category, system: h.system, ...(h.usGender ? { usGender: h.usGender } : {}) });
    setQuery({ value: h.value, suffix: h.suffix, label: h.label, notes: [] });
    setText('');
    setInputError(null);
    setNotice(null);
    scrollPending.current = true;
  };

  const toggleFavBrand = () =>
    updatePrefs((p) => ({
      favoriteBrands: p.favoriteBrands.includes(brand) ? p.favoriteBrands.filter((b) => b !== brand) : [...p.favoriteBrands, brand],
    }));
  const toggleFavCat = () =>
    updatePrefs((p) => ({
      favoriteCategories: p.favoriteCategories.includes(category)
        ? p.favoriteCategories.filter((c) => c !== category)
        : [...p.favoriteCategories, category],
    }));

  const rText = rangeText(category, ranges);
  const queryLabel = query?.label ?? '';

  return (
    <div className="space-y-4 pt-3">
      <a
        href={routeHref('buscar', { c: category, s: system })}
        className="flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-accent px-4 py-2.5 text-zinc-950 shadow-sm active:bg-accent-strong"
      >
        <span className="flex items-center gap-3">
          <Search size={22} strokeWidth={2.5} />
          <span>
            <span className="block text-base leading-tight font-black">Búsqueda universal</span>
            <span className="block text-xs font-semibold">Una talla → todas las marcas</span>
          </span>
        </span>
        <ChevronRight size={22} />
      </a>

      <section className="space-y-1.5" aria-label="Marca">
        <div className="flex items-center justify-between">
          <h2 className="section-title">Marca</h2>
          <FavToggle on={prefs.favoriteBrands.includes(brand)} onToggle={toggleFavBrand} label="Marca" />
        </div>
        <BrandSelector value={brand} onChange={onBrand} favorites={prefs.favoriteBrands} />
      </section>

      <section className="space-y-1.5" aria-label="Categoría">
        <div className="flex items-center justify-between">
          <h2 className="section-title">Categoría</h2>
          <FavToggle on={prefs.favoriteCategories.includes(category)} onToggle={toggleFavCat} label="Categoría" />
        </div>
        <CategorySelector
          value={category}
          onChange={(c) => onCategory(c as CategoryId)}
          favorites={prefs.favoriteCategories}
          available={availableCats}
        />
        <p className="px-1 text-xs text-zinc-500 dark:text-zinc-400">
          {category === 'unisex'
            ? 'Unisex: tabla oficial de la marca con US hombre y US mujer.'
            : `${CATEGORY_BY_ID[category].label}: rango habitual de la tienda ${rText ?? 'sin límite'}.`}{' '}
          {category === 'mujeres' && 'Según modelo. '}
        </p>
      </section>

      <section className="space-y-1.5" aria-label="Sistema">
        <h2 className="section-title">Buscar por</h2>
        <SystemSelector
          system={system}
          onSystem={onSystem}
          usGender={usGender}
          onUsGender={(u) => {
            updatePrefs({ usGender: u });
            clearQuery();
          }}
          showUsGender={category === 'unisex'}
          available={systems}
        />
        <p className="px-1 text-xs text-zinc-500 dark:text-zinc-400">{SYSTEM_HELP[system]}</p>
        <CmExplainer />
        {notice && <Callout>{notice}</Callout>}
      </section>

      <section className="space-y-2" aria-label="Talla">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            inputMode="text"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Escribir talla"
            placeholder={PLACEHOLDER[system]}
            value={text}
            onChange={(e) => onText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commitText();
                scrollPending.current = true;
                (e.target as HTMLInputElement).blur();
              }
            }}
            onBlur={commitText}
            className="field pr-11 pl-10"
          />
          {text && (
            <button
              type="button"
              aria-label="Borrar"
              onClick={() => onText('')}
              className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 active:bg-zinc-200 dark:active:bg-zinc-800"
            >
              <X size={18} />
            </button>
          )}
        </div>
        {inputError && <p className="px-1 text-sm font-medium text-amber-700 dark:text-amber-300">{inputError}</p>}

        <div className="flex items-center justify-between pt-1">
          <h2 className="section-title">
            Tallas {SYSTEM_LABEL[system]} · {BRAND_BY_ID[brand].short}
          </h2>
          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => updatePrefs({ showOutOfRange: !showOutOfRange })}
              className="min-h-9 rounded-lg px-2 text-xs font-semibold text-zinc-600 underline underline-offset-2 dark:text-zinc-300"
            >
              {showOutOfRange ? 'Solo rango tienda' : `+${hiddenCount} fuera de rango`}
            </button>
          )}
        </div>
        {visible.length > 0 ? (
          <SizeGrid options={visible} selected={query} onPick={pick} />
        ) : (
          <Callout>
            {allOptions.length > 0 ? (
              <>
                Todas las tallas publicadas están fuera del rango configurado.{' '}
                <button type="button" className="font-semibold underline" onClick={() => updatePrefs({ showOutOfRange: true })}>
                  Mostrar todas
                </button>
              </>
            ) : (
              <>La tabla oficial no publica {SYSTEM_LABEL[system]} para esta categoría.</>
            )}
          </Callout>
        )}
      </section>

      <div ref={resultRef} className="scroll-mt-20 scroll-mb-28 space-y-3" aria-live="polite">
        {query && result && (
          <>
            {[...query.notes, ...result.notes].map((n) => (
              <Callout key={n}>{n}</Callout>
            ))}
            {groups.length > 1 && (
              <Callout tone="warn">
                <strong>{groups.length} equivalencias oficiales</strong> para {SYSTEM_LABEL[system]} {queryLabel}: la marca publica más de una
                tabla o fila. Revisa cuál corresponde al modelo.
              </Callout>
            )}
            {groups.map((grp) => (
              <RecordCard
                key={grp.primary.id}
                group={grp}
                system={system}
                usGender={g}
                ranges={ranges}
                onCompare={() =>
                  navigate('buscar', {
                    c: category,
                    s: system,
                    v: String(query.value),
                    ...(query.suffix ? { x: query.suffix } : {}),
                    ...(g ? { g } : {}),
                  })
                }
              />
            ))}
            {groups.length === 0 && (
              <NoExactCard
                title={brandTitle(brand, category)}
                system={system}
                queryLabel={queryLabel}
                usGender={g}
                lower={buildResultGroups(result.alternatives.lower, scoped)}
                upper={buildResultGroups(result.alternatives.upper, scoped)}
                onPick={pickRecord}
              />
            )}
          </>
        )}
        {!query && !inputError && (
          <p className="rounded-2xl border border-dashed border-zinc-300 p-4 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
            Toca una talla o escríbela para ver al instante la equivalencia oficial de {BRAND_BY_ID[brand].name}.
          </p>
        )}
      </div>

      {history.length > 0 && (
        <section className="space-y-1.5" aria-label="Recientes">
          <h2 className="section-title flex items-center gap-1">
            <Clock size={13} /> Recientes
          </h2>
          <div className="scroll-x">
            {history.slice(0, 12).map((h) => (
              <button key={h.id} type="button" onClick={() => restore(h)} className="chip chip-off h-auto flex-col items-start gap-0 rounded-2xl py-2 text-left">
                <span className="text-xs font-black tracking-wide">
                  {BRAND_BY_ID[h.brand]?.short ?? h.brand} · {CATEGORY_BY_ID[h.category]?.short}
                </span>
                <span className="tabular text-sm">
                  {h.system === 'US' && h.usGender ? (h.usGender === 'men' ? 'US H' : 'US M') : SYSTEM_LABEL[h.system]} {h.label}
                  <span className="font-normal text-zinc-500"> → {h.summary}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
