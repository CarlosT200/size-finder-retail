import type { KidsSuffix, SizeSystem } from '../types/size';

const UNICODE_FRACTIONS: Record<string, string> = {
  '½': ' 1/2',
  '⅓': ' 1/3',
  '⅔': ' 2/3',
  '¼': ' 1/4',
  '¾': ' 3/4',
};

const EMPTY_TOKENS = new Set(['', '-', '--', '—', 'n/a', 'na', 'null']);

/**
 * Convierte un texto numérico a número.
 * Acepta punto o coma decimal («11.5», «11,5»), fracciones («42 2/3», «42⅔», «2/3») y enteros.
 * Devuelve null si el texto no es un número válido.
 */
export function parseNumber(text: string | null | undefined): number | null {
  if (text == null) return null;
  let s = String(text).trim();
  if (EMPTY_TOKENS.has(s.toLowerCase())) return null;
  for (const [ch, rep] of Object.entries(UNICODE_FRACTIONS)) s = s.split(ch).join(rep);
  s = s.replace(/\s+/g, ' ').trim();

  // Entero + fracción: «42 2/3», «42-2/3»
  let m = s.match(/^(\d+)[\s-]+(\d+)\s*\/\s*(\d+)$/);
  if (m) {
    const den = Number(m[3]);
    if (den === 0) return null;
    return Number(m[1]) + Number(m[2]) / den;
  }
  // Solo fracción: «2/3»
  m = s.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (m) {
    const den = Number(m[2]);
    if (den === 0) return null;
    return Number(m[1]) / den;
  }
  // Decimal con punto o coma
  m = s.match(/^(\d+)(?:[.,](\d+))?$/);
  if (m) return Number(m[2] ? `${m[1]}.${m[2]}` : m[1]);
  return null;
}

export interface ParsedLabel {
  value: number;
  suffix: KidsSuffix | null;
  isFraction: boolean;
}

const SUFFIX_RE = /^(.*?\d(?:\s*\d\s*\/\s*\d)?)\s*(C|Y|K|TD|PS|GS)$/i;

function normSuffix(s: string): KidsSuffix {
  return s.toUpperCase() as KidsSuffix;
}

/** Interpreta una etiqueta publicada («3.5Y», «10C», «5.5k», «36 2/3», «6,5»). */
export function parseSizeLabel(label: string | null | undefined): ParsedLabel | null {
  if (label == null) return null;
  const s = String(label).trim();
  if (EMPTY_TOKENS.has(s.toLowerCase())) return null;
  let suffix: KidsSuffix | null = null;
  let body = s;
  const m = s.match(SUFFIX_RE);
  if (m) {
    body = m[1];
    suffix = normSuffix(m[2]);
  }
  const value = parseNumber(body);
  if (value == null) return null;
  return { value, suffix, isFraction: /\//.test(body) || /[⅓⅔½¼¾]/.test(body) };
}

export interface ParsedInput extends ParsedLabel {
  raw: string;
  /** Sistema detectado por prefijo/sufijo («US 9», «EU 42», «29.5 cm», «JP 295»). */
  system: SizeSystem | null;
  /** Avisos de interpretación (p. ej. JP en mm convertido a cm). */
  notes: string[];
}

/**
 * Interpreta lo que escribe el vendedor.
 * Ejemplos: «11.5», «11,5», «42 2/3», «12C», «3.5 Y», «US 9», «EU 44», «29,5 cm», «JP 295», «5.5 GS».
 */
export function parseUserInput(text: string): ParsedInput | null {
  const raw = text;
  let s = text.trim();
  if (!s) return null;
  const notes: string[] = [];
  let system: SizeSystem | null = null;
  let jpMm = false;

  const prefix = s.match(/^(US|EUR|EU|UK|CM|JP|JPN|MONDO|CHL)\b\.?\s*/i);
  if (prefix) {
    const p = prefix[1].toUpperCase();
    if (p === 'US') system = 'US';
    else if (p === 'EU' || p === 'EUR') system = 'EUR';
    else if (p === 'UK') system = 'UK';
    else if (p === 'CM') system = 'CM';
    else if (p === 'CHL') system = 'CHL';
    else {
      system = 'CM';
      jpMm = true;
    }
    s = s.slice(prefix[0].length);
  }
  const unit = s.match(/\s*(cm|mm)\.?$/i);
  if (unit) {
    system = 'CM';
    if (unit[1].toLowerCase() === 'mm') jpMm = true;
    s = s.slice(0, s.length - unit[0].length);
  }

  const parsed = parseSizeLabel(s);
  if (!parsed) return null;
  let value = parsed.value;
  if (jpMm && value >= 100) {
    value = value / 10;
    notes.push(`Valor en milímetros interpretado como ${formatNumber(value)} cm.`);
  }
  if (parsed.suffix && system && system !== 'US' && system !== 'UK') {
    // Un sufijo infantil solo tiene sentido en US/UK.
    return null;
  }
  if (parsed.suffix && !system) system = 'US';
  if (parsed.suffix === 'TD' || parsed.suffix === 'PS' || parsed.suffix === 'GS') {
    notes.push(`${parsed.suffix} es una denominación de segmento infantil de Nike/Jordan; se busca en ese segmento.`);
  }
  return { ...parsed, value, raw, system, notes };
}

/** Formatea un número sin ceros innecesarios (29.5, 27, 16.8). */
export function formatNumber(n: number): string {
  if (Number.isInteger(n)) return String(n);
  const thirds = Math.round(n * 3);
  if (Math.abs(n * 3 - thirds) < 1e-6 && Math.abs(n * 2 - Math.round(n * 2)) > 1e-6) {
    const whole = Math.floor(thirds / 3);
    const rest = thirds - whole * 3;
    return `${whole} ${rest}/3`;
  }
  return String(Math.round(n * 100) / 100);
}

/** Tolerancia para comparar tallas (las tallas publicadas difieren al menos en 1/6 de punto). */
export const SIZE_EPS = 0.011;

export function sameNumber(a: number, b: number): boolean {
  return Math.abs(a - b) < SIZE_EPS;
}
