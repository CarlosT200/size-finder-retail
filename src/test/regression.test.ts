import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CatalogFile, CategoryId, KidsSuffix, SizeSystem, UsGender } from '../types/size';
import { BUNDLED_CATALOG, buildRecords, validateCatalog } from '../data/catalog';
import { DEFAULT_RANGES } from '../data/categories';
import { compareBrands, type BrandComparison } from '../lib/compare';
import { convert, findExact, gridOptions, kidsSuffixInAdultCategory, rangeStatus } from '../lib/convert';
import { loadPreferences, PREFS_KEY } from '../services/storage';
import { parseUserInput } from '../lib/parse';
import { availableSystems, resolveSystem } from '../lib/systems';
import { buildResultGroups } from '../lib/results';
import { cmLabelText, footText, labelText, rangeText } from '../lib/display';
import { extractSizeCandidates } from '../services/ocr';
import { checkForCatalogUpdate, loadStoredCatalog } from '../services/catalogUpdate';

const records = buildRecords(BUNDLED_CATALOG);
const BRANDS = ['nike', 'adidas', 'puma', 'new-balance', 'jordan'];
const scope = (brand: string, category: CategoryId) => records.filter((r) => r.brand === brand && r.category === category);

function universal(category: CategoryId, system: SizeSystem, value: number, suffix: KidsSuffix | null = null, usGender?: UsGender) {
  const res = compareBrands(records, { value, suffix }, { brands: BRANDS, category, system, usGender });
  return Object.fromEntries(res.map((c) => [c.brand, c])) as Record<string, BrandComparison>;
}
const usOf = (c: BrandComparison) => c.exact.map((g) => labelText(g.primary.us));

describe('1. Cambio entre marcas y sistemas de medida', () => {
  it('detecta los sistemas publicados por marca y categoría', () => {
    const nb = availableSystems(scope('new-balance', 'hombres'));
    expect(nb.has('CM')).toBe(false); // New Balance no publica CM etiqueta
    expect(nb.has('FOOT')).toBe(true);
    const nike = availableSystems(scope('nike', 'hombres'));
    expect(nike.has('CM') && nike.has('FOOT')).toBe(true);
    expect(availableSystems(scope('puma', 'hombres')).has('CHL')).toBe(true);
    expect(nike.has('CHL')).toBe(false);
  });

  it('CM etiqueta en Nike → New Balance: cambia a un sistema válido sin reinterpretarlo como CM pie', () => {
    expect(resolveSystem('CM', availableSystems(scope('new-balance', 'hombres')))).toBe('US');
  });

  it('CM pie → PUMA (sin largo del pie): no salta a CM etiqueta', () => {
    expect(resolveSystem('FOOT', availableSystems(scope('puma', 'hombres')))).toBe('US');
  });

  it('conserva el sistema cuando es compatible', () => {
    expect(resolveSystem('EUR', availableSystems(scope('adidas', 'hombres')))).toBe('EUR');
    expect(resolveSystem('CM', availableSystems(scope('puma', 'hombres')))).toBe('CM');
    expect(resolveSystem('CHL', availableSystems(scope('nike', 'hombres')))).toBe('US');
  });
});

describe('3. Cambio de categoría y sufijos infantiles', () => {
  it('una talla con sufijo infantil nunca se interpreta como talla adulta', () => {
    expect(kidsSuffixInAdultCategory('C', 'hombres')).toBe(true);
    expect(kidsSuffixInAdultCategory('Y', 'mujeres')).toBe(true);
    expect(kidsSuffixInAdultCategory('C', 'ninos')).toBe(false);
    expect(kidsSuffixInAdultCategory(null, 'hombres')).toBe(false);
    const res = convert(scope('nike', 'hombres'), { value: 12, suffix: 'C' }, { system: 'US' });
    expect(res.exact).toHaveLength(0);
    expect(res.alternatives.lower).toHaveLength(0);
    expect(res.alternatives.upper).toHaveLength(0);
  });

  it('búsqueda universal US 12C en Hombres: sin resultados ni alternativas adultas', () => {
    const u = universal('hombres', 'US', 12, 'C');
    for (const b of BRANDS) {
      expect(u[b].exact).toHaveLength(0);
      expect(u[b].lower.length + u[b].upper.length).toBe(0);
    }
  });

  it('US 12C en Niños: solo tallas infantiles; C y K de adidas son la misma escala', () => {
    const u = universal('ninos', 'US', 12, 'C');
    expect(usOf(u.nike)).toEqual(['12C']);
    expect(usOf(u.adidas)).toEqual(['12k']);
    expect(u.adidas.result.notes.join(' ')).toMatch(/C y K/);
    expect(u.puma.exact).toHaveLength(1);
    expect(u['new-balance'].exact).toHaveLength(1);
    expect(u.nike.exact[0].primary.eur?.label).toBe('29.5');
  });

  it('los rangos comerciales por defecto se mantienen (Mujeres: desde US 5 hasta EUR 45)', () => {
    expect(DEFAULT_RANGES).toEqual({
      bebes: { min: 21, max: 28 },
      ninos: { min: 28, max: 35 },
      juveniles: { min: 35.5, max: 40.5 },
      hombres: { min: 40, max: 46 },
      mujeres: { min: null, max: 45, minUs: 5 },
      unisex: { min: null, max: null },
    });
  });
});

describe('Mujeres desde US 5 (mujer) hasta EUR 45, con la tabla exacta de cada marca', () => {
  const grid = (brand: string) =>
    gridOptions(scope(brand, 'mujeres'), { system: 'US', usGender: 'women' }, DEFAULT_RANGES);
  const inRangeUs = (brand: string) => grid(brand).filter((o) => !o.outOfRange).map((o) => o.label);
  const halfSteps = (from: number, to: number) =>
    Array.from({ length: Math.round((to - from) * 2) + 1 }, (_, i) => String(from + i / 2));
  const row = (brand: string, us: number) => scope(brand, 'mujeres').find((r) => r.us?.value === us && r.eur)!;

  it('Nike y Jordan: US 5 a 12.5 (EUR 35.5 a 45)', () => {
    for (const b of ['nike', 'jordan']) {
      expect(inRangeUs(b)).toEqual(halfSteps(5, 12.5));
      expect(labelText(row(b, 5).eur)).toBe('35.5');
      expect(labelText(row(b, 12.5).eur)).toBe('45');
    }
  });

  it('adidas: US 5 a 11.5 (EUR 36 a 44 2/3); US 12 = EUR 45 1/3 queda fuera', () => {
    expect(inRangeUs('adidas')).toEqual(halfSteps(5, 11.5));
    expect(labelText(row('adidas', 5).eur)).toBe('36');
    expect(labelText(row('adidas', 11.5).eur)).toBe('44 2/3');
    expect(rangeStatus(row('adidas', 12), DEFAULT_RANGES, records)).toBe('out');
  });

  it('PUMA: no publica US 5 en Mujeres, parte en US 5.5 (EUR 35.5) hasta US 11', () => {
    expect(inRangeUs('puma')).toEqual(halfSteps(5.5, 11));
    expect(grid('puma').some((o) => o.value === 5)).toBe(false);
    expect(labelText(row('puma', 5.5).eur)).toBe('35.5');
  });

  it('New Balance: US 5 a 12.5 (EUR 35 a 45)', () => {
    expect(inRangeUs('new-balance')).toEqual(halfSteps(5, 12.5));
    expect(labelText(row('new-balance', 5).eur)).toBe('35');
    expect(labelText(row('new-balance', 12.5).eur)).toBe('45');
  });

  it('las tallas bajo US 5 siguen publicadas pero fuera del rango (no se borran)', () => {
    for (const b of ['nike', 'new-balance']) {
      const low = grid(b).filter((o) => o.value < 5);
      expect(low.length).toBeGreaterThan(0);
      expect(low.every((o) => o.outOfRange)).toBe(true);
    }
  });

  it('el mínimo US no cambia Hombres ni el resto de categorías', () => {
    expect(rangeStatus(row('nike', 5), { ...DEFAULT_RANGES, mujeres: { min: 40, max: 45 } }, records)).toBe('out');
    const men = scope('nike', 'hombres').find((r) => r.us?.value === 6.5)!; // EUR 39.5
    expect(rangeStatus(men, DEFAULT_RANGES, records)).toBe('out');
  });

  it('búsqueda por EUR en Mujeres: EUR 36 queda dentro del rango en todas las marcas que lo publican', () => {
    const u = universal('mujeres', 'EUR', 36);
    for (const b of ['nike', 'adidas', 'puma', 'new-balance']) {
      expect(u[b].exact.length).toBeGreaterThan(0);
      for (const g of u[b].exact) expect(rangeStatus(g.primary, DEFAULT_RANGES, records)).toBe('in');
    }
    expect(usOf(u.nike)).toEqual(['5.5']);
    expect(usOf(u.adidas)).toEqual(['5']);
    expect(usOf(u.puma)).toEqual(['6']);
    expect(usOf(u['new-balance'])).toEqual(['5.5']);
  });

  it('texto del rango y migración del rango guardado anterior (EUR 40–45)', () => {
    expect(rangeText('mujeres', DEFAULT_RANGES)).toBe('desde US 5 hasta EUR 45');
    expect(rangeText('hombres', DEFAULT_RANGES)).toBe('EUR 40–46');
    localStorage.setItem(PREFS_KEY, JSON.stringify({ brand: 'puma', ranges: { ...DEFAULT_RANGES, mujeres: { min: 40, max: 45 } } }));
    expect(loadPreferences().ranges.mujeres).toEqual({ min: null, max: 45, minUs: 5 });
    // Un rango editado por la tienda se respeta.
    localStorage.setItem(PREFS_KEY, JSON.stringify({ ranges: { mujeres: { min: 39, max: 45 } } }));
    expect(loadPreferences().ranges.mujeres).toEqual({ min: 39, max: 45 });
    localStorage.removeItem(PREFS_KEY);
  });
});

describe('2. Entrada de tallas', () => {
  it('acepta enteros, punto, coma, fracciones adidas, sufijos y CHL', () => {
    expect(parseUserInput('11,5')?.value).toBe(11.5);
    expect(parseUserInput('11.5')?.value).toBe(11.5);
    expect(parseUserInput('44')?.value).toBe(44);
    expect(parseUserInput('42 2/3')?.value).toBeCloseTo(42 + 2 / 3);
    expect(parseUserInput('12c')).toMatchObject({ value: 12, suffix: 'C', system: 'US' });
    expect(parseUserInput('3.5Y')).toMatchObject({ value: 3.5, suffix: 'Y' });
    expect(parseUserInput('10.5k')).toMatchObject({ value: 10.5, suffix: 'K' });
    expect(parseUserInput('CHL 40.5')).toMatchObject({ value: 40.5, system: 'CHL' });
  });

  it('rechaza valores inválidos o vacíos', () => {
    for (const t of ['', '   ', 'abc', '12X', 'EU 12C', '4/0']) expect(parseUserInput(t)).toBeNull();
  });

  it('adidas: las fracciones oficiales no se redondean', () => {
    const exact = findExact(scope('adidas', 'hombres'), { value: 42 + 2 / 3 }, { system: 'EUR' });
    expect(exact.map((r) => r.eur?.label)).toEqual(['42 2/3']);
    // 42.5 no existe en adidas: no se redondea a 42 2/3
    expect(findExact(scope('adidas', 'hombres'), { value: 42.5 }, { system: 'EUR' })).toHaveLength(0);
  });
});

describe('4. PUMA: EUR (internacional) y CHL (Chile)', () => {
  it('US 9 Hombres: una sola tarjeta con EUR internacional y CHL chilena, sin mezclarlos', () => {
    const groups = buildResultGroups(findExact(scope('puma', 'hombres'), { value: 9 }, { system: 'US' }), scope('puma', 'hombres'));
    expect(groups).toHaveLength(1);
    const [g] = groups;
    expect(g.primary.tableId).toBe('puma-intl-men');
    expect(g.primary.eur?.label).toBe('42');
    expect(g.primary.chl).toBeNull();
    expect(g.paired.map((p) => p.tableId)).toEqual(['puma-cl-men']);
    expect(g.paired[0].chl?.label).toBe('40.5');
    expect(g.paired[0].eur).toBeNull(); // la tabla chilena no publica EUR: no se completa
  });

  it('buscar CHL 40.5 encuentra la fila chilena y la agrupa con la internacional de la misma talla US', () => {
    const u = universal('hombres', 'CHL', 40.5);
    expect(u.puma.exact).toHaveLength(1);
    expect(u.puma.exact[0].primary.eur?.label).toBe('42');
    expect(u.puma.exact[0].paired[0].chl?.label).toBe('40.5');
    for (const b of ['nike', 'adidas', 'new-balance', 'jordan']) expect(u[b].systemAvailable).toBe(false);
  });

  it('CHL 41 en Mujeres: el conflicto de la fuente se mantiene visible (dos tallas US distintas)', () => {
    const u = universal('mujeres', 'CHL', 41);
    expect(u.puma.exact).toHaveLength(2);
    expect(u.puma.exact.every((g) => [g.primary, ...g.paired].some((r) => r.status === 'conflict'))).toBe(true);
  });

  it('agrupar no borra datos: los duplicados reales siguen unidos y las tablas distintas, separadas', () => {
    const nikeUnisex = universal('unisex', 'US', 9, null, 'men').nike;
    expect(nikeUnisex.exact).toHaveLength(2); // tablas Unisex base hombre y base mujer publican CM distintos
    expect(nikeUnisex.exact.map((g) => cmLabelText(g.primary)).sort()).toEqual(['27', '27.5']);
  });
});

describe('5. CM etiqueta vs CM pie', () => {
  it('Nike US 11.5: CM etiqueta 29.5 y CM pie 28.3 se muestran por separado', () => {
    const [r] = findExact(scope('nike', 'hombres'), { value: 11.5 }, { system: 'US' });
    expect(cmLabelText(r)).toBe('29.5');
    expect(footText(r)).toBe('28.3');
  });

  it('buscar CM etiqueta nunca coincide con un largo del pie', () => {
    expect(findExact(scope('nike', 'hombres'), { value: 28.3 }, { system: 'CM' })).toHaveLength(0);
    expect(findExact(scope('nike', 'hombres'), { value: 28.3 }, { system: 'FOOT' }).map((r) => r.us?.label)).toEqual(['11.5']);
  });

  it('OCR: el CM/JP leído en una etiqueta es CM etiqueta, nunca CM pie', () => {
    const c = extractSizeCandidates('NIKE STYLE CW2288-111 US 9 UK 8 EUR 42.5 CM 27');
    expect(c).toEqual(
      expect.arrayContaining([
        { system: 'US', value: 9, label: 'US 9' },
        { system: 'UK', value: 8, label: 'UK 8' },
        { system: 'EUR', value: 42.5, label: 'EUR 42.5' },
        { system: 'CM', value: 27, label: 'CM etiqueta 27' },
      ]),
    );
    expect(extractSizeCandidates('JP 295')).toEqual([{ system: 'CM', value: 29.5, label: 'CM etiqueta 29.5' }]);
    expect(extractSizeCandidates('EU 42 2/3')[0]).toMatchObject({ system: 'EUR', label: 'EUR 42 2/3' });
    expect(extractSizeCandidates('sin tallas')).toEqual([]);
  });
});

describe('6. Búsqueda universal', () => {
  it('por US: Hombres US 11.5 en todas las marcas (valores del catálogo)', () => {
    const u = universal('hombres', 'US', 11.5);
    const row = (b: string) => {
      const g = u[b].exact[0];
      return [labelText(g.primary.eur), cmLabelText(g.primary), footText(g.primary)];
    };
    expect(row('nike')).toEqual(['45.5', '29.5', '28.3']);
    expect(row('adidas')).toEqual(['46', '29.5', '28.4']);
    expect(row('puma')).toEqual(['45', '29.5', 'No verificado']);
    expect(u.puma.exact[0].paired[0].chl?.label).toBe('43.5');
    expect(row('new-balance')).toEqual(['45.5', 'No verificado', '29.5']);
    expect(row('jordan')).toEqual(row('nike'));
    expect(u.jordan.exact[0].primary.status).toBe('parent-brand');
  });

  it('por EUR: EUR 44 → US de cada marca', () => {
    const u = universal('hombres', 'EUR', 44);
    expect(Object.fromEntries(BRANDS.map((b) => [b, usOf(u[b])]))).toEqual({
      nike: ['10'],
      adidas: ['10'],
      puma: ['10.5'],
      'new-balance': ['10'],
      jordan: ['10'],
    });
  });

  it('por CM etiqueta: 29 cm → US 11; New Balance no publica CM etiqueta', () => {
    const u = universal('hombres', 'CM', 29);
    for (const b of ['nike', 'adidas', 'puma', 'jordan']) expect(usOf(u[b])).toEqual(['11']);
    expect(u['new-balance'].systemAvailable).toBe(false);
    expect(u['new-balance'].exact).toHaveLength(0);
  });

  it('por CM pie: 29 cm → New Balance US 11; las demás sin equivalencia exacta (solo alternativas)', () => {
    const u = universal('hombres', 'FOOT', 29);
    expect(usOf(u['new-balance'])).toEqual(['11']);
    expect(u.nike.exact).toHaveLength(0);
    expect(u.nike.lower.length + u.nike.upper.length).toBeGreaterThan(0);
    expect(u.puma.systemAvailable).toBe(false);
  });

  it('límites del rango comercial: US 12 Hombres (máx. EUR 46)', () => {
    const u = universal('hombres', 'US', 12);
    const status = (b: string) => rangeStatus(u[b].exact[0].primary, DEFAULT_RANGES, records);
    expect(status('nike')).toBe('in'); // EUR 46
    expect(status('puma')).toBe('in'); // EUR 46
    expect(status('adidas')).toBe('out'); // EUR 46 2/3
    expect(status('new-balance')).toBe('out'); // EUR 46.5
  });

  it('sin coincidencia exacta: EUR 42 2/3 solo existe en adidas; el resto muestra alternativas', () => {
    const u = universal('hombres', 'EUR', 42 + 2 / 3);
    expect(usOf(u.adidas)).toEqual(['9']);
    for (const b of ['nike', 'puma', 'new-balance', 'jordan']) {
      expect(u[b].exact).toHaveLength(0);
      expect(u[b].lower.length + u[b].upper.length).toBeGreaterThan(0);
    }
  });

  it('filtro por marca y escalabilidad a marcas nuevas', () => {
    expect(compareBrands(records, { value: 9 }, { brands: ['puma'], category: 'hombres', system: 'US' }).map((c) => c.brand)).toEqual(['puma']);
    const extra: CatalogFile = {
      ...BUNDLED_CATALOG,
      brands: [
        ...BUNDLED_CATALOG.brands,
        {
          brand: 'marca-prueba',
          tables: [
            {
              id: 'prueba-men',
              title: 'Prueba',
              segment: 'Hombre',
              categories: [{ id: 'hombres', usBasis: 'men' }],
              region: 'Test',
              sourceName: 'Prueba',
              sourceUrl: 'https://example.com/tallas',
              verifiedAt: '2026-12-07',
              status: 'verified',
              layout: 'rows',
              columns: ['usMen', 'eur', 'cmLabel'],
              data: [['9', '42.5', '27']],
            },
          ],
        },
      ],
    };
    expect(validateCatalog(extra)).toEqual([]);
    const [c] = compareBrands(buildRecords(extra), { value: 9 }, { brands: ['marca-prueba'], category: 'hombres', system: 'US' });
    expect(c.exact[0].primary.eur?.label).toBe('42.5');
  });
});

describe('Catálogo y funcionamiento sin conexión', () => {
  afterEach(() => vi.restoreAllMocks());

  it('sin conexión no se consulta la red y se usa el catálogo local', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    expect(await checkForCatalogUpdate(BUNDLED_CATALOG.version)).toEqual({ status: 'offline' });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(universal('hombres', 'US', 9).nike.exact[0].primary.eur?.label).toBe('42.5');
  });

  it('si la red falla se conserva el catálogo actual', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    const res = await checkForCatalogUpdate(BUNDLED_CATALOG.version);
    expect(res.status).toBe('error');
    expect(await loadStoredCatalog()).toBeNull();
  });

  it('rechaza un catálogo remoto con una tabla complementaria inexistente', async () => {
    const broken = structuredClone(BUNDLED_CATALOG);
    broken.brands.find((b) => b.brand === 'puma')!.tables.find((t) => t.id === 'puma-cl-men')!.pairedWith = 'no-existe';
    expect(validateCatalog(broken).some((i) => i.message.includes('pairedWith'))).toBe(true);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ ...broken, version: '9999.01.01-1' })));
    expect((await checkForCatalogUpdate(BUNDLED_CATALOG.version)).status).toBe('error');
  });

  it('el catálogo incluido es válido y declara las tablas complementarias de PUMA', () => {
    expect(validateCatalog(BUNDLED_CATALOG)).toEqual([]);
    const cl = records.find((r) => r.tableId === 'puma-cl-men')!;
    expect(cl.pairedTableIds).toEqual(['puma-intl-men']);
  });
});
