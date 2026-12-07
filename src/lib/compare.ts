import type { BrandId, CategoryId, SizeRecord, SizeSystem, UsGender } from '../types/size';
import { convert, groupEquivalent, type ConversionResult, type RecordGroup, type SizeQuery } from './convert';

export interface BrandComparison {
  brand: BrandId;
  /** La marca tiene tablas para esta categoría/sistema. */
  available: boolean;
  result: ConversionResult;
  exact: RecordGroup[];
  lower: RecordGroup[];
  upper: RecordGroup[];
}

/**
 * Compara una talla entre marcas usando solo coincidencias exactas de cada tabla oficial.
 * Si una marca no tiene la talla exacta se devuelven las tallas oficiales inmediatamente
 * inferior y superior como alternativas (nunca se redondea).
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
      result,
      exact: groupEquivalent(result.exact),
      lower: groupEquivalent(result.alternatives.lower),
      upper: groupEquivalent(result.alternatives.upper),
    };
  });
}
