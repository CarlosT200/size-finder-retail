import type { BrandId, CategoryId, SizeRecord, SizeSystem, UsGender } from '../types/size';
import { convert, systemValue, type ConversionResult, type SizeQuery } from './convert';
import { buildResultGroups, type ResultGroup } from './results';

export interface BrandComparison {
  brand: BrandId;
  /** La marca tiene tablas para esta categoría. */
  available: boolean;
  /** La marca publica el sistema buscado en esta categoría (p. ej. New Balance no publica CM etiqueta). */
  systemAvailable: boolean;
  result: ConversionResult;
  exact: ResultGroup[];
  lower: ResultGroup[];
  upper: ResultGroup[];
}

/**
 * Busca una talla en varias marcas a la vez (búsqueda universal), usando solo coincidencias exactas
 * de cada tabla oficial. Si una marca no tiene la talla exacta se devuelven las tallas oficiales
 * inmediatamente inferior y superior como alternativas (nunca se redondea).
 * Escalable: recibe la lista de marcas, no la tiene fija.
 */
export function compareBrands(
  records: SizeRecord[],
  q: SizeQuery,
  opts: { brands: BrandId[]; category: CategoryId; system: SizeSystem; usGender?: UsGender },
): BrandComparison[] {
  return opts.brands.map((brand) => {
    const scoped = records.filter((r) => r.brand === brand && r.category === opts.category);
    const result = convert(scoped, q, { brand, category: opts.category, system: opts.system, usGender: opts.usGender });
    return {
      brand,
      available: scoped.length > 0,
      systemAvailable: scoped.some((r) => systemValue(r, opts.system, opts.usGender) != null),
      result,
      exact: buildResultGroups(result.exact, scoped),
      lower: buildResultGroups(result.alternatives.lower, scoped),
      upper: buildResultGroups(result.alternatives.upper, scoped),
    };
  });
}
