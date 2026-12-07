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
