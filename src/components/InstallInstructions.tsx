import { CircleCheck, Download, EllipsisVertical, Share, SquarePlus } from 'lucide-react';
import type { ReactNode } from 'react';
import { useInstallPrompt, type Platform } from '../hooks/useInstallPrompt';
import { useAppState } from '../state/AppState';

function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="space-y-2">
      {items.map((it, i) => (
        <li key={i} className="flex items-start gap-3 text-sm">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-black text-zinc-950">{i + 1}</span>
          <span className="pt-0.5">{it}</span>
        </li>
      ))}
    </ol>
  );
}

const IOS = [
  <>Abre la app en <strong>Safari</strong> (en iPhone/iPad la instalación se hace desde Safari).</>,
  <>
    Toca <strong>Compartir</strong> <Share size={15} className="inline align-text-bottom" /> en la barra inferior.
  </>,
  <>
    Elige <strong>Agregar a pantalla de inicio</strong> <SquarePlus size={15} className="inline align-text-bottom" />.
  </>,
  <>
    Toca <strong>Agregar</strong>. Ábrela desde el ícono: funciona a pantalla completa y sin conexión.
  </>,
];

const ANDROID = [
  <>Abre la app en <strong>Chrome</strong>.</>,
  <>
    Toca el menú <EllipsisVertical size={15} className="inline align-text-bottom" /> (arriba a la derecha).
  </>,
  <>
    Elige <strong>Instalar app</strong> o <strong>Agregar a la pantalla principal</strong>.
  </>,
  <>Confirma. La app queda en el cajón de aplicaciones y funciona sin conexión.</>,
];

const DESKTOP = [
  <>En Chrome o Edge, usa el ícono de instalar en la barra de direcciones.</>,
  <>O abre el menú del navegador y elige «Instalar SIZE FINDER».</>,
];

const TITLES: Record<Platform, string> = { ios: 'iPhone / iPad (Safari)', android: 'Android (Chrome)', desktop: 'Computador' };
const STEPS: Record<Platform, ReactNode[]> = { ios: IOS, android: ANDROID, desktop: DESKTOP };

export function InstallInstructions() {
  const { canPrompt, prompt, platform, standalone } = useInstallPrompt();
  const { toast } = useAppState();
  if (standalone) {
    return (
      <p className="flex items-center gap-2 text-sm font-semibold text-ok">
        <CircleCheck size={18} /> La app está instalada y se abre como aplicación.
      </p>
    );
  }
  const others = (['ios', 'android', 'desktop'] as Platform[]).filter((p) => p !== platform);
  return (
    <div className="space-y-3">
      {canPrompt && (
        <button
          type="button"
          className="btn btn-primary w-full text-base"
          onClick={async () => {
            const ok = await prompt();
            if (ok) toast('Instalando SIZE FINDER…');
          }}
        >
          <Download size={18} /> Instalar app
        </button>
      )}
      <div className="space-y-2">
        <h3 className="text-sm font-bold">{TITLES[platform]}</h3>
        <Steps items={STEPS[platform]} />
      </div>
      {others.map((p) => (
        <details key={p} className="text-sm">
          <summary className="cursor-pointer font-semibold text-zinc-600 dark:text-zinc-300">{TITLES[p]}</summary>
          <div className="mt-2">
            <Steps items={STEPS[p]} />
          </div>
        </details>
      ))}
    </div>
  );
}
