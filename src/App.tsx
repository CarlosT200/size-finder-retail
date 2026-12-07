import { lazy, Suspense, useEffect } from 'react';
import { useHashRoute } from './hooks/useHashRoute';
import { BottomNav, Header, Toast } from './components/Shell';
import { useAppState } from './state/AppState';
import ConverterPage from './pages/ConverterPage';

// Las pantallas secundarias se cargan bajo demanda (todas quedan precargadas por el service worker).
const UniversalSearchPage = lazy(() => import('./pages/UniversalSearchPage'));
const GuidesPage = lazy(() => import('./pages/GuidesPage'));
const CodePage = lazy(() => import('./pages/CodePage'));
const LearnPage = lazy(() => import('./pages/LearnPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

export default function App() {
  const [route, navigate] = useHashRoute();
  const { toast } = useAppState();

  useEffect(() => {
    const onReady = () => toast('Lista para usar sin conexión');
    window.addEventListener('sf:offline-ready', onReady);
    return () => window.removeEventListener('sf:offline-ready', onReady);
  }, [toast]);

  return (
    <div className="min-h-dvh">
      <Header route={route.id} />
      <main className="mx-auto max-w-2xl px-4 pb-32">
        <Suspense fallback={<div className="py-16 text-center text-sm text-zinc-500">Cargando…</div>}>
          {route.id === 'convertir' && <ConverterPage navigate={navigate} />}
          {(route.id === 'buscar' || route.id === 'comparar') && (
            <UniversalSearchPage key={route.params.toString()} params={route.params} />
          )}
          {route.id === 'guias' && <GuidesPage params={route.params} />}
          {route.id === 'codigo' && <CodePage />}
          {route.id === 'aprender' && <LearnPage />}
          {route.id === 'ajustes' && <SettingsPage />}
        </Suspense>
      </main>
      <Toast />
      <BottomNav route={route.id} />
    </div>
  );
}
