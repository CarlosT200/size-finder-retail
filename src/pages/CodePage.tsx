import { useEffect, useRef, useState } from 'react';
import { Camera, ExternalLink, ScanLine, X } from 'lucide-react';
import { BRANDS, BRAND_BY_ID, BOLD_SEARCH_NOTE, cleanCode, compactCode } from '../data/brands';
import { useAppState } from '../state/AppState';
import { BrandSelector } from '../components/Selectors';
import { Callout, cx } from '../components/ui';
import { PageTitle } from '../components/Shell';
import type { CodeCandidate, OcrProgress, SizeCandidate } from '../services/ocr';
import { routeHref } from '../hooks/useHashRoute';
import { CATEGORY_BY_ID } from '../data/categories';

export interface SearchTarget {
  key: string;
  label: string;
  url: string;
  note: string;
  primary?: boolean;
}

/** Enlaces de búsqueda exacta para un código (solo destinos verificados; no se simulan resultados). */
export function searchTargets(brandId: string, rawCode: string): SearchTarget[] {
  const b = BRAND_BY_ID[brandId];
  const code = rawCode.trim();
  if (!b || compactCode(code).length < 3) return [];
  const out: SearchTarget[] = [];
  if (b.boldPrefix) {
    const q = `${b.boldPrefix}${compactCode(code)}`.toLowerCase();
    out.push({
      key: 'bold',
      label: 'Buscar código en BOLD',
      url: `https://www.bold.cl/search?q=${encodeURIComponent(q)}`,
      note: `Código interno BOLD: «${q}» (prefijo «${b.boldPrefix}» + código sin guion).`,
      primary: true,
    });
  }
  out.push({
    key: 'bold-text',
    label: b.boldPrefix ? 'Buscar texto tal cual en BOLD' : 'Buscar en BOLD',
    url: `https://www.bold.cl/search?q=${encodeURIComponent(code)}`,
    note: b.boldPrefix
      ? 'Útil para nombres de modelo («Air Force 1»). Con el código de fábrica tal cual BOLD suele no devolver resultados.'
      : `No se verificó un prefijo BOLD para ${b.name}: se busca el texto tal cual (puede no dar resultados).`,
    primary: !b.boldPrefix,
  });
  if (b.official) {
    const officialCode = b.officialCode ? b.officialCode(code) : cleanCode(code);
    out.push({ key: 'official', label: `Buscar en ${b.official.label}`, url: b.official.build(officialCode), note: b.official.verifiedNote });
  }
  return out;
}

export default function CodePage() {
  const { prefs, online, toast } = useAppState();
  const [brand, setBrand] = useState<string>(BRAND_BY_ID[prefs.brand] ? prefs.brand : 'nike');
  const [code, setCode] = useState('');
  const [ocrState, setOcrState] = useState<'idle' | 'running' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState<OcrProgress | null>(null);
  const [ocrText, setOcrText] = useState('');
  const [candidates, setCandidates] = useState<CodeCandidate[]>([]);
  const [sizes, setSizes] = useState<SizeCandidate[]>([]);
  const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const b = BRAND_BY_ID[brand];
  const targets = searchTargets(brand, code);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    setOcrState('running');
    setCandidates([]);
    setSizes([]);
    setOcrText('');
    try {
      const ocr = await import('../services/ocr');
      const text = await ocr.recognizeImage(file, setProgress);
      setOcrText(text);
      setCandidates(ocr.extractCodeCandidates(text));
      setSizes(ocr.extractSizeCandidates(text));
      setOcrState('done');
    } catch {
      setOcrState('error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4">
      <PageTitle title="Buscar por código" subtitle="Abre la búsqueda exacta en BOLD o en el sitio oficial." />

      <section className="space-y-1.5">
        <h2 className="section-title">Marca</h2>
        <BrandSelector value={brand} onChange={setBrand} favorites={prefs.favoriteBrands} brands={BRANDS} />
      </section>

      <section className="space-y-2">
        <label htmlFor="sku" className="section-title block">
          Código de estilo / SKU
        </label>
        <div className="relative">
          <input
            id="sku"
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Ej.: CW2288-111 · JH9977 · 395205-02 · MR530EMA"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="field pr-11 font-mono tracking-wide uppercase"
          />
          {code && (
            <button type="button" aria-label="Borrar código" onClick={() => setCode('')} className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400">
              <X size={18} />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={!online || ocrState === 'running'}
          className="btn btn-ghost w-full"
        >
          <Camera size={18} /> {ocrState === 'running' ? 'Leyendo etiqueta…' : 'Leer código con la cámara (OCR)'}
        </button>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
        {!online && <p className="text-xs text-zinc-500">El OCR necesita conexión la primera vez (descarga el motor de reconocimiento).</p>}
      </section>

      {ocrState !== 'idle' && (
        <section className="card space-y-3 p-4">
          <div className="flex items-start gap-3">
            {preview && <img src={preview} alt="Foto de la etiqueta" className="h-20 w-20 shrink-0 rounded-lg object-cover" />}
            <div className="min-w-0 flex-1 text-sm">
              {ocrState === 'running' && (
                <>
                  <p className="font-semibold">Reconociendo texto…</p>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <div className="h-full bg-accent transition-all" style={{ width: `${Math.round((progress?.progress ?? 0) * 100)}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">{progress?.status ?? 'iniciando'}</p>
                </>
              )}
              {ocrState === 'error' && <p className="font-semibold text-amber-700 dark:text-amber-300">No se pudo leer la imagen. Escribe el código manualmente.</p>}
              {ocrState === 'done' && (
                <p className="font-semibold">
                  {candidates.length ? 'Toca el código correcto para usarlo:' : 'No se detectó un código. Escríbelo manualmente.'}
                </p>
              )}
            </div>
          </div>
          {candidates.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {candidates.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => {
                    setCode(c.code);
                    toast('Revisa que el código coincida con la etiqueta');
                  }}
                  className={cx('chip font-mono', code === c.code ? 'chip-on' : 'chip-off')}
                  title={c.hint}
                >
                  {c.code}
                </button>
              ))}
            </div>
          )}
          {sizes.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-sm font-semibold">Tallas impresas en la etiqueta (confirma antes de usar):</p>
              <div className="flex flex-wrap gap-2">
                {sizes.map((sz) => (
                  <a
                    key={sz.label}
                    href={routeHref('buscar', { c: prefs.category, s: sz.system, v: String(sz.value) })}
                    className="chip chip-off"
                    title="Buscar esta talla en todas las marcas"
                  >
                    {sz.label}
                  </a>
                ))}
              </div>
              <p className="text-[11px] text-zinc-500">
                El CM o JP de una etiqueta es la talla en cm impresa (CM etiqueta), no el largo del pie. Al tocarla se abre la búsqueda
                universal en la categoría {CATEGORY_BY_ID[prefs.category]?.label ?? prefs.category}.
              </p>
            </div>
          )}
          {ocrText && (
            <details className="text-xs text-zinc-500">
              <summary className="cursor-pointer font-semibold">Texto reconocido</summary>
              <pre className="mt-1 max-h-40 overflow-auto font-mono whitespace-pre-wrap">{ocrText}</pre>
            </details>
          )}
          <p className="text-[11px] text-zinc-500">
            La foto se procesa en este dispositivo (tesseract.js); no se envía a ningún servidor. El resultado del OCR puede tener errores:
            confirma siempre el código con la etiqueta.
          </p>
        </section>
      )}

      {targets.length > 0 ? (
        <section className="space-y-2.5" aria-label="Búsquedas">
          {targets.map((t) => (
            <div key={t.key} className="card space-y-1.5 p-3">
              <a href={t.url} target="_blank" rel="noopener noreferrer" className={cx('btn w-full text-base', t.primary ? 'btn-primary' : 'btn-dark')}>
                <ExternalLink size={18} /> {t.label}
              </a>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{t.note}</p>
              <p className="truncate font-mono text-[11px] text-zinc-400">{t.url}</p>
            </div>
          ))}
          {!b?.official && (
            <Callout>
              Búsqueda en el sitio oficial de {b?.name} no configurada: no se verificó un formato de búsqueda por código. No se simula ningún
              resultado.
            </Callout>
          )}
        </section>
      ) : (
        <Callout icon={<ScanLine size={18} className="mt-0.5 shrink-0" />}>
          Escribe o escanea el código de estilo de la caja/etiqueta. La app abre la búsqueda exacta en el sitio; no consulta stock, precios ni
          inventario.
        </Callout>
      )}

      <details className="card p-4 text-sm text-zinc-600 dark:text-zinc-300">
        <summary className="cursor-pointer font-semibold">Cómo se verificaron las búsquedas</summary>
        <p className="mt-2">{BOLD_SEARCH_NOTE}</p>
        <p className="mt-2">La conversión de tallas funciona de forma independiente aunque el producto no aparezca en la búsqueda.</p>
      </details>
    </div>
  );
}
