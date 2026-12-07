import type { BrandId } from '../types/size';

export interface SearchLink {
  label: string;
  /** Construye la URL de búsqueda a partir del código normalizado. */
  build: (code: string) => string;
  /** Cómo se verificó el formato de búsqueda (se muestra en la app). */
  verifiedNote: string;
}

export interface BrandDef {
  id: BrandId;
  name: string;
  /** Texto corto para chips/tarjetas. */
  short: string;
  /** Marca con tablas de tallas cargadas. */
  hasSizeTables: boolean;
  /** Las tablas provienen de otra marca (p. ej. Jordan → Nike). */
  tablesFrom?: BrandId;
  /** Prefijo que BOLD Chile antepone al código de estilo en su catálogo. */
  boldPrefix?: string;
  /** Normaliza el código ingresado para el buscador oficial (p. ej. PUMA: solo estilo de 6 dígitos). */
  officialCode?: (raw: string) => string;
  official?: SearchLink;
  /** Guías de tallas oficiales (para la pantalla de Fuentes). */
  guides: { label: string; url: string }[];
  /** Color de acento del chip (decorativo). */
  accent: string;
}

/** Quita espacios y separadores de un código de estilo. */
export function compactCode(raw: string): string {
  return raw.trim().replace(/[\s\-_./]+/g, '').toUpperCase();
}

/** Código tal como lo usa la marca (mantiene guion, mayúsculas, sin espacios extremos). */
export function cleanCode(raw: string): string {
  return raw.trim().replace(/\s+/g, '').toUpperCase();
}

const vtexNikeCl: SearchLink = {
  label: 'nike.cl (tienda oficial Chile)',
  build: (code) => `https://www.nike.cl/${encodeURIComponent(code)}?_q=${encodeURIComponent(code)}&map=ft`,
  verifiedNote: 'Verificado 2026-12-06: «CW2288-111» devuelve 1 producto en nike.cl.',
};

export const BRANDS: BrandDef[] = [
  {
    id: 'nike',
    name: 'Nike',
    short: 'NIKE',
    hasSizeTables: true,
    boldPrefix: 'ni',
    official: vtexNikeCl,
    guides: [
      { label: 'Hombre', url: 'https://www.nike.com/size-fit/mens-footwear' },
      { label: 'Mujer', url: 'https://www.nike.com/size-fit/womens-footwear' },
      { label: 'Niños', url: 'https://www.nike.com/size-fit/kids-footwear' },
      { label: 'Unisex (base hombre)', url: 'https://www.nike.com/size-fit/unisex-footwear-mens-based' },
      { label: 'Unisex (base mujer)', url: 'https://www.nike.com/size-fit/unisex-footwear-womens-based' },
    ],
    accent: '#f97316',
  },
  {
    id: 'adidas',
    name: 'adidas',
    short: 'ADIDAS',
    hasSizeTables: true,
    boldPrefix: 'ad',
    official: {
      label: 'adidas.cl',
      build: (code) => `https://www.adidas.cl/search?q=${encodeURIComponent(code)}`,
      verifiedNote: 'Verificado 2026-12-06: «JH9977» redirige a la ficha del producto en adidas.cl.',
    },
    guides: [
      { label: 'Adultos', url: 'https://www.adidas.com/us/help/size_charts/shoes' },
      { label: 'Niños', url: 'https://www.adidas.com/us/help/size_charts/kids-shoes' },
      { label: 'JP en mm (adidas Japón)', url: 'https://faq.adidas-group.jp/faq/show/1724?category_id=120&site_domain=adidas' },
    ],
    accent: '#3b82f6',
  },
  {
    id: 'puma',
    name: 'PUMA',
    short: 'PUMA',
    hasSizeTables: true,
    boldPrefix: 'pm',
    officialCode: (raw) => {
      const digits = raw.replace(/\D+/g, '');
      return digits.length >= 6 ? digits.slice(0, 6) : cleanCode(raw);
    },
    official: {
      label: 'cl.puma.com (estilo de 6 dígitos)',
      build: (code) => `https://cl.puma.com/catalogsearch/result/?q=${encodeURIComponent(code)}`,
      verifiedNote:
        'Verificado 2026-12-06: «395205» redirige a la ficha; «395205-02» con guion devuelve resultados no relacionados, por eso se usa solo el estilo.',
    },
    guides: [
      { label: 'PUMA Chile', url: 'https://cl.puma.com/guia-de-tallas.html' },
      { label: 'PUMA internacional', url: 'https://vn.puma.com/vn/en/size-guide.html' },
    ],
    accent: '#ef4444',
  },
  {
    id: 'new-balance',
    name: 'New Balance',
    short: 'NEW BALANCE',
    hasSizeTables: true,
    boldPrefix: 'nb',
    official: {
      label: 'newbalance.com (EE. UU.)',
      build: (code) => `https://www.newbalance.com/search/?q=${encodeURIComponent(code)}`,
      verifiedNote:
        'Verificado 2026-12-06: «MR530EMA» devuelve 1 resultado. newbalance.cl respondió 403 durante la verificación.',
    },
    guides: [
      { label: 'Adulto, unisex y niños', url: 'https://www.newbalance.com/size-guide.html' },
      { label: 'Niños', url: 'https://www.newbalance.com/kids-shoe-size-guide/' },
      { label: 'NB Chile (centro de ayuda)', url: 'https://ayuda.newbalance.cl/support/solutions/folders/66000308582' },
    ],
    accent: '#a3a3a3',
  },
  {
    id: 'jordan',
    name: 'Jordan',
    short: 'JORDAN',
    hasSizeTables: true,
    tablesFrom: 'nike',
    boldPrefix: 'ni',
    official: { ...vtexNikeCl, label: 'nike.cl (incluye Jordan)' },
    guides: [{ label: 'Tablas Nike (Jordan Brand)', url: 'https://www.nike.com/size-fit/mens-footwear' }],
    accent: '#dc2626',
  },
  // ---- Marcas preparadas (sin tablas cargadas todavía): solo búsqueda por código ----
  {
    id: 'salomon',
    name: 'Salomon',
    short: 'SALOMON',
    hasSizeTables: false,
    boldPrefix: 'sal',
    guides: [],
    accent: '#64748b',
  },
  {
    id: 'on',
    name: 'On',
    short: 'ON',
    hasSizeTables: false,
    boldPrefix: 'on',
    guides: [],
    accent: '#64748b',
  },
  {
    id: 'vans',
    name: 'Vans',
    short: 'VANS',
    hasSizeTables: false,
    guides: [],
    accent: '#64748b',
  },
];

export const BRAND_BY_ID: Record<string, BrandDef> = Object.fromEntries(BRANDS.map((b) => [b.id, b]));

export function brandName(id: BrandId): string {
  return BRAND_BY_ID[id]?.name ?? id;
}

/** Marcas con tablas de tallas disponibles (para el conversor). */
export const SIZE_BRANDS = BRANDS.filter((b) => b.hasSizeTables);

export const BOLD_SEARCH_NOTE =
  'Verificado 2026-12-06: el buscador de BOLD no encuentra el código de fábrica tal cual (p. ej. «CW2288-111» → 0 resultados), pero sí el código interno BOLD = prefijo de marca + código sin guion (p. ej. «nicw2288111» → resultados). Prefijos observados en el catálogo BOLD: ni (Nike/Jordan), ad (adidas), pm (PUMA), nb (New Balance), sal (Salomon), on (On).';
