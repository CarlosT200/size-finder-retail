import type { SizeRecord, SizeSystem } from '../types/size';

/** Orden de presentación de los sistemas de talla. */
export const SYSTEM_ORDER: SizeSystem[] = ['US', 'EUR', 'CM', 'FOOT', 'UK', 'CHL'];

/** Sistemas con al menos un dato publicado en los registros dados. */
export function availableSystems(records: SizeRecord[]): Set<SizeSystem> {
  const s = new Set<SizeSystem>();
  for (const r of records) {
    if (r.us) s.add('US');
    if (r.eur) s.add('EUR');
    if (r.uk) s.add('UK');
    if (r.chl) s.add('CHL');
    if (r.cmLabel != null) s.add('CM');
    if (r.footLengthCm != null) s.add('FOOT');
  }
  return s;
}

/**
 * Devuelve un sistema válido para los datos disponibles.
 * - Conserva el actual si está disponible.
 * - Si no, elige otro (US primero) sin pasar nunca de «CM etiqueta» a «CM pie» ni al revés:
 *   son medidas distintas y la consulta no puede reinterpretarse.
 */
export function resolveSystem(current: SizeSystem, available: Set<SizeSystem>): SizeSystem | null {
  if (available.has(current)) return current;
  const preference: SizeSystem[] = ['US', 'EUR', 'UK', 'CM', 'FOOT', 'CHL'];
  const avoid: SizeSystem | null = current === 'CM' ? 'FOOT' : current === 'FOOT' ? 'CM' : null;
  return preference.find((s) => available.has(s) && s !== avoid) ?? preference.find((s) => available.has(s)) ?? null;
}
