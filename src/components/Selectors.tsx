import { useEffect, useMemo, useRef } from 'react';
import { Star } from 'lucide-react';
import type { BrandId, CategoryId, SizeSystem, UsGender } from '../types/size';
import { SIZE_BRANDS, type BrandDef } from '../data/brands';
import { CATEGORIES } from '../data/categories';
import { cx, Segmented } from './ui';

/** Desplaza horizontalmente la fila para que el chip seleccionado quede visible. */
function useKeepSelectedVisible(dep: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = ref.current;
    const el = row?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!row || !el) return;
    const left = el.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft;
    if (left < row.scrollLeft || left + el.offsetWidth > row.scrollLeft + row.clientWidth) {
      row.scrollTo?.({ left: Math.max(0, left - 16), behavior: "smooth" });
    }
  }, [dep]);
  return ref;
}

function sortFav<T extends { id: string }>(items: T[], favs: string[]): T[] {
  return [...items].sort((a, b) => Number(favs.includes(b.id)) - Number(favs.includes(a.id)));
}

export function BrandSelector({
  value,
  onChange,
  favorites,
  brands = SIZE_BRANDS,
  allOption,
}: {
  value: BrandId | 'all';
  onChange: (b: BrandId | 'all') => void;
  favorites: BrandId[];
  brands?: BrandDef[];
  allOption?: string;
}) {
  const list = useMemo(() => sortFav(brands, favorites), [brands, favorites]);
  const ref = useKeepSelectedVisible(value);
  return (
    <div ref={ref} className="scroll-x" role="radiogroup" aria-label="Marca">
      {allOption && (
        <button type="button" role="radio" aria-checked={value === 'all'} onClick={() => onChange('all')} className={cx('chip', value === 'all' ? 'chip-on' : 'chip-off')}>
          {allOption}
        </button>
      )}
      {list.map((b) => {
        const on = b.id === value;
        return (
          <button
            key={b.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(b.id)}
            className={cx('chip min-h-12 px-5 text-[15px] font-black tracking-wide', on ? 'chip-on' : 'chip-off')}
          >
            {favorites.includes(b.id) && <Star size={13} className="fill-current text-accent" aria-label="favorita" />}
            {b.short}
          </button>
        );
      })}
    </div>
  );
}

export function CategorySelector({
  value,
  onChange,
  favorites,
  available,
  allOption,
}: {
  value: CategoryId | 'all';
  onChange: (c: CategoryId | 'all') => void;
  favorites: CategoryId[];
  /** Categorías con datos para la marca elegida (las demás se deshabilitan). */
  available?: Set<CategoryId>;
  allOption?: string;
}) {
  const list = useMemo(() => sortFav(CATEGORIES, favorites), [favorites]);
  const ref = useKeepSelectedVisible(value);
  return (
    <div ref={ref} className="scroll-x" role="radiogroup" aria-label="Categoría">
      {allOption && (
        <button type="button" role="radio" aria-checked={value === 'all'} onClick={() => onChange('all')} className={cx('chip', value === 'all' ? 'chip-on' : 'chip-off')}>
          {allOption}
        </button>
      )}
      {list.map((c) => {
        const on = c.id === value;
        const disabled = available ? !available.has(c.id) : false;
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(c.id)}
            className={cx('chip disabled:opacity-35', on ? 'chip-on' : 'chip-off')}
          >
            {favorites.includes(c.id) && <Star size={12} className="fill-current text-accent" aria-label="favorita" />}
            {c.label}
          </button>
        );
      })}
    </div>
  );
}

export { availableSystems } from '../lib/systems';

function TwoLine({ top, bottom }: { top: string; bottom: string }) {
  return (
    <span className="flex flex-col items-center leading-none">
      <span>{top}</span>
      <span className="mt-0.5 text-[10px] font-bold tracking-wide uppercase">{bottom}</span>
    </span>
  );
}

/**
 * Selector de sistema. CM etiqueta y CM pie son opciones separadas (nunca se sustituyen entre sí).
 * Los sistemas sin datos para la marca/categoría quedan deshabilitados; UK y CHL van en una fila secundaria.
 */
export function SystemSelector({
  system,
  onSystem,
  usGender,
  onUsGender,
  showUsGender,
  available,
}: {
  system: SizeSystem;
  onSystem: (s: SizeSystem) => void;
  usGender: UsGender;
  onUsGender: (g: UsGender) => void;
  showUsGender: boolean;
  available?: Set<SizeSystem>;
}) {
  const has = (s: SizeSystem) => !available || available.has(s);
  const secondary = (['UK', 'CHL'] as SizeSystem[]).filter((s) => s === 'UK' || has(s));
  return (
    <div className="space-y-2">
      <Segmented<SizeSystem>
        ariaLabel="Sistema de talla"
        value={system}
        onChange={onSystem}
        options={[
          { value: 'US', label: 'US', disabled: !has('US') },
          { value: 'EUR', label: 'EUR', disabled: !has('EUR') },
          {
            value: 'CM',
            label: <TwoLine top="CM" bottom="etiqueta" />,
            ariaLabel: 'CM etiqueta',
            disabled: !has('CM'),
            title: has('CM') ? 'Talla en cm impresa en la caja o etiqueta' : 'Esta marca no publica CM de etiqueta en esta categoría',
          },
          {
            value: 'FOOT',
            label: <TwoLine top="CM" bottom="pie" />,
            ariaLabel: 'CM pie',
            disabled: !has('FOOT'),
            title: has('FOOT') ? 'Largo del pie en cm según la tabla oficial' : 'Esta marca no publica largo del pie en esta categoría',
          },
        ]}
      />
      <div className="flex items-center gap-2 px-1" role="radiogroup" aria-label="Otras escalas">
        <span className="text-xs text-zinc-500 dark:text-zinc-400">Otras escalas:</span>
        {secondary.map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={system === s}
            disabled={!has(s)}
            onClick={() => onSystem(s)}
            className={cx('chip min-h-9 px-3 text-xs disabled:opacity-35', system === s ? 'chip-on' : 'chip-off')}
          >
            {s}
          </button>
        ))}
      </div>
      {showUsGender && system === 'US' && (
        <Segmented<UsGender>
          ariaLabel="US hombre o US mujer"
          size="sm"
          value={usGender}
          onChange={onUsGender}
          options={[
            { value: 'men', label: 'US hombre' },
            { value: 'women', label: 'US mujer' },
          ]}
        />
      )}
    </div>
  );
}

/** Explicación breve y accesible de las dos medidas en centímetros. */
export function CmExplainer() {
  return (
    <details className="px-1 text-xs text-zinc-500 dark:text-zinc-400">
      <summary className="min-h-8 cursor-pointer py-1 font-semibold text-zinc-600 select-none dark:text-zinc-300">
        ¿CM etiqueta o CM pie?
      </summary>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        <li>
          <strong>CM etiqueta</strong>: el número en cm impreso en la caja o etiqueta (CM/JP). Úsalo para buscar la zapatilla.
        </li>
        <li>
          <strong>CM pie</strong>: el largo del pie según la tabla oficial de la marca. Úsalo si mediste el pie del cliente.
        </li>
        <li>No son lo mismo y la app nunca los mezcla. Si la marca no publica uno de los dos, aparece «No verificado».</li>
      </ul>
    </details>
  );
}
