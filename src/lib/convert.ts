import type {
  BrandId,
  CategoryId,
  KidsSuffix,
  SizeLabel,
  SizeRecord,
  SizeSystem,
  StoreRanges,
  UsGender,
} from '../types/size';
import { formatNumber, sameNumber, SIZE_EPS } from './parse';

const KIDS_CATEGORIES: CategoryId[] = ['bebes', 'ninos', 'juveniles'];
const SEGMENT_SUFFIXES: KidsSuffix[] = ['TD', 'PS', 'GS'];

export interface SizeQuery {
  value: number;
  suffix?: KidsSuffix | null;
}

export interface ConvertOptions {
  brand?: BrandId | BrandId[];
  category?: CategoryId | CategoryId[];
  system: SizeSystem;
  /** Para US en categorías con US hombre y US mujer (p. ej. Unisex). */
  usGender?: UsGender;
}

/** Valor de un registro en el sistema pedido (null = la fuente no lo publica). */
export function systemValue(r: SizeRecord, system: SizeSystem, usGender?: UsGender): SizeLabel | null {
  switch (system) {
    case 'US':
      if (usGender === 'men') return r.usMen;
      if (usGender === 'women') return r.usWomen;
      return r.us;
    case 'EUR':
      return r.eur;
    case 'UK':
      return r.uk;
    case 'CM':
      return r.cmLabel != null ? { value: r.cmLabel, label: formatNumber(r.cmLabel) } : null;
    case 'FOOT':
      return r.footLengthCm != null ? { value: r.footLengthCm, label: formatNumber(r.footLengthCm) } : null;
    case 'CHL':
      return r.chl;
  }
}

const ADULT_CATEGORIES: CategoryId[] = ['hombres', 'mujeres', 'unisex'];

/** ¿Se escribió un sufijo infantil (C, Y, K, TD, PS, GS) para una categoría adulta? */
export function kidsSuffixInAdultCategory(suffix: KidsSuffix | null | undefined, category: CategoryId): boolean {
  return !!suffix && ADULT_CATEGORIES.includes(category);
}

function asArray<T>(v: T | T[] | undefined): T[] | undefined {
  if (v === undefined) return undefined;
  return Array.isArray(v) ? v : [v];
}

/** Filtra registros por marca y categoría. */
export function filterRecords(records: SizeRecord[], opts: Pick<ConvertOptions, 'brand' | 'category'>): SizeRecord[] {
  const brands = asArray(opts.brand);
  const cats = asArray(opts.category);
  return records.filter((r) => (!brands || brands.includes(r.brand)) && (!cats || cats.includes(r.category)));
}

export interface SuffixCheck {
  ok: boolean;
  note?: string;
}

/** Compatibilidad del sufijo infantil escrito con el registro. */
export function checkSuffix(r: SizeRecord, label: SizeLabel, suffix: KidsSuffix | null | undefined): SuffixCheck {
  if (!suffix) return { ok: true };
  // Una talla infantil (12C, 5Y, 3K…) nunca corresponde a una talla adulta.
  if (ADULT_CATEGORIES.includes(r.category)) return { ok: false };
  if (SEGMENT_SUFFIXES.includes(suffix)) {
    return r.segmentAliases.includes(suffix) ? { ok: true } : { ok: false };
  }
  const recSuffix = label.suffix ?? null;
  if (recSuffix === suffix) return { ok: true };
  if ((recSuffix === 'C' && suffix === 'K') || (recSuffix === 'K' && suffix === 'C')) {
    return { ok: true, note: 'C y K designan la misma escala infantil US (Nike usa «C»; adidas usa «k»).' };
  }
  if (recSuffix == null) {
    // La fuente no publica sufijo para esta talla: se acepta, avisando.
    return { ok: true, note: `La fuente no publica sufijo «${suffix}» para esta talla; coincide solo el número.` };
  }
  return { ok: false };
}

/** Coincidencias exactas (sin redondear ni interpolar). */
export function findExact(records: SizeRecord[], q: SizeQuery, opts: ConvertOptions): SizeRecord[] {
  return filterRecords(records, opts).filter((r) => {
    const v = systemValue(r, opts.system, opts.usGender);
    if (!v || !sameNumber(v.value, q.value)) return false;
    return checkSuffix(r, v, q.suffix).ok;
  });
}

/**
 * Clave de orden físico para tallas infantiles US/UK (las tallas C/K van antes que las Y).
 * Solo se usa para elegir alternativas inferior/superior, nunca para calcular equivalencias.
 */
export function orderKey(system: SizeSystem, value: number, suffix: KidsSuffix | null | undefined, category: CategoryId): number {
  if ((system !== 'US' && system !== 'UK') || !KIDS_CATEGORIES.includes(category)) return value;
  if (suffix === 'C' || suffix === 'K' || suffix === 'TD') return value;
  if (suffix === 'Y' || suffix === 'GS') return 14 + value;
  if (category === 'bebes') return value;
  const childThreshold = system === 'US' ? 8 : 7.5;
  return value >= childThreshold ? value : 14 + value;
}

export interface Alternatives {
  lower: SizeRecord[];
  upper: SizeRecord[];
}

/** Tallas oficiales inmediatamente inferior y superior (alternativas, no equivalencias). */
export function findNearest(records: SizeRecord[], q: SizeQuery, opts: ConvertOptions): Alternatives {
  const pool = filterRecords(records, opts)
    .map((r) => ({ r, v: systemValue(r, opts.system, opts.usGender) }))
    .filter((x): x is { r: SizeRecord; v: SizeLabel } => x.v != null)
    .filter((x) => !q.suffix || !SEGMENT_SUFFIXES.includes(q.suffix) || x.r.segmentAliases.includes(q.suffix))
    // Para una talla infantil no se proponen tallas adultas como alternativa.
    .filter((x) => !kidsSuffixInAdultCategory(q.suffix, x.r.category));
  let lowerKey = -Infinity;
  let upperKey = Infinity;
  const keyed = pool.map((x) => {
    const qKey = orderKey(opts.system, q.value, q.suffix, x.r.category);
    const key = orderKey(opts.system, x.v.value, x.v.suffix, x.r.category);
    return { ...x, key, diff: key - qKey };
  });
  for (const x of keyed) {
    if (x.diff < -SIZE_EPS && x.key > lowerKey) lowerKey = x.key;
    if (x.diff > SIZE_EPS && x.key < upperKey) upperKey = x.key;
  }
  return {
    lower: keyed.filter((x) => x.diff < -SIZE_EPS && sameNumber(x.key, lowerKey)).map((x) => x.r),
    upper: keyed.filter((x) => x.diff > SIZE_EPS && sameNumber(x.key, upperKey)).map((x) => x.r),
  };
}

export interface ConversionResult {
  exact: SizeRecord[];
  alternatives: Alternatives;
  /** Avisos (p. ej. sufijo no publicado). */
  notes: string[];
}

export function convert(records: SizeRecord[], q: SizeQuery, opts: ConvertOptions): ConversionResult {
  const exact = findExact(records, q, opts);
  const notes = new Set<string>();
  for (const r of exact) {
    const v = systemValue(r, opts.system, opts.usGender);
    if (v) {
      const n = checkSuffix(r, v, q.suffix).note;
      if (n) notes.add(n);
    }
  }
  return {
    exact,
    alternatives: exact.length ? { lower: [], upper: [] } : findNearest(records, q, opts),
    notes: [...notes],
  };
}

/** Firma de equivalencia visible (para agrupar filas idénticas de distintas tablas). */
function signature(r: SizeRecord): string {
  const l = (x: SizeLabel | null) => (x ? x.label : '∅');
  return [r.brand, r.category, l(r.usMen), l(r.usWomen), l(r.us), l(r.eur), l(r.uk), l(r.chl), r.cmLabel, r.footLengthCm].join('|');
}

export interface RecordGroup {
  primary: SizeRecord;
  records: SizeRecord[];
}

/** Agrupa registros con exactamente los mismos valores publicados (no fusiona diferencias). */
export function groupEquivalent(records: SizeRecord[]): RecordGroup[] {
  const map = new Map<string, RecordGroup>();
  for (const r of records) {
    const sig = signature(r);
    const g = map.get(sig);
    if (g) g.records.push(r);
    else map.set(sig, { primary: r, records: [r] });
  }
  return [...map.values()];
}

export type RangeStatus = 'in' | 'out' | 'unknown';

type RangeDef = StoreRanges[CategoryId];

function eurPosition(eur: number, range: RangeDef): 'low' | 'in' | 'high' {
  if (range.min != null && eur < range.min - SIZE_EPS) return 'low';
  if (range.max != null && eur > range.max + SIZE_EPS) return 'high';
  return 'in';
}

/** Límites del rango de la tienda expresados en tallas US, según las filas de la marca que sí publican EUR. */
interface UsBounds {
  /** Mayor talla US (clave de orden) cuyo EUR queda bajo el mínimo. */
  lowerOut: number | null;
  /** Menor talla US cuyo EUR queda sobre el máximo. */
  upperOut: number | null;
  minIn: number | null;
  maxIn: number | null;
}

const boundsCache = new WeakMap<SizeRecord[], Map<string, UsBounds>>();

function usOrder(r: SizeRecord): number | null {
  return r.us ? orderKey('US', r.us.value, r.us.suffix ?? null, r.category) : null;
}

function usBounds(pool: SizeRecord[], brand: BrandId, category: CategoryId, range: RangeDef): UsBounds {
  let byKey = boundsCache.get(pool);
  if (!byKey) {
    byKey = new Map();
    boundsCache.set(pool, byKey);
  }
  const key = `${brand}|${category}|${range.min}|${range.max}`;
  const cached = byKey.get(key);
  if (cached) return cached;
  const b: UsBounds = { lowerOut: null, upperOut: null, minIn: null, maxIn: null };
  for (const x of pool) {
    if (x.brand !== brand || x.category !== category || !x.eur) continue;
    const k = usOrder(x);
    if (k == null) continue;
    const pos = eurPosition(x.eur.value, range);
    if (pos === 'low') b.lowerOut = b.lowerOut == null ? k : Math.max(b.lowerOut, k);
    else if (pos === 'high') b.upperOut = b.upperOut == null ? k : Math.min(b.upperOut, k);
    else {
      b.minIn = b.minIn == null ? k : Math.min(b.minIn, k);
      b.maxIn = b.maxIn == null ? k : Math.max(b.maxIn, k);
    }
  }
  byKey.set(key, b);
  return b;
}

/**
 * ¿El registro está dentro del rango de trabajo configurado para su categoría?
 *
 * `min`/`max` se comparan con el EUR de la fila. Si la fila no publica EUR (p. ej. PUMA Chile, que
 * publica la escala CHL) y se entrega `pool`, el rango se decide con el EUR que la misma marca
 * publica para esa talla US en otra tabla oficial de la categoría (p. ej. PUMA internacional).
 * `minUs` (Mujeres: US 5) se compara con la talla US publicada en la propia fila. Solo afecta a qué
 * tallas se muestran: nunca se presenta un EUR prestado como equivalencia de la fila. Sin datos
 * suficientes el resultado es 'unknown'.
 */
export function rangeStatus(r: SizeRecord, ranges: StoreRanges, pool?: SizeRecord[]): RangeStatus {
  const range = ranges[r.category];
  if (!range) return 'in';
  let lowUnknown = false;
  if (range.minUs != null) {
    const k = usOrder(r);
    if (k == null) lowUnknown = true;
    else if (k < orderKey('US', range.minUs, null, r.category) - SIZE_EPS) return 'out';
  }
  const eur = eurRangeStatus(r, { min: range.min, max: range.max }, pool);
  if (eur === 'out') return 'out';
  return lowUnknown ? 'unknown' : eur;
}

function eurRangeStatus(r: SizeRecord, range: RangeDef, pool?: SizeRecord[]): RangeStatus {
  if (range.min == null && range.max == null) return 'in';
  if (r.eur) return eurPosition(r.eur.value, range) === 'in' ? 'in' : 'out';
  const k = usOrder(r);
  if (!pool || k == null) return 'unknown';
  const b = usBounds(pool, r.brand, r.category, range);
  if (b.upperOut != null && k >= b.upperOut - SIZE_EPS) return 'out';
  if (b.lowerOut != null && k <= b.lowerOut + SIZE_EPS) return 'out';
  if (b.minIn != null && b.maxIn != null && k >= b.minIn - SIZE_EPS && k <= b.maxIn + SIZE_EPS) return 'in';
  return 'unknown';
}

export interface GridOption {
  key: string;
  value: number;
  suffix: KidsSuffix | null;
  label: string;
  /** Todas las tallas con esta etiqueta están fuera del rango configurado. */
  outOfRange: boolean;
  order: number;
}

/** Tallas disponibles (botones) para una marca/categoría/sistema, en orden físico. */
export function gridOptions(records: SizeRecord[], opts: ConvertOptions, ranges: StoreRanges): GridOption[] {
  const map = new Map<string, GridOption>();
  for (const r of filterRecords(records, opts)) {
    const v = systemValue(r, opts.system, opts.usGender);
    if (!v) continue;
    const suffix = v.suffix ?? null;
    const key = `${Math.round(v.value * 1000)}|${suffix ?? ''}`;
    const inRange = rangeStatus(r, ranges, records) !== 'out';
    const existing = map.get(key);
    if (existing) {
      if (inRange) existing.outOfRange = false;
      continue;
    }
    map.set(key, {
      key,
      value: v.value,
      suffix,
      label: displayLabel(v),
      outOfRange: !inRange,
      order: orderKey(opts.system, v.value, suffix, r.category),
    });
  }
  return [...map.values()].sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
}

/** Etiqueta normalizada para mostrar (coma → punto; conserva fracciones y sufijo publicados). */
export function displayLabel(v: SizeLabel): string {
  if (/\//.test(v.label)) return v.label.trim();
  const num = formatNumber(v.value);
  if (!v.suffix) return num;
  const raw = v.label.trim();
  const suffixText = raw.slice(raw.length - v.suffix.length);
  return `${num}${suffixText}`;
}
