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
  }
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
  if (SEGMENT_SUFFIXES.includes(suffix)) {
    return r.segmentAliases.includes(suffix) ? { ok: true } : { ok: false };
  }
  const recSuffix = label.suffix ?? null;
  if (recSuffix === suffix) return { ok: true };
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
    .filter((x) => !q.suffix || !SEGMENT_SUFFIXES.includes(q.suffix) || x.r.segmentAliases.includes(q.suffix));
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

/** ¿El registro está dentro del rango de trabajo configurado (EUR) para su categoría? */
export function rangeStatus(r: SizeRecord, ranges: StoreRanges): RangeStatus {
  const range = ranges[r.category];
  if (!range || (range.min == null && range.max == null)) return 'in';
  if (!r.eur) return 'unknown';
  if (range.min != null && r.eur.value < range.min - SIZE_EPS) return 'out';
  if (range.max != null && r.eur.value > range.max + SIZE_EPS) return 'out';
  return 'in';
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
    const inRange = rangeStatus(r, ranges) !== 'out';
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
