/**
 * OCR opcional de etiquetas (tesseract.js, cargado bajo demanda).
 * El motor y el idioma se descargan desde la CDN de tesseract.js la primera vez (requiere conexión).
 * El resultado SIEMPRE se muestra como candidatos que el vendedor confirma manualmente.
 */

export interface OcrProgress {
  status: string;
  progress: number;
}

export async function recognizeImage(file: Blob, onProgress?: (p: OcrProgress) => void): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    logger: (m: { status: string; progress: number }) => onProgress?.({ status: m.status, progress: m.progress ?? 0 }),
  });
  try {
    const { data } = await worker.recognize(file);
    return data.text ?? '';
  } finally {
    await worker.terminate();
  }
}

/** Patrones de códigos de estilo frecuentes en etiquetas de calzado. */
const PATTERNS: { re: RegExp; hint: string }[] = [
  { re: /\b[A-Z]{2}\d{4}[-\s]?\d{3}\b/g, hint: 'Formato Nike/Jordan (AA1234-123)' },
  { re: /\b\d{6}[-\s]\d{3}\b/g, hint: 'Formato Nike/Jordan clásico (123456-789)' },
  { re: /\b\d{6}[-_\s]\d{2}\b/g, hint: 'Formato PUMA (123456-01)' },
  { re: /\b[A-Z]{1,2}\d{4,5}\b/g, hint: 'Formato adidas (AB1234)' },
  { re: /\b[MUWGPY][A-Z0-9]{5,9}\b/g, hint: 'Formato New Balance (MR530EMA)' },
];

export interface CodeCandidate {
  code: string;
  hint: string;
}

/** Extrae posibles códigos de estilo del texto reconocido (sin inventar: solo lo que aparece en el texto). */
export function extractCodeCandidates(text: string): CodeCandidate[] {
  const upper = text.toUpperCase().replace(/[|]/g, ' ');
  const seen = new Set<string>();
  const out: CodeCandidate[] = [];
  for (const { re, hint } of PATTERNS) {
    for (const m of upper.matchAll(re)) {
      const code = m[0].replace(/\s+/g, '-');
      if (!/\d/.test(code) || seen.has(code)) continue;
      seen.add(code);
      out.push({ code, hint });
    }
  }
  return out.slice(0, 12);
}

export interface SizeCandidate {
  system: 'US' | 'UK' | 'EUR' | 'CM';
  value: number;
  /** Texto para mostrar (p. ej. «CM etiqueta 27»). */
  label: string;
}

/**
 * Extrae tallas impresas en una etiqueta/caja (US, UK, EUR, CM/JP).
 * El CM o JP de una etiqueta es siempre «CM etiqueta» (talla nominal impresa), nunca largo del pie.
 * Solo devuelve lo que aparece en el texto; el vendedor confirma antes de buscar.
 */
export function extractSizeCandidates(text: string): SizeCandidate[] {
  const t = text.toUpperCase().replace(/,/g, '.');
  const out: SizeCandidate[] = [];
  const seen = new Set<string>();
  const add = (system: SizeCandidate['system'], value: number, label: string) => {
    const key = `${system}|${value}`;
    if (!Number.isFinite(value) || seen.has(key)) return;
    seen.add(key);
    out.push({ system, value, label });
  };
  for (const m of t.matchAll(/\bUS\s*(?:M|W|MEN|WOMEN)?\s*(\d{1,2}(?:\.5)?)\b/g)) add('US', Number(m[1]), `US ${m[1]}`);
  for (const m of t.matchAll(/\bUK\s*(\d{1,2}(?:\.5)?)\b/g)) add('UK', Number(m[1]), `UK ${m[1]}`);
  for (const m of t.matchAll(/\b(?:EUR|EU|FR)\s*(\d{2}(?:\.5)?)(\s*[12]\/3)?/g)) {
    const frac = m[2]?.trim();
    const value = Number(m[1]) + (frac === '1/3' ? 1 / 3 : frac === '2/3' ? 2 / 3 : 0);
    add('EUR', value, `EUR ${m[1]}${frac ? ` ${frac}` : ''}`);
  }
  for (const m of t.matchAll(/\b(CM|JP|JPN|MONDO)\s*(\d{2,3}(?:\.5)?)\b/g)) {
    const raw = Number(m[2]);
    const cm = raw >= 100 ? raw / 10 : raw; // JP 270 = 27 cm (talla nominal)
    if (cm >= 8 && cm <= 36) add('CM', cm, `CM etiqueta ${cm}`);
  }
  return out.slice(0, 8);
}
