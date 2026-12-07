import type { CategoryId, SizeLabel, SizeRecord, SizeSystem, StoreRanges, UsGender, ValidationStatus } from '../types/size';
import { BRAND_BY_ID } from '../data/brands';
import { CATEGORY_BY_ID } from '../data/categories';
import { displayLabel } from './convert';
import { formatNumber } from './parse';

export const NOT_VERIFIED = 'No verificado';

export const SYSTEM_LABEL: Record<SizeSystem, string> = {
  US: 'US',
  EUR: 'EUR',
  CM: 'CM',
  FOOT: 'Largo pie',
  UK: 'UK',
};

export const SYSTEM_HELP: Record<SizeSystem, string> = {
  US: 'Talla estadounidense publicada por la marca.',
  EUR: 'Talla europea publicada por la marca (no es la escala chilena CHL).',
  CM: 'CM de etiqueta: talla nominal impresa en la caja/etiqueta (CM/JP). No es necesariamente el largo del pie.',
  FOOT: 'Largo del pie en cm según la tabla de la marca (medida del pie, no talla de etiqueta).',
  UK: 'Talla británica publicada por la marca.',
};

export interface StatusInfo {
  label: string;
  tone: 'ok' | 'info' | 'warn' | 'muted';
  help: string;
}

export const STATUS_INFO: Record<ValidationStatus, StatusInfo> = {
  verified: { label: 'Verificado', tone: 'ok', help: 'Dato publicado en la tabla oficial de la marca.' },
  'verified-note': {
    label: 'Verificado con notas',
    tone: 'info',
    help: 'Dato publicado en la tabla oficial, con observaciones documentadas.',
  },
  'parent-brand': {
    label: 'Tabla Nike',
    tone: 'info',
    help: 'La marca usa las tablas oficiales de su marca matriz.',
  },
  conflict: { label: 'Conflicto en la fuente', tone: 'warn', help: 'La fuente oficial publica datos inconsistentes para esta fila.' },
  unverified: { label: NOT_VERIFIED, tone: 'muted', help: 'Sin fuente oficial verificable.' },
};

export function labelText(v: SizeLabel | null | undefined): string {
  return v ? displayLabel(v) : NOT_VERIFIED;
}

export function brandTitle(brand: string, category: CategoryId): string {
  const b = BRAND_BY_ID[brand]?.short ?? brand.toUpperCase();
  const c = CATEGORY_BY_ID[category]?.short.toUpperCase() ?? category.toUpperCase();
  return `${b} — ${c}`;
}

export interface CmDisplay {
  value: string;
  /** 'label' = CM de etiqueta; 'foot' = largo del pie (la marca no publica CM de etiqueta). */
  kind: 'label' | 'foot' | null;
  caption: string;
}

/** CM a mostrar en grande: CM de etiqueta si existe; si no, el largo del pie (rotulado como tal). */
export function cmDisplay(r: SizeRecord): CmDisplay {
  if (r.cmLabel != null) {
    return { value: formatNumber(r.cmLabel), kind: 'label', caption: r.jpMm != null ? `Etiqueta · JP ${r.jpMm}` : 'Etiqueta CM/JP' };
  }
  if (r.footLengthCm != null) {
    return { value: formatNumber(r.footLengthCm), kind: 'foot', caption: 'Largo del pie (no es CM de etiqueta)' };
  }
  return { value: NOT_VERIFIED, kind: null, caption: 'La fuente no publica CM' };
}

export interface UsLine {
  label: string;
  value: string;
}

/**
 * US principal de la categoría. En Unisex se muestran US hombre y US mujer (ambos principales),
 * tal como lo exige la tabla oficial unisex.
 */
export function usPrimary(r: SizeRecord): UsLine[] {
  if (r.category === 'unisex') {
    return [
      { label: 'US hombre', value: labelText(r.usMen) },
      { label: 'US mujer', value: labelText(r.usWomen) },
    ];
  }
  return [{ label: 'US', value: labelText(r.us) }];
}

/** US adicionales publicados en la misma fila (p. ej. US mujer en la tabla adulta de adidas). */
export function usSecondary(r: SizeRecord): UsLine[] {
  if (r.category === 'unisex') return [];
  const out: UsLine[] = [];
  if (r.usBasis !== 'men' && r.usMen) out.push({ label: 'US hombre', value: displayLabel(r.usMen) });
  if (r.usBasis !== 'women' && r.usWomen) out.push({ label: 'US mujer', value: displayLabel(r.usWomen) });
  return out;
}

/** Texto para copiar al portapapeles. */
export function copyText(r: SizeRecord): string {
  const lines = [brandTitle(r.brand, r.category)];
  for (const u of usPrimary(r)) lines.push(`${u.label}: ${u.value}`);
  lines.push(`EUR: ${labelText(r.eur)}`);
  if (r.chl) lines.push(`CHL (escala PUMA Chile): ${displayLabel(r.chl)}`);
  const cm = cmDisplay(r);
  if (cm.kind === 'label') lines.push(`CM: ${cm.value}`);
  else if (cm.kind === 'foot') lines.push(`CM etiqueta: ${NOT_VERIFIED} · Largo del pie: ${cm.value} cm`);
  else lines.push(`CM: ${NOT_VERIFIED}`);
  lines.push(`Fuente: ${r.sourceName} (${r.region}, ${r.verifiedAt})`);
  return lines.join('\n');
}

export function rangeText(category: CategoryId, ranges: StoreRanges): string | null {
  const r = ranges[category];
  if (!r || (r.min == null && r.max == null)) return null;
  if (r.min != null && r.max != null) return `EUR ${formatNumber(r.min)}–${formatNumber(r.max)}`;
  if (r.min != null) return `desde EUR ${formatNumber(r.min)}`;
  return `hasta EUR ${formatNumber(r.max as number)}`;
}

/** Texto corto de una talla en un sistema (para listas y comparaciones). */
export function shortValue(r: SizeRecord, system: SizeSystem, usGender?: UsGender): string {
  switch (system) {
    case 'US':
      return labelText(usGender === 'men' ? r.usMen : usGender === 'women' ? r.usWomen : r.us);
    case 'EUR':
      return labelText(r.eur);
    case 'UK':
      return labelText(r.uk);
    case 'CM':
      return r.cmLabel != null ? formatNumber(r.cmLabel) : NOT_VERIFIED;
    case 'FOOT':
      return r.footLengthCm != null ? formatNumber(r.footLengthCm) : NOT_VERIFIED;
  }
}

export function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return url;
  }
}
