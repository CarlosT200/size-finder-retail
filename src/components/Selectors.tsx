import { useEffect, useMemo, useRef } from 'react';
import { Star } from 'lucide-react';
import type { BrandId, CategoryId, SizeRecord, SizeSystem, UsGender } from '../types/size';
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

/** Sistemas con al menos un dato publicado en los registros dados. */
export function availableSystems(records: SizeRecord[]): Set<SizeSystem> {
  const s = new Set<SizeSystem>();
  for (const r of records) {
    if (r.us) s.add('US');
    if (r.eur) s.add('EUR');
    if (r.uk) s.add('UK');
    if (r.cmLabel != null) s.add('CM');
    if (r.footLengthCm != null) s.add('FOOT');
  }
  return s;
}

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
  const main = system === 'FOOT' ? 'CM' : system;
  const cmAvailable = !available || available.has('CM') || available.has('FOOT');
  return (
    <div className="space-y-2">
      <Segmented<SizeSystem>
        ariaLabel="Sistema de talla"
        value={main}
        onChange={(s) => {
          if (s === 'CM') onSystem(available && !available.has('CM') && available.has('FOOT') ? 'FOOT' : 'CM');
          else onSystem(s);
        }}
        options={[
          { value: 'US', label: 'US', disabled: available && !available.has('US') },
          { value: 'EUR', label: 'EUR', disabled: available && !available.has('EUR') },
          { value: 'CM', label: 'CM', disabled: !cmAvailable },
          { value: 'UK', label: 'UK', disabled: available && !available.has('UK') },
        ]}
      />
      {main === 'CM' && (
        <Segmented<SizeSystem>
          ariaLabel="Tipo de centímetros"
          size="sm"
          value={system}
          onChange={onSystem}
          options={[
            { value: 'CM', label: 'CM de etiqueta (JP)', disabled: available && !available.has('CM') },
            { value: 'FOOT', label: 'Largo del pie', disabled: available && !available.has('FOOT') },
          ]}
        />
      )}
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
