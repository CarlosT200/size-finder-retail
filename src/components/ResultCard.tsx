import { useState } from 'react';
import { ArrowDown, ArrowLeftRight, ArrowUp, Check, Copy, ExternalLink, Link2 } from 'lucide-react';
import type { SizeRecord, SizeSystem, StoreRanges, UsGender } from '../types/size';
import type { RecordGroup } from '../lib/convert';
import { rangeStatus, systemValue, displayLabel } from '../lib/convert';
import {
  brandTitle,
  cmDisplay,
  copyText,
  hostOf,
  labelText,
  NOT_VERIFIED,
  rangeText,
  shortValue,
  STATUS_INFO,
  SYSTEM_LABEL,
  usPrimary,
  usSecondary,
} from '../lib/display';
import { formatNumber } from '../lib/parse';
import { useAppState } from '../state/AppState';
import { Callout, copyToClipboard, cx, ExternalA, Pill, Sheet, StatusBadge } from './ui';

const RANGE_ESTIMATED_HELP =
  'Esta tabla no publica EUR: el rango de la tienda se comprueba con el EUR que la marca publica para la misma talla US en su otra tabla oficial.';

interface Cell {
  key: string;
  label: string;
  value: string;
  caption?: string;
  highlight: boolean;
}

function bigCells(r: SizeRecord, system: SizeSystem, usGender?: UsGender): Cell[] {
  const cells: Cell[] = [];
  for (const u of usPrimary(r)) {
    const isMen = u.label === 'US hombre';
    const isWomen = u.label === 'US mujer';
    const hl = system === 'US' && (!(isMen || isWomen) || (isMen && usGender !== 'women') || (isWomen && usGender === 'women'));
    cells.push({ key: u.label, label: u.label, value: u.value, highlight: hl });
  }
  cells.push({ key: 'EUR', label: 'EUR', value: labelText(r.eur), highlight: system === 'EUR' });
  const cm = cmDisplay(r);
  cells.push({
    key: 'CM',
    label: cm.kind === 'foot' ? 'CM (pie)' : 'CM',
    value: cm.value,
    caption: cm.caption,
    highlight: system === 'CM' || (system === 'FOOT' && cm.kind === 'foot'),
  });
  if (system === 'UK') cells.push({ key: 'UK', label: 'UK', value: labelText(r.uk), highlight: true });
  if (system === 'FOOT' && cm.kind === 'label') {
    cells.push({
      key: 'FOOT',
      label: 'Largo pie',
      value: r.footLengthCm != null ? formatNumber(r.footLengthCm) : NOT_VERIFIED,
      caption: 'cm (medida del pie)',
      highlight: true,
    });
  }
  return cells;
}

function secondaryFacts(r: SizeRecord, system: SizeSystem): { label: string; value: string; tone?: 'warn' }[] {
  const out: { label: string; value: string; tone?: 'warn' }[] = [];
  for (const u of usSecondary(r)) out.push(u);
  if (system !== 'UK') out.push({ label: 'UK', value: labelText(r.uk) });
  const cm = cmDisplay(r);
  if (cm.kind === 'label' && system !== 'FOOT') {
    out.push({ label: 'Largo del pie', value: r.footLengthCm != null ? `${formatNumber(r.footLengthCm)} cm` : NOT_VERIFIED });
  }
  if (r.footLengthIn) out.push({ label: 'Largo del pie (in)', value: r.footLengthIn });
  if (r.chl) out.push({ label: 'CHL (escala PUMA Chile, no es EUR)', value: displayLabel(r.chl), tone: 'warn' });
  for (const e of Object.values(r.extras)) out.push({ label: e.label, value: e.value });
  return out;
}

export function SourceSheet({ records, open, onClose }: { records: SizeRecord[]; open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Fuente oficial">
      <div className="space-y-4">
        {records.map((r) => (
          <div key={r.id} className="space-y-2 rounded-xl border border-zinc-200 p-3 text-sm dark:border-zinc-700">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold">{r.sourceName}</span>
              <StatusBadge status={r.status} />
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-zinc-600 dark:text-zinc-300">
              <dt className="font-semibold">Tabla</dt>
              <dd>
                {r.tableTitle} · {r.segment}
              </dd>
              <dt className="font-semibold">Región</dt>
              <dd>{r.region}</dd>
              <dt className="font-semibold">Verificado</dt>
              <dd>{r.verifiedAt}</dd>
              <dt className="font-semibold">Fila</dt>
              <dd>n.º {r.rowIndex + 1} de la tabla publicada</dd>
            </dl>
            {r.cmLabelMeaning && <p className="text-zinc-600 dark:text-zinc-300">📏 {r.cmLabelMeaning}</p>}
            {r.footLengthMeaning && <p className="text-zinc-600 dark:text-zinc-300">🦶 {r.footLengthMeaning}</p>}
            {r.notes.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-zinc-600 dark:text-zinc-300">
                {r.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            )}
            <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer" className="btn btn-dark w-full">
              <ExternalLink size={16} /> Abrir {hostOf(r.sourceUrl)}
            </a>
            {r.extraSources.map((s) => (
              <ExternalA key={s.url} href={s.url} className="block text-xs">
                {s.label}
              </ExternalA>
            ))}
          </div>
        ))}
      </div>
    </Sheet>
  );
}

export function RecordCard({
  group,
  system,
  usGender,
  ranges,
  onCompare,
}: {
  group: RecordGroup;
  system: SizeSystem;
  usGender?: UsGender;
  ranges: StoreRanges;
  onCompare?: () => void;
}) {
  const { toast, records } = useAppState();
  const r = group.primary;
  const [copied, setCopied] = useState(false);
  const [sourceOpen, setSourceOpen] = useState(false);
  const cells = bigCells(r, system, usGender);
  const facts = secondaryFacts(r, system);
  const range = rangeStatus(r, ranges, records);
  const rangeEstimated = !r.eur && range !== 'unknown';
  const rText = rangeText(r.category, ranges);
  const conflictNote = r.status === 'conflict' ? r.notes[0] : null;

  const onCopy = async () => {
    const ok = await copyToClipboard(copyText(r));
    setCopied(ok);
    toast(ok ? 'Resultado copiado' : 'No se pudo copiar');
    if (ok) window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <article className="card animate-pop overflow-hidden" aria-label={`Resultado ${brandTitle(r.brand, r.category)}`}>
      <header className="flex flex-wrap items-center justify-between gap-2 bg-graphite px-4 py-3 text-white dark:border-b dark:border-zinc-800 dark:bg-zinc-950">
        <h3 className="text-base font-black tracking-wide">{brandTitle(r.brand, r.category)}</h3>
        <StatusBadge status={r.status} />
      </header>
      <div className="space-y-3 p-4">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {r.segment} · {r.region}
        </p>
        <div className={cx('grid gap-2', cells.length === 4 ? 'grid-cols-2' : cells.length >= 5 ? 'grid-cols-3' : 'grid-cols-3')}>
          {cells.map((c) => {
            const long = c.value.length > 6;
            return (
              <div
                key={c.key}
                className={cx(
                  'flex min-h-24 flex-col justify-between rounded-xl border p-2.5',
                  c.highlight
                    ? 'border-accent bg-accent/15 dark:bg-accent/10'
                    : 'border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/50',
                )}
              >
                <span className="text-xs font-bold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">{c.label}</span>
                <span
                  className={cx(
                    'tabular leading-none font-black',
                    c.value === NOT_VERIFIED ? 'text-sm font-semibold text-zinc-400' : long ? 'text-2xl' : 'text-[2.4rem]',
                  )}
                >
                  {c.value}
                </span>
                {c.caption && <span className="mt-1 text-[11px] leading-tight text-zinc-500 dark:text-zinc-400">{c.caption}</span>}
              </div>
            );
          })}
        </div>

        {facts.length > 0 && (
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
            {facts.map((f) => (
              <div key={f.label} className={cx('min-w-0', f.tone === 'warn' && 'col-span-2')}>
                <dt className="truncate text-xs text-zinc-500 dark:text-zinc-400">{f.label}</dt>
                <dd className={cx('tabular font-bold', f.value === NOT_VERIFIED && 'font-medium text-zinc-400')}>{f.value}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="flex flex-wrap gap-1.5">
          {range === 'out' && (
            <Pill tone="warn" title={rangeEstimated ? RANGE_ESTIMATED_HELP : undefined}>
              Fuera del rango habitual de la tienda{rText ? ` (${rText})` : ''}
              {rangeEstimated ? ' · según tabla internacional' : ''}
            </Pill>
          )}
          {range === 'unknown' && (
            <Pill tone="muted" title="La fuente no publica EUR para esta talla">
              Rango no comprobable (sin EUR publicado)
            </Pill>
          )}
          {r.status === 'parent-brand' && <Pill tone="info">Jordan usa las tablas oficiales de Nike</Pill>}
        </div>

        {conflictNote && <Callout tone="warn">{conflictNote}</Callout>}

        {group.records.length > 1 && (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Mismos valores publicados en: {[...new Set(group.records.map((x) => x.tableTitle))].join(' · ')}
          </p>
        )}

        {r.notes.length > (conflictNote ? 1 : 0) && (
          <details className="group rounded-xl bg-zinc-50 px-3 py-2 text-sm dark:bg-zinc-800/50">
            <summary className="cursor-pointer py-1 font-semibold text-zinc-600 select-none dark:text-zinc-300">
              Notas de la fuente ({r.notes.length - (conflictNote ? 1 : 0)})
            </summary>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-zinc-600 dark:text-zinc-300">
              {r.notes.slice(conflictNote ? 1 : 0).map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </details>
        )}

        <div className="grid grid-cols-3 gap-2 pt-1 [&>.btn]:gap-1.5 [&>.btn]:px-2">
          <button type="button" className="btn btn-primary" onClick={onCopy}>
            {copied ? <Check size={18} /> : <Copy size={18} />} Copiar
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setSourceOpen(true)}>
            <Link2 size={18} /> Fuente
          </button>
          {onCompare ? (
            <button type="button" className="btn btn-ghost" onClick={onCompare}>
              <ArrowLeftRight size={18} /> Comparar
            </button>
          ) : (
            <span />
          )}
        </div>
        <p className="text-[11px] text-zinc-400">
          {STATUS_INFO[r.status].help} Verificado el {r.verifiedAt} en {hostOf(r.sourceUrl)}.
        </p>
      </div>
      <SourceSheet records={group.records} open={sourceOpen} onClose={() => setSourceOpen(false)} />
    </article>
  );
}

/** Fila compacta de alternativa (talla oficial más cercana, NO equivalente). */
export function AltRow({
  group,
  direction,
  system,
  usGender,
  onPick,
}: {
  group: RecordGroup;
  direction: 'lower' | 'upper';
  system: SizeSystem;
  usGender?: UsGender;
  onPick?: (r: SizeRecord) => void;
}) {
  const r = group.primary;
  const v = systemValue(r, system, usGender);
  const others = (['US', 'EUR', 'CM'] as SizeSystem[]).filter((s) => s !== system);
  const content = (
    <>
      <span className="flex items-center gap-1 text-xs font-bold text-zinc-500 uppercase">
        {direction === 'lower' ? <ArrowDown size={14} /> : <ArrowUp size={14} />}
        {direction === 'lower' ? 'Inferior' : 'Superior'}
      </span>
      <span className="tabular text-xl font-black">
        {SYSTEM_LABEL[system]} {v ? displayLabel(v) : NOT_VERIFIED}
      </span>
      <span className="tabular text-sm text-zinc-600 dark:text-zinc-300">
        {others.map((s) => `${s === 'US' && r.category === 'unisex' ? 'US H' : s} ${shortValue(r, s, r.category === 'unisex' ? 'men' : undefined)}`).join(' · ')}
      </span>
      {r.status !== 'verified' && <StatusBadge status={r.status} />}
    </>
  );
  return onPick ? (
    <button
      type="button"
      onClick={() => onPick(r)}
      className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-dashed border-zinc-300 bg-white px-3 py-2.5 text-left active:bg-zinc-100 dark:border-zinc-600 dark:bg-zinc-900 dark:active:bg-zinc-800"
    >
      {content}
    </button>
  ) : (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-dashed border-zinc-300 px-3 py-2.5 dark:border-zinc-600">{content}</div>
  );
}

export function NoExactCard({
  title,
  system,
  queryLabel,
  usGender,
  lower,
  upper,
  onPick,
}: {
  title: string;
  system: SizeSystem;
  queryLabel: string;
  usGender?: UsGender;
  lower: RecordGroup[];
  upper: RecordGroup[];
  onPick?: (r: SizeRecord) => void;
}) {
  return (
    <article className="card animate-pop overflow-hidden">
      <header className="bg-zinc-200 px-4 py-3 dark:bg-zinc-800">
        <h3 className="text-base font-black">Sin equivalencia exacta</h3>
        <p className="text-sm text-zinc-600 dark:text-zinc-300">
          {title}: la tabla oficial no publica {SYSTEM_LABEL[system]} {queryLabel}.
        </p>
      </header>
      <div className="space-y-2 p-4">
        {lower.length + upper.length > 0 ? (
          <>
            <p className="text-sm font-semibold text-zinc-600 dark:text-zinc-300">
              Tallas oficiales más cercanas <span className="font-normal">(alternativas, no equivalencias)</span>:
            </p>
            {lower.map((g) => (
              <AltRow key={g.primary.id} group={g} direction="lower" system={system} usGender={usGender} onPick={onPick} />
            ))}
            {upper.map((g) => (
              <AltRow key={g.primary.id} group={g} direction="upper" system={system} usGender={usGender} onPick={onPick} />
            ))}
          </>
        ) : (
          <p className="text-sm text-zinc-600 dark:text-zinc-300">No hay tallas oficiales cercanas publicadas en este sistema.</p>
        )}
      </div>
    </article>
  );
}
