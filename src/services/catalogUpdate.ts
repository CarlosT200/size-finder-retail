import type { CatalogFile } from '../types/size';
import { BUNDLED_CATALOG, validateCatalog } from '../data/catalog';
import { idbGet, idbSet, KEYS } from './storage';

export const CATALOG_URL = '/catalog/size-catalog.json';

/** Compara versiones tipo «2026.12.06-1» de forma numérica. */
export function compareVersions(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true });
}

export function isValidCatalog(c: unknown): c is CatalogFile {
  return !!c && validateCatalog(c as CatalogFile).length === 0;
}

/** Catálogo guardado localmente si es más nuevo que el empaquetado. */
export async function loadStoredCatalog(): Promise<CatalogFile | null> {
  const stored = await idbGet<CatalogFile>(KEYS.catalog);
  if (stored && isValidCatalog(stored) && compareVersions(stored.version, BUNDLED_CATALOG.version) > 0) return stored;
  return null;
}

export type UpdateResult =
  | { status: 'updated'; catalog: CatalogFile }
  | { status: 'current' }
  | { status: 'offline' }
  | { status: 'error'; message: string };

/** Consulta el catálogo publicado; si hay una versión válida más nueva, la guarda. */
export async function checkForCatalogUpdate(currentVersion: string): Promise<UpdateResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { status: 'offline' };
  try {
    const res = await fetch(CATALOG_URL, { cache: 'no-cache' });
    if (!res.ok) return { status: 'error', message: `HTTP ${res.status}` };
    const json = (await res.json()) as CatalogFile;
    await idbSet(KEYS.catalogCheckedAt, new Date().toISOString());
    if (!isValidCatalog(json)) return { status: 'error', message: 'Catálogo remoto inválido: se mantiene el actual.' };
    if (compareVersions(json.version, currentVersion) > 0) {
      await idbSet(KEYS.catalog, json);
      return { status: 'updated', catalog: json };
    }
    return { status: 'current' };
  } catch (e) {
    return { status: 'error', message: e instanceof Error ? e.message : 'Error de red' };
  }
}
