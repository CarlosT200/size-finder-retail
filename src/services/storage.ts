import { createStore, del, get, set } from 'idb-keyval';
import type { BrandId, CategoryId, SizeSystem, StoreRanges, UsGender } from '../types/size';
import { DEFAULT_RANGES } from '../data/categories';

export type ThemePref = 'system' | 'light' | 'dark';

export interface Preferences {
  theme: ThemePref;
  brand: BrandId;
  category: CategoryId;
  system: SizeSystem;
  usGender: UsGender;
  ranges: StoreRanges;
  showOutOfRange: boolean;
  favoriteBrands: BrandId[];
  favoriteCategories: CategoryId[];
  compareCategory: CategoryId | 'all';
  compareSystem: SizeSystem;
}

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'system',
  brand: 'nike',
  category: 'hombres',
  system: 'US',
  usGender: 'men',
  ranges: DEFAULT_RANGES,
  showOutOfRange: false,
  favoriteBrands: [],
  favoriteCategories: [],
  compareCategory: 'hombres',
  compareSystem: 'EUR',
};

export const PREFS_KEY = 'sf:prefs:v1';

/** Preferencias: localStorage (lectura síncrona para aplicar el tema sin parpadeo). */
export function loadPreferences(): Preferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return structuredClone(DEFAULT_PREFERENCES);
    const parsed = JSON.parse(raw) as Partial<Preferences>;
    return {
      ...structuredClone(DEFAULT_PREFERENCES),
      ...parsed,
      ranges: { ...DEFAULT_RANGES, ...(parsed.ranges ?? {}) },
    };
  } catch {
    return structuredClone(DEFAULT_PREFERENCES);
  }
}

export function savePreferences(p: Preferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {
    /* almacenamiento lleno o bloqueado: se ignora */
  }
}

// ---- IndexedDB (historial, aprendizaje, catálogo actualizado) ----

let store: ReturnType<typeof createStore> | null = null;
function db() {
  if (typeof indexedDB === 'undefined') return null;
  if (!store) store = createStore('size-finder', 'kv');
  return store;
}

export async function idbGet<T>(key: string): Promise<T | undefined> {
  const s = db();
  if (!s) return undefined;
  try {
    return await get<T>(key, s);
  } catch {
    return undefined;
  }
}

export async function idbSet<T>(key: string, value: T): Promise<void> {
  const s = db();
  if (!s) return;
  try {
    await set(key, value, s);
  } catch {
    /* sin IndexedDB (modo privado antiguo): se ignora */
  }
}

export async function idbDel(key: string): Promise<void> {
  const s = db();
  if (!s) return;
  try {
    await del(key, s);
  } catch {
    /* noop */
  }
}

export const KEYS = {
  history: 'history:v1',
  quiz: 'quiz:v1',
  catalog: 'catalog:v1',
  catalogCheckedAt: 'catalog-checked-at:v1',
} as const;
