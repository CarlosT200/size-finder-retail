import type { GridOption } from '../lib/convert';
import { sameNumber } from '../lib/parse';
import type { KidsSuffix } from '../types/size';
import { cx } from './ui';

export function SizeGrid({
  options,
  selected,
  onPick,
  dense,
}: {
  options: GridOption[];
  selected?: { value: number; suffix: KidsSuffix | null } | null;
  onPick: (o: GridOption) => void;
  dense?: boolean;
}) {
  return (
    <div className={cx('grid gap-2', dense ? 'grid-cols-5 sm:grid-cols-8' : 'grid-cols-4 sm:grid-cols-6')}>
      {options.map((o) => {
        const on = !!selected && sameNumber(selected.value, o.value) && (selected.suffix ?? null) === (o.suffix ?? null);
        return (
          <button
            key={o.key}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(o)}
            title={o.outOfRange ? 'Fuera del rango habitual de la tienda' : undefined}
            className={cx(
              'tabular relative flex min-h-14 items-center justify-center rounded-xl border px-1 text-lg leading-tight font-extrabold transition-transform select-none active:scale-95',
              o.label.length > 5 && 'text-[15px]',
              on
                ? 'border-zinc-900 bg-accent text-zinc-950 shadow-md dark:border-accent'
                : o.outOfRange
                  ? 'border-dashed border-zinc-300 bg-zinc-50 text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900/40 dark:text-zinc-400'
                  : 'border-zinc-200 bg-white text-zinc-900 shadow-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50',
            )}
          >
            {o.label}
            {o.outOfRange && <span className="absolute top-1 right-1.5 h-1.5 w-1.5 rounded-full bg-zinc-400" aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}
