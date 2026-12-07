import type { SizeRecord } from '../types/size';
import { groupEquivalent, type RecordGroup } from './convert';
import { sameNumber } from './parse';

/**
 * Grupo de resultado para mostrar: registros con los mismos valores publicados (`records`)
 * más las filas de tablas complementarias de la misma marca (`paired`), p. ej. PUMA Chile (CHL)
 * para la misma talla US que PUMA internacional (EUR). Cada valor conserva su tabla de origen.
 */
export interface ResultGroup extends RecordGroup {
  paired: SizeRecord[];
}

function sameUs(a: SizeRecord, b: SizeRecord): boolean {
  return !!a.us && !!b.us && sameNumber(a.us.value, b.us.value) && (a.us.suffix ?? null) === (b.us.suffix ?? null);
}

/** Filas de las tablas complementarias (misma marca, categoría y talla US). */
export function partnersOf(r: SizeRecord, pool: SizeRecord[]): SizeRecord[] {
  if (!r.pairedTableIds.length || !r.us) return [];
  return pool.filter(
    (x) => x.id !== r.id && x.brand === r.brand && x.category === r.category && r.pairedTableIds.includes(x.tableId) && sameUs(x, r),
  );
}

/**
 * Agrupa coincidencias para la presentación:
 * 1. Une filas con exactamente los mismos valores publicados (duplicados reales).
 * 2. Une una fila con su fila complementaria declarada en el catálogo (`pairedWith`) cuando ambas
 *    publican la misma talla US. La fila que publica EUR queda como principal; la otra se muestra
 *    aparte con su propio sistema (p. ej. CHL) y su fuente. Nunca se fusionan valores distintos.
 */
export function buildResultGroups(matches: SizeRecord[], pool: SizeRecord[]): ResultGroup[] {
  const groups = groupEquivalent(matches);
  const consumed = new Set<RecordGroup>();
  const out: ResultGroup[] = [];
  for (const g of groups) {
    if (consumed.has(g)) continue;
    consumed.add(g);
    const partners = partnersOf(g.primary, pool);
    for (const other of groups) {
      if (!consumed.has(other) && other.records.some((x) => partners.includes(x))) consumed.add(other);
    }
    if (!partners.length) {
      out.push({ ...g, paired: [] });
      continue;
    }
    if (!g.primary.eur) {
      const withEur = partners.filter((p) => p.eur);
      if (withEur.length) {
        out.push({ primary: withEur[0], records: withEur, paired: [...g.records, ...partners.filter((p) => !p.eur)] });
        continue;
      }
    }
    out.push({ ...g, paired: partners });
  }
  return out;
}

/** Todos los registros de un grupo (para fuentes y copiado). */
export function groupRecords(g: ResultGroup): SizeRecord[] {
  return [...g.records, ...g.paired];
}
