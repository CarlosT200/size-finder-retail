/** Identificador de marca (extensible: cualquier string registrado en brands.ts). */
export type BrandId = string;

/** Categorías de trabajo de la tienda. */
export type CategoryId = 'bebes' | 'ninos' | 'juveniles' | 'hombres' | 'mujeres' | 'unisex';

/**
 * Sistemas de talla.
 * - US / EUR / UK: tallas publicadas.
 * - CM: CM nominal de etiqueta (o JP convertido a cm cuando la fuente lo confirma).
 * - FOOT: longitud del pie en cm publicada por la marca («CM pie»).
 * - CHL: escala chilena publicada por PUMA Chile (no es EUR).
 */
export type SizeSystem = 'US' | 'EUR' | 'CM' | 'FOOT' | 'UK' | 'CHL';

/** Qué US usar al buscar en categorías que publican US hombre y US mujer. */
export type UsGender = 'men' | 'women';

export type UsBasis = 'men' | 'women' | 'kids';

/** Sufijos infantiles reconocidos. TD/PS/GS son alias de segmento (nomenclatura Nike). */
export type KidsSuffix = 'C' | 'Y' | 'K' | 'TD' | 'PS' | 'GS';

export type ValidationStatus =
  | 'verified' // dato publicado por la fuente oficial
  | 'verified-note' // publicado, con observaciones documentadas
  | 'parent-brand' // tabla de la marca matriz (p. ej. Jordan → Nike)
  | 'conflict' // la fuente es inconsistente para este registro
  | 'unverified'; // sin fuente verificable

/** Valor de talla: número normalizado + etiqueta exactamente como se publica. */
export interface SizeLabel {
  value: number;
  label: string;
  suffix?: KidsSuffix | null;
}

export interface SourceRef {
  label: string;
  url: string;
}

/** Registro normalizado de talla (una fila de una tabla oficial, en una categoría). */
export interface SizeRecord {
  id: string;
  brand: BrandId;
  category: CategoryId;
  tableId: string;
  tableTitle: string;
  /** Segmento / rango publicado (p. ej. «Big Kids (GS)», «Hombre · Chile (CHL)»). */
  segment: string;
  segmentAliases: string[];
  /** Posición de la fila en la tabla publicada (orden de la fuente). */
  rowIndex: number;
  usBasis: UsBasis;
  /** Talla US principal de la categoría (hombre, mujer o infantil). */
  us: SizeLabel | null;
  usMen: SizeLabel | null;
  usWomen: SizeLabel | null;
  eur: SizeLabel | null;
  uk: SizeLabel | null;
  /** Escala chilena publicada por PUMA Chile (no es EUR). */
  chl: SizeLabel | null;
  /** CM nominal de etiqueta (CM/JP), en cm. */
  cmLabel: number | null;
  /** JP publicado en milímetros (adidas). */
  jpMm: number | null;
  /** Longitud del pie publicada (cm). */
  footLengthCm: number | null;
  /** Longitud del pie publicada en pulgadas (texto tal cual). */
  footLengthIn: string | null;
  kidsSuffix: KidsSuffix | null;
  /** Columnas adicionales publicadas (definidas en extraColumns de la tabla). */
  extras: Record<string, { label: string; value: string }>;
  region: string;
  sourceName: string;
  sourceUrl: string;
  extraSources: SourceRef[];
  verifiedAt: string;
  status: ValidationStatus;
  notes: string[];
  cmLabelMeaning: string | null;
  footLengthMeaning: string | null;
  /**
   * Tablas complementarias de la misma marca y categoría (p. ej. PUMA Chile ↔ PUMA internacional):
   * publican la misma talla US en sistemas distintos (CHL vs EUR). Solo se usan para agrupar la presentación.
   */
  pairedTableIds: string[];
}

/** Formato JSON de las tablas fuente (src/data/tables/*.json). */
export type RawColumn =
  | 'usMen'
  | 'usWomen'
  | 'usKids'
  | 'uk'
  | 'eur'
  | 'chl'
  | 'cmLabel'
  | 'jpMm'
  | 'footLengthCm'
  | 'footLengthIn'
  | string;

export interface RawTable {
  id: string;
  title: string;
  segment: string;
  segmentAliases?: string[];
  categories: { id: CategoryId; usBasis: UsBasis }[];
  region: string;
  sourceName: string;
  sourceUrl: string;
  extraSources?: SourceRef[];
  verifiedAt: string;
  status: ValidationStatus;
  cmLabelFromJpMm?: boolean;
  cmLabelMeaning?: string;
  footLengthMeaning?: string;
  notes?: string[];
  extraColumns?: Record<string, string>;
  layout: 'columns' | 'rows';
  columns?: RawColumn[];
  data: Record<string, (string | null)[]> | (string | null)[][];
  rowOverrides?: { index: number; status?: ValidationStatus; note: string }[];
  /** ID de la tabla complementaria de la misma marca (misma talla US, otro sistema). */
  pairedWith?: string;
}

export interface RawBrandFile {
  brand: BrandId;
  tables: RawTable[];
}

export interface CatalogFile {
  version: string;
  generatedAt: string;
  brands: RawBrandFile[];
}

/** Rango de trabajo de la tienda. `min`/`max` en EUR. */
export interface StoreRange {
  min: number | null;
  max: number | null;
  /**
   * Mínimo expresado en la talla US de la categoría (en Mujeres, US mujer). Se compara con la talla
   * US publicada en cada fila oficial, así que respeta la equivalencia exacta de cada marca.
   */
  minUs?: number | null;
}

export type StoreRanges = Record<CategoryId, StoreRange>;
