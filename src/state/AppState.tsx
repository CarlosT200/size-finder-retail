import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { CatalogFile, CategoryId, KidsSuffix, SizeRecord, SizeSystem, UsGender } from '../types/size';
import { BUNDLED_CATALOG, buildRecords } from '../data/catalog';
import {
  DEFAULT_PREFERENCES,
  idbDel,
  idbGet,
  idbSet,
  KEYS,
  loadPreferences,
  savePreferences,
  type Preferences,
} from '../services/storage';
import { checkForCatalogUpdate, loadStoredCatalog, type UpdateResult } from '../services/catalogUpdate';
import { useOnline } from '../hooks/useOnline';

export interface HistoryEntry {
  id: string;
  at: string;
  brand: string;
  category: CategoryId;
  system: SizeSystem;
  usGender?: UsGender;
  value: number;
  suffix: KidsSuffix | null;
  label: string;
  /** Resumen del resultado (p. ej. «EUR 45.5 · CM 29.5»). */
  summary: string;
}

type PrefsPatch = Partial<Preferences> | ((p: Preferences) => Partial<Preferences>);

interface AppStateValue {
  prefs: Preferences;
  updatePrefs: (patch: PrefsPatch) => void;
  resetPrefs: () => void;
  catalog: CatalogFile;
  catalogSource: 'bundled' | 'updated';
  records: SizeRecord[];
  lastCatalogCheck: string | null;
  checkUpdates: () => Promise<UpdateResult>;
  resetCatalog: () => Promise<void>;
  history: HistoryEntry[];
  addHistory: (e: Omit<HistoryEntry, 'id' | 'at'>) => void;
  clearHistory: () => void;
  online: boolean;
  dark: boolean;
  toast: (message: string) => void;
  toastMessage: string | null;
}

const Ctx = createContext<AppStateValue | null>(null);

const HISTORY_MAX = 30;

function useSystemDark(): boolean {
  const [dark, setDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const on = () => setDark(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return dark;
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(loadPreferences);
  const [catalog, setCatalog] = useState<CatalogFile>(BUNDLED_CATALOG);
  const [catalogSource, setCatalogSource] = useState<'bundled' | 'updated'>('bundled');
  const [lastCatalogCheck, setLastCatalogCheck] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const online = useOnline();
  const systemDark = useSystemDark();
  const dark = prefs.theme === 'dark' || (prefs.theme === 'system' && systemDark);

  // Preferencias → localStorage
  useEffect(() => savePreferences(prefs), [prefs]);

  // Tema
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  }, [dark]);

  // Carga inicial desde IndexedDB
  useEffect(() => {
    let alive = true;
    void (async () => {
      const [stored, hist, checked] = await Promise.all([
        loadStoredCatalog(),
        idbGet<HistoryEntry[]>(KEYS.history),
        idbGet<string>(KEYS.catalogCheckedAt),
      ]);
      if (!alive) return;
      if (stored) {
        setCatalog(stored);
        setCatalogSource('updated');
      }
      if (Array.isArray(hist)) setHistory(hist);
      if (checked) setLastCatalogCheck(checked);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const toast = useCallback((message: string) => {
    setToastMessage(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMessage(null), 2600);
  }, []);

  const catalogRef = useRef(catalog);
  catalogRef.current = catalog;

  const checkUpdates = useCallback(async () => {
    const res = await checkForCatalogUpdate(catalogRef.current.version);
    if (res.status === 'updated') {
      setCatalog(res.catalog);
      setCatalogSource('updated');
    }
    if (res.status === 'updated' || res.status === 'current') setLastCatalogCheck(new Date().toISOString());
    return res;
  }, []);

  // Buscar actualizaciones del catálogo al abrir y al recuperar conexión.
  useEffect(() => {
    if (!online || import.meta.env.MODE === 'test') return;
    void checkUpdates().then((res) => {
      if (res.status === 'updated') toast(`Catálogo de tallas actualizado (v${res.catalog.version})`);
    });
  }, [online, checkUpdates, toast]);

  const resetCatalog = useCallback(async () => {
    await idbDel(KEYS.catalog);
    setCatalog(BUNDLED_CATALOG);
    setCatalogSource('bundled');
  }, []);

  const records = useMemo(() => buildRecords(catalog), [catalog]);

  const updatePrefs = useCallback((patch: PrefsPatch) => {
    setPrefs((p) => ({ ...p, ...(typeof patch === 'function' ? patch(p) : patch) }));
  }, []);

  const resetPrefs = useCallback(() => setPrefs(structuredClone(DEFAULT_PREFERENCES)), []);

  const addHistory = useCallback((e: Omit<HistoryEntry, 'id' | 'at'>) => {
    setHistory((h) => {
      const same = (x: HistoryEntry) =>
        x.brand === e.brand &&
        x.category === e.category &&
        x.system === e.system &&
        x.usGender === e.usGender &&
        Math.abs(x.value - e.value) < 0.011 &&
        x.suffix === e.suffix;
      const next = [{ ...e, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: new Date().toISOString() }, ...h.filter((x) => !same(x))].slice(
        0,
        HISTORY_MAX,
      );
      void idbSet(KEYS.history, next);
      return next;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    void idbDel(KEYS.history);
  }, []);

  const value: AppStateValue = {
    prefs,
    updatePrefs,
    resetPrefs,
    catalog,
    catalogSource,
    records,
    lastCatalogCheck,
    checkUpdates,
    resetCatalog,
    history,
    addHistory,
    clearHistory,
    online,
    dark,
    toast,
    toastMessage,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppState(): AppStateValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppState debe usarse dentro de <AppStateProvider>');
  return v;
}
