import type {
  CatalogFile,
  RawBrandFile,
  RawTable,
  SizeLabel,
  SizeRecord,
  ValidationStatus,
} from '../types/size';
import { formatNumber, parseNumber, parseSizeLabel } from '../lib/parse';
import { BRANDS } from './brands';
import meta from './meta.json';
import nike from './tables/nike.json';
import adidas from './tables/adidas.json';
import puma from './tables/puma.json';
import newBalance from './tables/new-balance.json';

/** Catálogo empaquetado con la app (funciona sin conexión desde la primera carga). */
export const BUNDLED_CATALOG: CatalogFile = {
  version: meta.catalogVersion,
  generatedAt: meta.generatedAt,
  brands: [nike, adidas, puma, newBalance] as unknown as RawBrandFile[],
};

const KNOWN_COLUMNS = new Set([
  'usMen',
  'usWomen',
  'usKids',
  'uk',
  'eur',
  'chl',
  'cmLabel',
  'jpMm',
  'footLengthCm',
  'footLengthIn',
]);

type Cell = string | null;

/** Devuelve las filas de una tabla como objetos columna → texto publicado. */
export function tableRows(table: RawTable): Record<string, Cell>[] {
  if (table.layout === 'columns') {
    const data = table.data as Record<string, Cell[]>;
    const keys = Object.keys(data);
    const rowCount = Math.max(...keys.map((k) => data[k].length));
    const rows: Record<string, Cell>[] = [];
    for (let i = 0; i < rowCount; i++) {
      const row: Record<string, Cell> = {};
      for (const k of keys) row[k] = data[k][i] ?? null;
      rows.push(row);
    }
    return rows;
  }
  const cols = table.columns ?? [];
  return (table.data as Cell[][]).map((arr) => {
    const row: Record<string, Cell> = {};
    cols.forEach((c, i) => {
      row[c] = arr[i] ?? null;
    });
    return row;
  });
}

function toLabel(text: Cell): SizeLabel | null {
  if (text == null) return null;
  const p = parseSizeLabel(text);
  if (!p) return null;
  return { value: p.value, label: String(text).trim(), suffix: p.suffix };
}

function toNumber(text: Cell): number | null {
  return parseNumber(text);
}

export interface CatalogIssue {
  tableId: string;
  message: string;
}

/** Valida la estructura de un catálogo (usado en pruebas y al recibir actualizaciones). */
export function validateCatalog(catalog: CatalogFile): CatalogIssue[] {
  const issues: CatalogIssue[] = [];
  if (!catalog || typeof catalog.version !== 'string' || !Array.isArray(catalog.brands)) {
    return [{ tableId: '*', message: 'Formato de catálogo inválido' }];
  }
  const ids = new Set<string>();
  for (const brand of catalog.brands) {
    for (const t of brand.tables) {
      if (ids.has(t.id)) issues.push({ tableId: t.id, message: 'ID de tabla duplicado' });
      ids.add(t.id);
      if (!t.sourceUrl?.startsWith('https://')) issues.push({ tableId: t.id, message: 'Falta URL de fuente HTTPS' });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(t.verifiedAt ?? '')) issues.push({ tableId: t.id, message: 'Fecha de verificación inválida' });
      if (!t.categories?.length) issues.push({ tableId: t.id, message: 'Sin categorías' });
      if (t.pairedWith && !brand.tables.some((x) => x.id === t.pairedWith)) {
        issues.push({ tableId: t.id, message: `pairedWith apunta a una tabla inexistente: «${t.pairedWith}»` });
      }
      if (t.layout === 'rows') {
        const n = t.columns?.length ?? 0;
        (t.data as Cell[][]).forEach((r, i) => {
          if (r.length !== n) issues.push({ tableId: t.id, message: `Fila ${i} con ${r.length} celdas (se esperaban ${n})` });
        });
      }
      const extras = new Set(Object.keys(t.extraColumns ?? {}));
      const rows = tableRows(t);
      rows.forEach((row, i) => {
        for (const [col, val] of Object.entries(row)) {
          if (val == null) continue;
          if (!KNOWN_COLUMNS.has(col) && !extras.has(col)) {
            issues.push({ tableId: t.id, message: `Columna desconocida «${col}»` });
            continue;
          }
          if (col === 'footLengthIn' || extras.has(col)) continue;
          const ok = col === 'jpMm' || col === 'cmLabel' || col === 'footLengthCm' ? parseNumber(val) != null : parseSizeLabel(val) != null;
          if (!ok) issues.push({ tableId: t.id, message: `Fila ${i}: valor no interpretable en ${col}: «${val}»` });
        }
      });
    }
  }
  return issues;
}

/** Normaliza las tablas fuente en registros de talla exactos (sin interpolar ni inferir). */
export function buildRecords(catalog: CatalogFile): SizeRecord[] {
  const out: SizeRecord[] = [];
  // Tablas complementarias (en ambos sentidos).
  const pairs = new Map<string, Set<string>>();
  const link = (a: string, b: string) => {
    if (!pairs.has(a)) pairs.set(a, new Set());
    pairs.get(a)!.add(b);
  };
  for (const brandFile of catalog.brands) {
    for (const t of brandFile.tables) {
      if (t.pairedWith) {
        link(t.id, t.pairedWith);
        link(t.pairedWith, t.id);
      }
    }
  }
  for (const brandFile of catalog.brands) {
    for (const table of brandFile.tables) {
      const pairedTableIds = [...(pairs.get(table.id) ?? [])];
      const rows = tableRows(table);
      rows.forEach((row, rowIndex) => {
        const usMen = toLabel(row.usMen);
        const usWomen = toLabel(row.usWomen);
        const usKids = toLabel(row.usKids);
        const jpMm = toNumber(row.jpMm);
        const cmLabel = table.cmLabelFromJpMm ? (jpMm != null ? jpMm / 10 : null) : toNumber(row.cmLabel);
        const override = table.rowOverrides?.find((o) => o.index === rowIndex);
        const status: ValidationStatus = override?.status ?? table.status;
        const notes = [...(table.notes ?? [])];
        if (override?.note) notes.unshift(override.note);
        const extras: SizeRecord['extras'] = {};
        for (const [key, label] of Object.entries(table.extraColumns ?? {})) {
          const v = row[key];
          if (v != null) extras[key] = { label, value: String(v) };
        }
        for (const cat of table.categories) {
          const us = cat.usBasis === 'men' ? usMen : cat.usBasis === 'women' ? usWomen : usKids;
          if (!us) continue; // la fila no aplica a esta categoría (p. ej. sin US mujer publicado)
          out.push({
            id: `${brandFile.brand}:${table.id}:${cat.id}:${rowIndex}`,
            brand: brandFile.brand,
            category: cat.id,
            tableId: table.id,
            tableTitle: table.title,
            segment: table.segment,
            segmentAliases: table.segmentAliases ?? [],
            rowIndex,
            usBasis: cat.usBasis,
            us,
            usMen,
            usWomen,
            eur: toLabel(row.eur),
            uk: toLabel(row.uk),
            chl: toLabel(row.chl),
            cmLabel,
            jpMm,
            footLengthCm: toNumber(row.footLengthCm),
            footLengthIn: row.footLengthIn ?? null,
            kidsSuffix: cat.usBasis === 'kids' ? us.suffix ?? null : null,
            extras,
            region: table.region,
            sourceName: table.sourceName,
            sourceUrl: table.sourceUrl,
            extraSources: table.extraSources ?? [],
            verifiedAt: table.verifiedAt,
            status,
            notes,
            cmLabelMeaning: table.cmLabelMeaning ?? null,
            footLengthMeaning: table.footLengthMeaning ?? null,
            pairedTableIds,
          });
        }
      });
    }
  }

  // Marcas que usan oficialmente las tablas de otra (Jordan → Nike).
  for (const brand of BRANDS) {
    if (!brand.tablesFrom) continue;
    const base = out.filter((r) => r.brand === brand.tablesFrom);
    for (const r of base) {
      out.push({
        ...r,
        id: `${brand.id}:${r.id}`,
        brand: brand.id,
        status: r.status === 'conflict' ? 'conflict' : 'parent-brand',
        notes: [
          `${brand.name} es una marca de Nike, Inc. y se vende con las tablas de calzado de Nike; no se encontró una tabla de calzado ${brand.name} separada. Verifica la ficha del producto.`,
          ...r.notes,
        ],
      });
    }
  }
  return out;
}

/** Tablas agrupadas por marca (incluye las derivadas) para la pantalla de Guías. */
export function tablesByBrand(catalog: CatalogFile): Record<string, RawTable[]> {
  const map: Record<string, RawTable[]> = {};
  for (const b of catalog.brands) map[b.brand] = b.tables;
  for (const brand of BRANDS) {
    if (brand.tablesFrom && map[brand.tablesFrom]) map[brand.id] = map[brand.tablesFrom];
  }
  return map;
}

export function displayCm(n: number | null): string {
  return n == null ? 'No verificado' : formatNumber(n);
}
