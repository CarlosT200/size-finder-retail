import { describe, expect, it } from 'vitest';
import { BUNDLED_CATALOG, buildRecords, validateCatalog } from '../data/catalog';
import { DEFAULT_RANGES } from '../data/categories';
import {
  convert,
  findExact,
  gridOptions,
  groupEquivalent,
  rangeStatus,
  systemValue,
  type ConvertOptions,
} from '../lib/convert';
import { parseUserInput } from '../lib/parse';
import type { SizeRecord, StoreRanges } from '../types/size';

const records = buildRecords(BUNDLED_CATALOG);

/** Atajo: busca a partir de texto como lo escribiría el vendedor. */
function lookup(text: string, opts: ConvertOptions) {
  const q = parseUserInput(text);
  if (!q) throw new Error(`No se pudo interpretar «${text}»`);
  return convert(records, q, opts);
}

function only(rs: SizeRecord[]): SizeRecord {
  expect(rs).toHaveLength(1);
  return rs[0];
}

describe('Integridad del catálogo', () => {
  it('no tiene errores de estructura ni valores ininterpretables', () => {
    expect(validateCatalog(BUNDLED_CATALOG)).toEqual([]);
  });

  it('cada registro tiene marca, categoría, fuente HTTPS, región, fecha y estado', () => {
    expect(records.length).toBeGreaterThan(500);
    for (const r of records) {
      expect(r.id).toBeTruthy();
      expect(r.brand).toBeTruthy();
      expect(r.category).toBeTruthy();
      expect(r.segment).toBeTruthy();
      expect(r.sourceUrl).toMatch(/^https:\/\//);
      expect(r.region).toBeTruthy();
      expect(r.verifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r.status).toBeTruthy();
      expect(r.us).not.toBeNull();
    }
  });

  it('los ID de registro son únicos', () => {
    expect(new Set(records.map((r) => r.id)).size).toBe(records.length);
  });

  it('incluye las 5 marcas de la tienda (sin Converse)', () => {
    const brands = new Set(records.map((r) => r.brand));
    for (const b of ['nike', 'adidas', 'puma', 'new-balance', 'jordan']) expect(brands).toContain(b);
    expect(brands.has('converse')).toBe(false);
  });
});

describe('Casos de referencia (hombre/unisex)', () => {
  const nikeMen: ConvertOptions = { brand: 'nike', category: 'hombres', system: 'US' };

  it('Nike US 9 = EUR 42.5 = CM 27', () => {
    const r = only(lookup('9', nikeMen).exact);
    expect(r.eur?.value).toBe(42.5);
    expect(r.cmLabel).toBe(27);
  });

  it('Nike US 11.5 = EUR 45.5 = CM 29.5', () => {
    const r = only(lookup('11.5', nikeMen).exact);
    expect(r.eur?.value).toBe(45.5);
    expect(r.cmLabel).toBe(29.5);
  });

  it('Nike US 12 = EUR 46 = CM 30', () => {
    const r = only(lookup('12', nikeMen).exact);
    expect(r.eur?.value).toBe(46);
    expect(r.cmLabel).toBe(30);
  });

  it('adidas US 11.5 = EUR 46 = JP 295 = 29.5 cm nominal', () => {
    const r = only(lookup('11.5', { brand: 'adidas', category: 'hombres', system: 'US' }).exact);
    expect(r.eur?.label).toBe('46');
    expect(r.jpMm).toBe(295);
    expect(r.cmLabel).toBe(29.5);
  });

  it('PUMA US 9 = EUR 42 = CM 27 (tabla internacional)', () => {
    const res = lookup('9', { brand: 'puma', category: 'hombres', system: 'US' });
    const intl = res.exact.find((r) => r.tableId === 'puma-intl-men')!;
    expect(intl.eur?.value).toBe(42);
    expect(intl.cmLabel).toBe(27);
  });

  it('PUMA US 11 = EUR 44.5 = CM 29', () => {
    const res = lookup('11', { brand: 'puma', category: 'hombres', system: 'US' });
    const intl = res.exact.find((r) => r.tableId === 'puma-intl-men')!;
    expect(intl.eur?.value).toBe(44.5);
    expect(intl.cmLabel).toBe(29);
  });

  it('New Balance US hombre 11 = EUR 45 = longitud de referencia 29 cm', () => {
    const r = only(lookup('11', { brand: 'new-balance', category: 'hombres', system: 'US' }).exact);
    expect(r.eur?.value).toBe(45);
    expect(r.footLengthCm).toBe(29);
    expect(r.cmLabel).toBeNull(); // NB no publica CM de etiqueta
  });

  it('New Balance US hombre 12 = EUR 46.5 = longitud de referencia 30 cm', () => {
    const r = only(lookup('12', { brand: 'new-balance', category: 'hombres', system: 'US' }).exact);
    expect(r.eur?.value).toBe(46.5);
    expect(r.footLengthCm).toBe(30);
  });
});

describe('Conversión US → EUR y CM', () => {
  it('convierte US 10 Nike hombre a EUR 44 y CM 28', () => {
    const r = only(lookup('10', { brand: 'nike', category: 'hombres', system: 'US' }).exact);
    expect(r.eur?.label).toBe('44');
    expect(r.cmLabel).toBe(28);
    expect(r.footLengthCm).toBe(27.1);
  });
});

describe('Conversión EUR → US y CM', () => {
  it('EUR 44 Nike hombre → US 10, CM 28', () => {
    const r = only(lookup('44', { brand: 'nike', category: 'hombres', system: 'EUR' }).exact);
    expect(r.us?.label).toBe('10');
    expect(r.cmLabel).toBe(28);
  });

  it('EUR 42 PUMA hombre → US 9 (solo tabla internacional: Chile publica CHL, no EUR)', () => {
    const res = lookup('42', { brand: 'puma', category: 'hombres', system: 'EUR' });
    const r = only(res.exact);
    expect(r.tableId).toBe('puma-intl-men');
    expect(r.us?.label).toBe('9');
  });
});

describe('Conversión CM → US y EUR', () => {
  it('CM 29.5 Nike hombre → US 11.5 / EUR 45.5', () => {
    const r = only(lookup('29,5', { brand: 'nike', category: 'hombres', system: 'CM' }).exact);
    expect(r.us?.label).toBe('11.5');
    expect(r.eur?.label).toBe('45.5');
  });

  it('«JP 295» se interpreta como 29.5 cm y encuentra adidas US 11.5', () => {
    const q = parseUserInput('JP 295')!;
    expect(q.system).toBe('CM');
    expect(q.value).toBe(29.5);
    const r = only(findExact(records, q, { brand: 'adidas', category: 'hombres', system: 'CM' }));
    expect(r.us?.label).toBe('11.5');
  });

  it('longitud del pie (FOOT) es distinta del CM de etiqueta', () => {
    const r = only(lookup('27', { brand: 'nike', category: 'hombres', system: 'CM' }).exact);
    expect(r.cmLabel).toBe(27);
    expect(r.footLengthCm).toBe(26.2);
    expect(lookup('27', { brand: 'nike', category: 'hombres', system: 'FOOT' }).exact).toHaveLength(0);
  });
});

describe('Diferencias entre marcas', () => {
  it('EUR 44 no corresponde al mismo US en todas las marcas', () => {
    const us = (brand: string) =>
      lookup('44', { brand, category: 'hombres', system: 'EUR' }).exact.map((r) => r.us?.label);
    expect(us('nike')).toEqual(['10']);
    expect(us('puma')).toEqual(['10.5']);
    expect(us('new-balance')).toEqual(['10']);
    expect(us('adidas')).toEqual(['10']);
  });

  it('US 9 hombre: Nike EUR 42.5, adidas EUR 42 2/3, PUMA EUR 42, NB EUR 42.5', () => {
    const eur = (brand: string) =>
      lookup('9', { brand, category: 'hombres', system: 'US' }).exact.find((r) => r.eur)?.eur?.label;
    expect(eur('nike')).toBe('42.5');
    expect(eur('adidas')).toBe('42 2/3');
    expect(eur('puma')).toBe('42');
    expect(eur('new-balance')).toBe('42.5');
  });

  it('Jordan usa las tablas de Nike marcadas como tabla de la marca matriz', () => {
    const r = only(lookup('11.5', { brand: 'jordan', category: 'hombres', system: 'US' }).exact);
    expect(r.eur?.label).toBe('45.5');
    expect(r.status).toBe('parent-brand');
  });
});

describe('Diferencias hombre, mujer y unisex', () => {
  it('Nike mujer usa su propia tabla (US mujer 8.5 = EUR 40)', () => {
    const r = only(lookup('8.5', { brand: 'nike', category: 'mujeres', system: 'US' }).exact);
    expect(r.tableId).toBe('nike-women');
    expect(r.eur?.label).toBe('40');
  });

  it('no aplica automáticamente la tabla de hombre a mujer: US 8.5 hombre ≠ US 8.5 mujer', () => {
    const men = only(lookup('8.5', { brand: 'nike', category: 'hombres', system: 'US' }).exact);
    const women = only(lookup('8.5', { brand: 'nike', category: 'mujeres', system: 'US' }).exact);
    expect(men.eur?.label).toBe('42');
    expect(women.eur?.label).toBe('40');
  });

  it('New Balance unisex muestra US hombre y US mujer', () => {
    const r = only(lookup('9', { brand: 'new-balance', category: 'unisex', system: 'US', usGender: 'men' }).exact);
    expect(r.usMen?.label).toBe('9');
    expect(r.usWomen?.label).toBe('10.5');
  });

  it('New Balance unisex buscando por US mujer 10.5 llega a US hombre 9', () => {
    const r = only(lookup('10.5', { brand: 'new-balance', category: 'unisex', system: 'US', usGender: 'women' }).exact);
    expect(r.usMen?.label).toBe('9');
    expect(r.eur?.label).toBe('42.5');
  });

  it('las diferencias publicadas entre tabla mujer y unisex de NB se conservan', () => {
    const women = only(lookup('8', { brand: 'new-balance', category: 'mujeres', system: 'US' }).exact);
    const unisex = only(lookup('8', { brand: 'new-balance', category: 'unisex', system: 'US', usGender: 'women' }).exact);
    expect(women.eur?.label).toBe('39');
    expect(unisex.eur?.label).toBe('39.5');
  });

});

describe('Tallas infantiles y juveniles', () => {
  it('Nike Big Kids 5Y = EUR 37.5', () => {
    const r = only(lookup('5Y', { brand: 'nike', category: 'juveniles', system: 'US' }).exact);
    expect(r.eur?.label).toBe('37.5');
    expect(r.kidsSuffix).toBe('Y');
  });

  it('Nike Little Kids 12C = EUR 29.5 / CM 18', () => {
    const r = only(lookup('12C', { brand: 'nike', category: 'ninos', system: 'US' }).exact);
    expect(r.eur?.label).toBe('29.5');
    expect(r.cmLabel).toBe(18);
  });

  it('adidas Youth US 5 = EUR 37 1/3', () => {
    const r = only(lookup('5', { brand: 'adidas', category: 'juveniles', system: 'US' }).exact);
    expect(r.eur?.label).toBe('37 1/3');
  });

  it('PUMA Chile niños no publica EUR: queda como no verificado (null) y conserva CHL', () => {
    const rs = records.filter((r) => r.tableId === 'puma-cl-kids');
    expect(rs.length).toBeGreaterThan(0);
    expect(rs.every((r) => r.eur === null && r.chl !== null)).toBe(true);
  });
});

describe('Fracciones adidas', () => {
  it('acepta «42 2/3», «42⅔» y «42,67» como EUR 42 2/3', () => {
    for (const t of ['42 2/3', '42⅔', '42,67']) {
      const r = only(lookup(t, { brand: 'adidas', category: 'hombres', system: 'EUR' }).exact);
      expect(r.us?.label).toBe('9');
      expect(r.eur?.label).toBe('42 2/3');
    }
  });

  it('EUR 42.7 no se redondea a 42 2/3: no hay coincidencia exacta y se ofrecen alternativas', () => {
    const res = lookup('42.7', { brand: 'adidas', category: 'hombres', system: 'EUR' });
    expect(res.exact).toHaveLength(0);
    expect(res.alternatives.lower[0].eur?.label).toBe('42 2/3');
    expect(res.alternatives.upper[0].eur?.label).toBe('43 1/3');
  });

  it('EUR 37 1/3 adidas hombre → US 5 / UK 4.5', () => {
    const r = only(lookup('37 1/3', { brand: 'adidas', category: 'hombres', system: 'EUR' }).exact);
    expect(r.us?.label).toBe('5');
    expect(r.uk?.label).toBe('4.5');
  });
});

describe('Sufijos infantiles', () => {
  it('distingue 1C (bebé) de 1Y (juvenil) en Nike', () => {
    const c = only(lookup('1C', { brand: 'nike', category: 'bebes', system: 'US' }).exact);
    const y = only(lookup('1Y', { brand: 'nike', category: 'juveniles', system: 'US' }).exact);
    expect(c.eur?.label).toBe('16');
    expect(y.eur?.label).toBe('32');
  });

  it('un sufijo C no coincide con una talla Y', () => {
    expect(lookup('3C', { brand: 'nike', category: 'juveniles', system: 'US' }).exact).toHaveLength(0);
  });

  it('acepta sufijo «k» de adidas en mayúscula o minúscula', () => {
    for (const t of ['5.5k', '5.5K', '5.5 K']) {
      const r = only(lookup(t, { brand: 'adidas', category: 'bebes', system: 'US' }).exact);
      expect(r.eur?.label).toBe('21');
    }
  });

  it('GS, PS y TD buscan en el segmento Nike correspondiente', () => {
    const gs = lookup('5.5 GS', { brand: 'nike', system: 'US' });
    expect(gs.exact.map((r) => r.tableId)).toEqual(['nike-big-kids']);
    const ps = lookup('12 PS', { brand: 'nike', system: 'US' });
    expect(ps.exact.map((r) => r.tableId)).toEqual(['nike-little-kids']);
    const td = lookup('6TD', { brand: 'nike', system: 'US' });
    expect(td.exact.map((r) => r.tableId)).toEqual(['nike-baby-toddler']);
  });

  it('si la fuente no publica sufijo, coincide el número y se avisa', () => {
    const res = lookup('4Y', { brand: 'new-balance', category: 'juveniles', system: 'US' });
    expect(only(res.exact).eur?.label).toBe('36');
    expect(res.notes[0]).toMatch(/no publica sufijo/);
  });
});

describe('Tallas inexistentes', () => {
  it('Nike hombre US 13.25 no existe: sin coincidencia exacta y con alternativas', () => {
    const res = lookup('13.25', { brand: 'nike', category: 'hombres', system: 'US' });
    expect(res.exact).toHaveLength(0);
    expect(res.alternatives.lower[0].us?.label).toBe('13');
    expect(res.alternatives.upper[0].us?.label).toBe('13.5');
  });

  it('EUR 46.5 no existe en Nike hombre (la fuente pasa de 46 a 47)', () => {
    const res = lookup('46.5', { brand: 'nike', category: 'hombres', system: 'EUR' });
    expect(res.exact).toHaveLength(0);
    expect(res.alternatives.lower[0].eur?.label).toBe('46');
    expect(res.alternatives.upper[0].eur?.label).toBe('47');
  });

  it('las alternativas infantiles respetan el orden C → Y', () => {
    const res = lookup('3.5', { brand: 'nike', category: 'ninos', system: 'US' });
    expect(res.exact).toHaveLength(0);
    expect(res.alternatives.lower[0].us?.label).toBe('3Y');
    expect(res.alternatives.upper).toHaveLength(0);
  });

  it('texto no interpretable devuelve null', () => {
    expect(parseUserInput('abc')).toBeNull();
    expect(parseUserInput('')).toBeNull();
    expect(parseUserInput('EU 12C')).toBeNull();
  });
});

describe('Múltiples coincidencias', () => {
  it('Nike hombre CM 23.5 corresponde a US 4.5 y US 5', () => {
    const res = lookup('23.5', { brand: 'nike', category: 'hombres', system: 'CM' });
    expect(res.exact.map((r) => r.us?.label)).toEqual(['4.5', '5']);
  });

  it('PUMA hombre US 9: tabla internacional (EUR) y tabla Chile (CHL) se muestran ambas', () => {
    const res = lookup('9', { brand: 'puma', category: 'hombres', system: 'US' });
    expect(res.exact).toHaveLength(2);
    const cl = res.exact.find((r) => r.tableId === 'puma-cl-men')!;
    expect(cl.chl?.label).toBe('40.5');
    expect(cl.eur).toBeNull(); // CHL no se presenta como EUR
  });

  it('PUMA Chile mujer: CHL 41 aparece en US 10.5 y US 11 (conflicto marcado)', () => {
    const rs = records.filter((r) => r.tableId === 'puma-cl-women' && r.chl?.label === '41');
    expect(rs.map((r) => r.us?.label)).toEqual(['10.5', '11']);
    expect(rs.every((r) => r.status === 'conflict')).toBe(true);
  });

  it('groupEquivalent fusiona solo filas idénticas', () => {
    const res = lookup('9', { brand: 'nike', category: 'unisex', system: 'US', usGender: 'men' });
    // base hombre y base mujer publican distinta longitud de pie → no se fusionan
    expect(res.exact).toHaveLength(2);
    expect(groupEquivalent(res.exact)).toHaveLength(2);
  });
});

describe('Valores con coma decimal', () => {
  it('«11,5» equivale a «11.5»', () => {
    const a = lookup('11,5', { brand: 'nike', category: 'hombres', system: 'US' }).exact;
    const b = lookup('11.5', { brand: 'nike', category: 'hombres', system: 'US' }).exact;
    expect(a.map((r) => r.id)).toEqual(b.map((r) => r.id));
  });

  it('interpreta prefijos y unidades: «US 9», «EU 42,5», «27,5 cm»', () => {
    expect(parseUserInput('US 9')).toMatchObject({ system: 'US', value: 9 });
    expect(parseUserInput('EU 42,5')).toMatchObject({ system: 'EUR', value: 42.5 });
    expect(parseUserInput('27,5 cm')).toMatchObject({ system: 'CM', value: 27.5 });
  });

  it('la etiqueta publicada con coma («6,5» PUMA Chile) se normaliza', () => {
    const r = only(lookup('6.5', { brand: 'puma', category: 'mujeres', system: 'US' }).exact.filter((x) => x.tableId === 'puma-cl-women'));
    expect(r.us?.label).toBe('6,5');
    expect(r.us?.value).toBe(6.5);
  });
});

describe('Registros sin información verificada', () => {
  it('NB no publica CM de etiqueta: systemValue CM es null', () => {
    const r = only(lookup('10', { brand: 'new-balance', category: 'hombres', system: 'US' }).exact);
    expect(systemValue(r, 'CM')).toBeNull();
    expect(systemValue(r, 'FOOT')?.value).toBe(28);
  });

  it('adidas US hombre 16 no tiene US mujer ni JP publicados', () => {
    const r = only(lookup('16', { brand: 'adidas', category: 'hombres', system: 'US' }).exact);
    expect(r.usWomen).toBeNull();
    expect(r.jpMm).toBeNull();
    expect(r.cmLabel).toBeNull();
  });

  it('las filas sin US mujer no se usan en la categoría Mujeres', () => {
    expect(lookup('16', { brand: 'adidas', category: 'mujeres', system: 'US' }).exact).toHaveLength(0);
  });

  it('conflictos de la fuente quedan marcados (Nike Little Kids, longitud del pie)', () => {
    const r = only(lookup('8C', { brand: 'nike', category: 'ninos', system: 'US' }).exact);
    expect(r.status).toBe('conflict');
    expect(r.notes[0]).toMatch(/inconsistente/);
  });
});

describe('Límites configurados de talla', () => {
  it('rangos por defecto de la tienda', () => {
    expect(DEFAULT_RANGES.hombres).toEqual({ min: 40, max: 46 });
    expect(DEFAULT_RANGES.juveniles).toEqual({ min: 35.5, max: 40.5 });
  });

  it('marca fuera de rango sin eliminar la equivalencia oficial', () => {
    const r = only(lookup('13', { brand: 'nike', category: 'hombres', system: 'US' }).exact);
    expect(r.eur?.label).toBe('47.5');
    expect(rangeStatus(r, DEFAULT_RANGES)).toBe('out');
  });

  it('dentro de rango y rango desconocido (sin EUR publicado)', () => {
    const inR = only(lookup('9', { brand: 'nike', category: 'hombres', system: 'US' }).exact);
    expect(rangeStatus(inR, DEFAULT_RANGES)).toBe('in');
    const cl = lookup('9', { brand: 'puma', category: 'hombres', system: 'US' }).exact.find((r) => r.tableId === 'puma-cl-men')!;
    expect(rangeStatus(cl, DEFAULT_RANGES)).toBe('unknown');
  });

  it('los rangos son configurables', () => {
    const custom: StoreRanges = { ...DEFAULT_RANGES, hombres: { min: 40, max: 48 } };
    const r = only(lookup('13', { brand: 'nike', category: 'hombres', system: 'US' }).exact);
    expect(rangeStatus(r, custom)).toBe('in');
  });

  it('la cuadrícula marca las tallas fuera de rango sin eliminarlas', () => {
    const opts = gridOptions(records, { brand: 'nike', category: 'hombres', system: 'EUR' }, DEFAULT_RANGES);
    const e40 = opts.find((o) => o.label === '40')!;
    const e47 = opts.find((o) => o.label === '47')!;
    expect(e40.outOfRange).toBe(false);
    expect(e47.outOfRange).toBe(true);
    expect(opts.length).toBe(38);
  });

  it('la cuadrícula infantil se ordena C → Y', () => {
    const opts = gridOptions(records, { brand: 'nike', category: 'ninos', system: 'US' }, DEFAULT_RANGES);
    expect(opts.map((o) => o.label)).toEqual([
      '8C', '9C', '10C', '10.5C', '11C', '11.5C', '12C', '12.5C', '13C', '13.5C', '1Y', '1.5Y', '2Y', '2.5Y', '3Y',
    ]);
  });
});
