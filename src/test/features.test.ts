import { describe, expect, it } from 'vitest';
import { BUNDLED_CATALOG, buildRecords } from '../data/catalog';
import { DEFAULT_RANGES } from '../data/categories';
import { compareBrands } from '../lib/compare';
import { cmLabelText, copyText, footText, usPrimary, usSecondary } from '../lib/display';
import { filterRecords, findExact, gridOptions, rangeStatus } from '../lib/convert';
import { eligibleRecords, nextQuestion, questionFor, questionFromKey, recordMistake, clearMistake, seededRng, EMPTY_QUIZ_STORE, QUIZ_MODES } from '../lib/quiz';
import { extractCodeCandidates } from '../services/ocr';
import { searchTargets } from '../pages/CodePage';
import { compareVersions, isValidCatalog } from '../services/catalogUpdate';

const records = buildRecords(BUNDLED_CATALOG);
const one = (brand: string, category: string, system: 'US' | 'EUR' | 'CM', value: number) =>
  findExact(records, { value }, { brand, category: category as never, system });

describe('Comparar marcas', () => {
  it('EUR 44 hombre: equivalencias exactas por marca, sin redondear', () => {
    const res = compareBrands(records, { value: 44 }, { brands: ['nike', 'adidas', 'puma', 'new-balance', 'jordan'], category: 'hombres', system: 'EUR' });
    const us = Object.fromEntries(res.map((c) => [c.brand, c.exact.map((g) => g.primary.us?.label)]));
    expect(us.nike).toEqual(['10']);
    expect(us.jordan).toEqual(['10']);
    expect(us['new-balance']).toEqual(['10']);
    expect(us.puma).toContain('10.5');
    expect(res.every((c) => c.available)).toBe(true);
  });

  it('sin talla exacta en una marca → alternativas inferior/superior, no equivalencia', () => {
    // adidas publica EUR 44 y 44 2/3; EUR 44.5 no existe en adidas.
    const [adidas] = compareBrands(records, { value: 44.5 }, { brands: ['adidas'], category: 'hombres', system: 'EUR' });
    expect(adidas.exact).toHaveLength(0);
    expect(adidas.lower[0].primary.eur?.label).toBe('44');
    expect(adidas.upper[0].primary.eur?.label).toBe('44 2/3');
  });
});

describe('Presentación del resultado', () => {
  it('copia el texto con marca, categoría, US, EUR, CM y fuente', () => {
    const [r] = one('nike', 'hombres', 'US', 11.5);
    const text = copyText(r);
    expect(text).toContain('NIKE — HOMBRE');
    expect(text).toContain('US: 11.5');
    expect(text).toContain('EUR: 45.5');
    expect(text).toContain('CM etiqueta: 29.5');
    expect(text).toContain('CM pie: 28.3');
    expect(text).toContain('nike.com');
  });

  it('New Balance: CM etiqueta queda «No verificado» y el largo del pie va solo en CM pie', () => {
    const [r] = one('new-balance', 'hombres', 'US', 11);
    expect(cmLabelText(r)).toBe('No verificado');
    expect(footText(r)).toBe('29');
    const text = copyText(r);
    expect(text).toContain('CM etiqueta: No verificado');
    expect(text).toContain('CM pie: 29');
  });

  it('Unisex muestra US hombre y US mujer', () => {
    const [r] = findExact(records, { value: 9 }, { brand: 'new-balance', category: 'unisex', system: 'US', usGender: 'men' });
    expect(usPrimary(r).map((u) => u.label)).toEqual(['US hombre', 'US mujer']);
    expect(usSecondary(r)).toEqual([]);
  });
});

describe('Modo aprendizaje', () => {
  it('genera preguntas con una sola respuesta correcta entre las opciones', () => {
    const rng = seededRng(42);
    const f = { brands: ['nike'], categories: ['hombres' as const], mode: 'US-EUR' as const, onlyInRange: true, ranges: DEFAULT_RANGES };
    for (let i = 0; i < 30; i++) {
      const q = nextQuestion(records, f, rng);
      expect(q).not.toBeNull();
      expect(q!.options).toContain(q!.answer);
      expect(new Set(q!.options).size).toBe(q!.options.length);
      const r = records.find((x) => x.id === q!.recordId)!;
      expect(r.eur?.label).toBe(q!.answer);
    }
  });

  it('Nike US 9 → EUR 42.5', () => {
    const [r] = one('nike', 'hombres', 'US', 9);
    const q = questionFor(records, r, 'US-EUR', seededRng(1))!;
    expect(q.prompt).toBe('9');
    expect(q.answer).toBe('42.5');
    expect(q.options.length).toBeGreaterThanOrEqual(2);
  });

  it('excluye preguntas ambiguas (CM 23.5 Nike hombre → US 4.5 y 5) y filas en conflicto', () => {
    const amb = records.filter((r) => r.brand === 'nike' && r.category === 'hombres' && r.cmLabel === 23.5);
    expect(amb.length).toBeGreaterThan(1);
    for (const r of amb) expect(questionFor(records, r, 'CM-US')).toBeNull();
    const conflict = records.find((r) => r.status === 'conflict')!;
    expect(questionFor(records, conflict, 'US-EUR')).toBeNull();
  });

  it('no genera preguntas CM para marcas sin CM de etiqueta (New Balance)', () => {
    const f = { brands: ['new-balance'], categories: [], mode: 'CM-US' as const, onlyInRange: false, ranges: DEFAULT_RANGES };
    expect(nextQuestion(records, f, seededRng(3))).toBeNull();
  });

  it('respeta el rango de la tienda', () => {
    const f = { brands: ['nike'], categories: ['hombres' as const], mode: 'US-EUR' as const, onlyInRange: true, ranges: DEFAULT_RANGES };
    expect(eligibleRecords(records, f).every((r) => r.eur && r.eur.value >= 40 && r.eur.value <= 46)).toBe(true);
  });

  it('guarda y repasa errores', () => {
    const [r] = one('puma', 'hombres', 'US', 9);
    const q = questionFor(records, r, QUIZ_MODES[0].id)!;
    let store = recordMistake(EMPTY_QUIZ_STORE, q.key);
    store = recordMistake(store, q.key);
    expect(store.mistakes).toHaveLength(1);
    expect(store.mistakes[0].count).toBe(2);
    const again = questionFromKey(records, q.key, seededRng(9));
    expect(again?.answer).toBe(q.answer);
    expect(clearMistake(store, q.key).mistakes).toHaveLength(0);
  });
});

describe('Búsqueda por código (sin simular resultados)', () => {
  it('BOLD usa prefijo de marca + código sin separadores', () => {
    const t = searchTargets('nike', 'CW2288-111');
    expect(t[0].url).toBe('https://www.bold.cl/search?q=nicw2288111');
    expect(t.find((x) => x.key === 'official')?.url).toContain('nike.cl/CW2288-111');
  });

  it('PUMA busca en el sitio oficial solo el estilo de 6 dígitos', () => {
    const t = searchTargets('puma', '395205-02');
    expect(t[0].url).toBe('https://www.bold.cl/search?q=pm39520502');
    expect(t.find((x) => x.key === 'official')?.url).toBe('https://cl.puma.com/catalogsearch/result/?q=395205');
  });

  it('marcas sin búsqueda oficial verificada no generan enlace oficial', () => {
    const t = searchTargets('vans', 'VN000D3HY28');
    expect(t.map((x) => x.key)).toEqual(['bold-text']);
  });

  it('código vacío → sin enlaces', () => {
    expect(searchTargets('nike', ' ')).toEqual([]);
  });

  it('OCR: extrae solo códigos presentes en el texto', () => {
    const c = extractCodeCandidates('NIKE AIR FORCE 1 \n STYLE CW2288-111 \n US 9 UK 8 EUR 42.5');
    expect(c.map((x) => x.code)).toContain('CW2288-111');
    expect(extractCodeCandidates('sin codigos aqui')).toEqual([]);
  });
});

describe('Actualización del catálogo', () => {
  it('compara versiones numéricamente', () => {
    expect(compareVersions('2026.12.06-2', '2026.12.06-1')).toBeGreaterThan(0);
    expect(compareVersions('2026.12.10-1', '2026.12.06-9')).toBeGreaterThan(0);
    expect(compareVersions('2026.12.06-1', '2026.12.06-1')).toBe(0);
  });

  it('rechaza catálogos inválidos y acepta el incluido', () => {
    expect(isValidCatalog(BUNDLED_CATALOG)).toBe(true);
    expect(isValidCatalog({ version: 'x' })).toBe(false);
    expect(isValidCatalog(null)).toBe(false);
  });
});

describe('Rango de la tienda en tablas sin EUR (PUMA Chile)', () => {
  const inRange = (brand: string, category: 'hombres' | 'mujeres') =>
    gridOptions(filterRecords(records, { brand, category }), { system: 'US' }, DEFAULT_RANGES)
      .filter((o) => !o.outOfRange)
      .map((o) => o.label);

  it('PUMA Hombres muestra solo hasta EUR 46: US 7.5 a 12 (sin 12.5 ni 13)', () => {
    expect(inRange('puma', 'hombres')).toEqual(['7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '11.5', '12']);
  });

  it('Nike Hombres no cambia: US 7 a 12', () => {
    expect(inRange('nike', 'hombres')).toEqual(['7', '7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '11.5', '12']);
  });

  it('PUMA Mujeres usa el rango US 5 a EUR 45 también para la tabla Chile (PUMA no publica US 5: parte en 5.5)', () => {
    expect(inRange('puma', 'mujeres')).toEqual(['5.5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11']);
    const cl = (us: number) => records.find((r) => r.tableId === 'puma-cl-women' && r.us?.value === us)!;
    expect(rangeStatus(cl(5.5), DEFAULT_RANGES, records)).toBe('in');
    expect(cl(5.5).eur).toBeNull();
  });

  it('la fila Chile se filtra con el EUR internacional de la misma talla US, sin inventarle EUR', () => {
    const cl = (us: string) => records.find((r) => r.tableId === 'puma-cl-men' && r.us?.label === us)!;
    expect(rangeStatus(cl('13'), DEFAULT_RANGES, records)).toBe('out');
    expect(rangeStatus(cl('12.5'), DEFAULT_RANGES, records)).toBe('out');
    expect(rangeStatus(cl('12'), DEFAULT_RANGES, records)).toBe('in');
    expect(rangeStatus(cl('9'), DEFAULT_RANGES, records)).toBe('in');
    expect(rangeStatus(cl('7'), DEFAULT_RANGES, records)).toBe('out');
    expect(cl('13').eur).toBeNull();
    // Sin conjunto de referencia sigue siendo «no comprobable».
    expect(rangeStatus(cl('13'), DEFAULT_RANGES)).toBe('unknown');
  });

  it('si ninguna tabla de la marca permite decidir, queda «no comprobable»', () => {
    const r = records.find((x) => x.tableId === 'puma-cl-junior' && x.us?.label === '7.5')!;
    expect(rangeStatus(r, DEFAULT_RANGES, records)).toBe('unknown');
  });

  it('respeta los rangos editados por la tienda', () => {
    const custom = { ...DEFAULT_RANGES, hombres: { min: 40, max: 47 } };
    const labels = gridOptions(filterRecords(records, { brand: 'puma', category: 'hombres' }), { system: 'US' }, custom)
      .filter((o) => !o.outOfRange)
      .map((o) => o.label);
    expect(labels).toContain('13');
    expect(labels).not.toContain('14');
  });
});
