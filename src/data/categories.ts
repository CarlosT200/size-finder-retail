import type { CategoryId, StoreRanges, UsBasis } from '../types/size';

export interface CategoryDef {
  id: CategoryId;
  label: string;
  short: string;
  /** US por defecto de la categoría. */
  defaultUsBasis: UsBasis;
  hint: string;
  /** Unidad del mínimo del rango de la tienda (por defecto EUR). Mujeres: US mujer. */
  minUnit?: 'US';
}

export const CATEGORIES: CategoryDef[] = [
  { id: 'hombres', label: 'Hombres', short: 'Hombre', defaultUsBasis: 'men', hint: 'EUR 40–46' },
  { id: 'mujeres', label: 'Mujeres', short: 'Mujer', defaultUsBasis: 'women', hint: 'US 5 a EUR 45 · según modelo', minUnit: 'US' },
  { id: 'unisex', label: 'Unisex', short: 'Unisex', defaultUsBasis: 'men', hint: 'Tabla oficial de la marca' },
  { id: 'juveniles', label: 'Juveniles', short: 'Juvenil', defaultUsBasis: 'kids', hint: 'EUR 35.5–40.5' },
  { id: 'ninos', label: 'Niños', short: 'Niño', defaultUsBasis: 'kids', hint: 'EUR 28–35' },
  { id: 'bebes', label: 'Bebés', short: 'Bebé', defaultUsBasis: 'kids', hint: 'EUR 21–28' },
];

export const CATEGORY_BY_ID: Record<CategoryId, CategoryDef> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c]),
) as Record<CategoryId, CategoryDef>;

/**
 * Rangos de trabajo de la tienda (editables desde Ajustes). Unisex: sin límite (tabla oficial).
 * Mujeres: desde US 5 (mujer) según la tabla de cada marca, hasta EUR 45.
 */
export const DEFAULT_RANGES: StoreRanges = {
  bebes: { min: 21, max: 28 },
  ninos: { min: 28, max: 35 },
  juveniles: { min: 35.5, max: 40.5 },
  hombres: { min: 40, max: 46 },
  mujeres: { min: null, max: 45, minUs: 5 },
  unisex: { min: null, max: null },
};

/** Rango por defecto anterior de Mujeres (EUR 40–45), para migrar preferencias guardadas. */
export const LEGACY_WOMEN_RANGE = { min: 40, max: 45 } as const;

export function categoryLabel(id: CategoryId): string {
  return CATEGORY_BY_ID[id]?.label ?? id;
}
