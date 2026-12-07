import { useCallback, useEffect, useState } from 'react';

/** «comparar» se mantiene como alias de «buscar» (enlaces y accesos directos antiguos). */
export type RouteId = 'convertir' | 'buscar' | 'comparar' | 'guias' | 'codigo' | 'aprender' | 'ajustes';

const ROUTES: RouteId[] = ['convertir', 'buscar', 'comparar', 'guias', 'codigo', 'aprender', 'ajustes'];

export interface Route {
  id: RouteId;
  params: URLSearchParams;
}

export function parseHash(hash: string): Route {
  const clean = hash.replace(/^#\/?/, '');
  const [path, query = ''] = clean.split('?');
  const id = (ROUTES as string[]).includes(path) ? (path as RouteId) : 'convertir';
  return { id, params: new URLSearchParams(query) };
}

export function routeHref(id: RouteId, params?: Record<string, string>): string {
  const q = params ? new URLSearchParams(params).toString() : '';
  return `#/${id === 'convertir' ? '' : id}${q ? `?${q}` : ''}`;
}

/** Enrutador mínimo basado en hash (compatible con hosting estático y modo sin conexión). */
export function useHashRoute(): [Route, (id: RouteId, params?: Record<string, string>) => void] {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  const navigate = useCallback((id: RouteId, params?: Record<string, string>) => {
    window.location.hash = routeHref(id, params);
  }, []);
  return [route, navigate];
}
