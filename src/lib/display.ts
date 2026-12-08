import type { CategoryId, SizeLabel, SizeRecord, SizeSystem, StoreRanges, UsGender, ValidationStatus } from '../types/size';
import { BRAND_BY_ID, brandName } from '../data/brands';
import { CATEGORY_BY_ID } from '../data/categories';
import { displayLabel } from './convert';
import { formatNumber } from './parse';

export const NOT_VERIFIED = 'No verificado';

export const SYSTEM_LABEL: Record<SizeSystem, string> = {
  US: 'US',
  EUR: 'EUR',
  CM: 'CM etiqueta',
  FOOT: 'CM pie',
  UK: 'UK',
  CHL: 'CHL',
};

/** Rótulos cortos para tarjetas compactas. */
export const SYSTEM_SHORT: Record<SizeSystem, string> = {
  US: 'US',
  EUR: 'EUR',
  CM: 'CM etiq.',
  FOOT: 'CM pie',
  UK: 'UK',
  CHL: 'CHL',
};

export const SYSTEM_HELP: Record<SizeSystem, string> = {
  US: 'Talla estadounidense publicada por la marca.',
  EUR: 'Talla europea publicada por la marca (no es la escala chilena CHL).',
  CM: 'CM etiqueta: la talla en cm impresa en la caja o etiqueta (CM/JP). No es el largo del pie.',
  FOOT: 'CM pie: largo del pie en cm según la tabla de la marca. No es la talla impresa en la etiqueta.',
  UK: 'Talla británica publicada por la marca.',
  CHL: 'CHL: escala chilena publicada por PUMA Chile. No es EUR.',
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

/** CM etiqueta (talla nominal impresa). Nunca se completa con el largo del pie. */
export function cmLabelText(r: SizeRecord): string {
  return r.cmLabel != null ? formatNumber(r.cmLabel) : NOT_VERIFIED;
}

/** CM pie (largo del pie de la tabla oficial). Nunca se completa con el CM de etiqueta. */
export function footText(r: SizeRecord): string {
  return r.footLengthCm != null ? formatNumber(r.footLengthCm) : NOT_VERIFIED;
}

/** Leyenda bajo el CM etiqueta. */
export function cmLabelCaption(r: SizeRecord): string {
  if (r.cmLabel == null) return `${brandName(r.brand)} no lo publica en esta tabla`;
  return r.jpMm != null ? `Impreso en etiqueta · JP ${r.jpMm}` : 'Impreso en caja/etiqueta';
}

/** Leyenda bajo el CM pie. */
export function footCaption(r: SizeRecord): string {
  if (r.footLengthCm == null) return `${brandName(r.brand)} no lo publica en esta tabla`;
  return 'Largo del pie (tabla oficial)';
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

/** Texto para copiar al portapapeles (incluye la tabla complementaria, p. ej. PUMA Chile). */
export function copyText(r: SizeRecord, paired: SizeRecord[] = []): string {
  const lines = [brandTitle(r.brand, r.category)];
  for (const u of usPrimary(r)) lines.push(`${u.label}: ${u.value}`);
  lines.push(`EUR: ${labelText(r.eur)}`);
  if (r.chl) lines.push(`CHL (escala PUMA Chile, no es EUR): ${displayLabel(r.chl)}`);
  lines.push(`CM etiqueta: ${cmLabelText(r)}${r.jpMm != null ? ` (JP ${r.jpMm})` : ''}`);
  lines.push(`CM pie: ${footText(r)}`);
  for (const p of paired) {
    const parts = [
      p.chl ? `CHL ${displayLabel(p.chl)} (no es EUR)` : null,
      p.eur ? `EUR ${displayLabel(p.eur)}` : null,
      p.cmLabel != null ? `CM etiqueta ${formatNumber(p.cmLabel)}` : null,
    ]
      .filter(Boolean)
      .join(' · ');
    if (parts) lines.push(`${p.tableTitle}: ${parts}`);
  }
  for (const x of [r, ...paired]) lines.push(`Fuente: ${x.sourceName} (${x.region}, ${x.verifiedAt})`);
  return lines.join('\n');
}

export function rangeText(category: CategoryId, ranges: StoreRanges): string | null {
  const r = ranges[category];
  if (!r) return null;
  if (r.minUs != null) {
    const from = `desde US ${formatNumber(r.minUs)}`;
    const extra = r.min != null ? ` y EUR ${formatNumber(r.min)}` : '';
    return r.max != null ? `${from}${extra} hasta EUR ${formatNumber(r.max)}` : `${from}${extra}`;
  }
  if (r.min == null && r.max == null) return null;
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
      return cmLabelText(r);
    case 'FOOT':
      return footText(r);
    case 'CHL':
      return labelText(r.chl);
  }
}

export function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return url;
  }
}
