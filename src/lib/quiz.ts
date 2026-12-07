import type { BrandId, CategoryId, SizeRecord, SizeSystem, StoreRanges, UsGender } from '../types/size';
import { displayLabel, findExact, rangeStatus, systemValue } from './convert';

export type QuizMode = 'US-EUR' | 'EUR-US' | 'CM-US' | 'CM-EUR' | 'US-CM';
export type QuizModeSel = QuizMode | 'mixed';

export interface QuizModeDef {
  id: QuizMode;
  label: string;
  from: SizeSystem;
  to: SizeSystem;
}

export const QUIZ_MODES: QuizModeDef[] = [
  { id: 'US-EUR', label: 'US → EUR', from: 'US', to: 'EUR' },
  { id: 'EUR-US', label: 'EUR → US', from: 'EUR', to: 'US' },
  { id: 'CM-US', label: 'CM etiqueta → US', from: 'CM', to: 'US' },
  { id: 'CM-EUR', label: 'CM etiqueta → EUR', from: 'CM', to: 'EUR' },
  { id: 'US-CM', label: 'US → CM etiqueta', from: 'US', to: 'CM' },
];

const MODE_BY_ID = Object.fromEntries(QUIZ_MODES.map((m) => [m.id, m])) as Record<QuizMode, QuizModeDef>;

export interface QuizFilter {
  brands: BrandId[];
  categories: CategoryId[];
  mode: QuizModeSel;
  onlyInRange: boolean;
  ranges: StoreRanges;
}

export interface QuizQuestion {
  /** Clave estable (registro + modo) para repasar errores. */
  key: string;
  recordId: string;
  brand: BrandId;
  category: CategoryId;
  mode: QuizMode;
  from: SizeSystem;
  to: SizeSystem;
  usGender?: UsGender;
  prompt: string;
  answer: string;
  options: string[];
}

export type Rng = () => number;

/** Generador pseudoaleatorio con semilla (para pruebas reproducibles). */
export function seededRng(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rng: Rng): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** En Unisex las preguntas US usan US hombre (la tabla publica ambos). */
function usGenderFor(category: CategoryId): UsGender | undefined {
  return category === 'unisex' ? 'men' : undefined;
}

/**
 * Construye una pregunta a partir de un registro oficial.
 * Devuelve null si la pregunta sería ambigua (la talla de origen tiene más de una respuesta
 * publicada en la marca/categoría), si falta un dato o si el registro tiene conflicto en la fuente.
 */
export function questionFor(records: SizeRecord[], r: SizeRecord, mode: QuizMode, rng: Rng = Math.random): QuizQuestion | null {
  const m = MODE_BY_ID[mode];
  if (!m || r.status === 'conflict') return null;
  const g = usGenderFor(r.category);
  const fromV = systemValue(r, m.from, g);
  const toV = systemValue(r, m.to, g);
  if (!fromV || !toV) return null;

  const pool = records.filter((x) => x.brand === r.brand && x.category === r.category);
  const matches = findExact(pool, { value: fromV.value, suffix: fromV.suffix ?? null }, { system: m.from, usGender: g });
  const answers = new Set(
    matches
      .map((x) => systemValue(x, m.to, g))
      .filter((v): v is NonNullable<typeof v> => v != null)
      .map((v) => displayLabel(v)),
  );
  const answer = displayLabel(toV);
  if (answers.size !== 1 || !answers.has(answer)) return null;

  // Distractores: otras tallas oficiales de la misma tabla, las más cercanas a la respuesta.
  const candidates = new Map<string, number>();
  for (const x of pool.filter((p) => p.tableId === r.tableId)) {
    const v = systemValue(x, m.to, g);
    if (!v) continue;
    const label = displayLabel(v);
    if (label === answer || candidates.has(label)) continue;
    candidates.set(label, Math.abs(v.value - toV.value));
  }
  const distractors = [...candidates.entries()]
    .sort((a, b) => a[1] - b[1])
    .slice(0, 3)
    .map(([label]) => label);
  if (distractors.length < 1) return null;

  return {
    key: `${r.id}|${mode}`,
    recordId: r.id,
    brand: r.brand,
    category: r.category,
    mode,
    from: m.from,
    to: m.to,
    usGender: g,
    prompt: displayLabel(fromV),
    answer,
    options: shuffle([answer, ...distractors], rng),
  };
}

/** Registros que pueden originar preguntas según el filtro. */
export function eligibleRecords(records: SizeRecord[], f: QuizFilter): SizeRecord[] {
  return records.filter(
    (r) =>
      (f.brands.length === 0 || f.brands.includes(r.brand)) &&
      (f.categories.length === 0 || f.categories.includes(r.category)) &&
      r.status !== 'conflict' &&
      (!f.onlyInRange || rangeStatus(r, f.ranges, records) === 'in'),
  );
}

/** Siguiente pregunta aleatoria (evita repetir la anterior cuando es posible). */
export function nextQuestion(records: SizeRecord[], f: QuizFilter, rng: Rng = Math.random, avoidKey?: string): QuizQuestion | null {
  const pool = eligibleRecords(records, f);
  if (!pool.length) return null;
  for (let i = 0; i < 80; i++) {
    const r = pool[Math.floor(rng() * pool.length)];
    const mode = f.mode === 'mixed' ? QUIZ_MODES[Math.floor(rng() * QUIZ_MODES.length)].id : f.mode;
    const q = questionFor(records, r, mode, rng);
    if (q && (q.key !== avoidKey || i > 40)) return q;
  }
  return null;
}

/** Reconstruye una pregunta guardada (repaso de errores). */
export function questionFromKey(records: SizeRecord[], key: string, rng: Rng = Math.random): QuizQuestion | null {
  const sep = key.lastIndexOf('|');
  if (sep < 0) return null;
  const recordId = key.slice(0, sep);
  const mode = key.slice(sep + 1) as QuizMode;
  const r = records.find((x) => x.id === recordId);
  return r ? questionFor(records, r, mode, rng) : null;
}

export interface QuizSession {
  id: string;
  startedAt: string;
  label: string;
  correct: number;
  total: number;
}

export interface MistakeEntry {
  key: string;
  count: number;
  lastAt: string;
}

export interface QuizStore {
  sessions: QuizSession[];
  mistakes: MistakeEntry[];
}

export const EMPTY_QUIZ_STORE: QuizStore = { sessions: [], mistakes: [] };

export function recordMistake(store: QuizStore, key: string, now = new Date().toISOString()): QuizStore {
  const existing = store.mistakes.find((m) => m.key === key);
  const mistakes = existing
    ? store.mistakes.map((m) => (m.key === key ? { ...m, count: m.count + 1, lastAt: now } : m))
    : [{ key, count: 1, lastAt: now }, ...store.mistakes].slice(0, 200);
  return { ...store, mistakes };
}

export function clearMistake(store: QuizStore, key: string): QuizStore {
  return { ...store, mistakes: store.mistakes.filter((m) => m.key !== key) };
}
