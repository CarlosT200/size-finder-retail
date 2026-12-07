import type { CategoryId, StoreRanges, UsBasis } from '../types/size';

export interface CategoryDef {
  id: CategoryId;
  label: string;
  short: string;
  /** US por defecto de la categoría. */
  defaultUsBasis: UsBasis;
  hint: string;
}

export const CATEGORIES: CategoryDef[] = [
  { id: 'hombres', label: 'Hombres', short: 'Hombre', defaultUsBasis: 'men', hint: 'EUR 40–46' },
  { id: 'mujeres', label: 'Mujeres', short: 'Mujer', defaultUsBasis: 'women', hint: 'EUR 40–45 · según modelo' },
  { id: 'unisex', label: 'Unisex', short: 'Unisex', defaultUsBasis: 'men', hint: 'Tabla oficial de la marca' },
  { id: 'juveniles', label: 'Juveniles', short: 'Juvenil', defaultUsBasis: 'kids', hint: 'EUR 35.5–40.5' },
  { id: 'ninos', label: 'Niños', short: 'Niño', defaultUsBasis: 'kids', hint: 'EUR 28–35' },
  { id: 'bebes', label: 'Bebés', short: 'Bebé', defaultUsBasis: 'kids', hint: 'EUR 21–28' },
];

export const CATEGORY_BY_ID: Record<CategoryId, CategoryDef> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c]),
) as Record<CategoryId, CategoryDef>;

/** Rangos de trabajo de la tienda (editables desde Ajustes). Unisex: sin límite (tabla oficial). */
export const DEFAULT_RANGES: StoreRanges = {
  bebes: { min: 21, max: 28 },
  ninos: { min: 28, max: 35 },
  juveniles: { min: 35.5, max: 40.5 },
  hombres: { min: 40, max: 46 },
  mujeres: { min: 40, max: 45 },
  unisex: { min: null, max: null },
};

export function categoryLabel(id: CategoryId): string {
  return CATEGORY_BY_ID[id]?.label ?? id;
}
