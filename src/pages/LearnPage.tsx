import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, RotateCcw, Shuffle, Trophy, X } from 'lucide-react';
import type { CategoryId } from '../types/size';
import { BRAND_BY_ID, SIZE_BRANDS } from '../data/brands';
import { CATEGORY_BY_ID } from '../data/categories';
import {
  clearMistake,
  EMPTY_QUIZ_STORE,
  nextQuestion,
  QUIZ_MODES,
  questionFromKey,
  recordMistake,
  type QuizFilter,
  type QuizModeSel,
  type QuizQuestion,
  type QuizStore,
} from '../lib/quiz';
import { brandTitle, SYSTEM_LABEL } from '../lib/display';
import { buildResultGroups } from '../lib/results';
import { idbGet, idbSet, KEYS } from '../services/storage';
import { useAppState } from '../state/AppState';
import { BrandSelector, CategorySelector } from '../components/Selectors';
import { RecordCard } from '../components/ResultCard';
import { Callout, cx } from '../components/ui';
import { PageTitle } from '../components/Shell';

interface Session {
  id: string;
  startedAt: string;
  correct: number;
  total: number;
  streak: number;
  best: number;
}

const newSession = (): Session => ({ id: `${Date.now()}`, startedAt: new Date().toISOString(), correct: 0, total: 0, streak: 0, best: 0 });

function qLabel(q: QuizQuestion, side: 'from' | 'to'): string {
  const sys = side === 'from' ? q.from : q.to;
  if (sys === 'US' && q.usGender) return 'US hombre';
  return SYSTEM_LABEL[sys];
}

export default function LearnPage() {
  const { prefs, records } = useAppState();
  const [brand, setBrand] = useState<string>('all');
  const [category, setCategory] = useState<CategoryId | 'all'>(prefs.category);
  const [mode, setMode] = useState<QuizModeSel>('US-EUR');
  const [onlyInRange, setOnlyInRange] = useState(true);
  const [store, setStore] = useState<QuizStore>(EMPTY_QUIZ_STORE);
  const [session, setSession] = useState<Session>(newSession);
  const [question, setQuestion] = useState<QuizQuestion | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);
  const [review, setReview] = useState<string[] | null>(null);

  useEffect(() => {
    void idbGet<QuizStore>(KEYS.quiz).then((s) => s && setStore({ ...EMPTY_QUIZ_STORE, ...s }));
  }, []);
  const persist = useCallback((s: QuizStore) => {
    setStore(s);
    void idbSet(KEYS.quiz, s);
  }, []);

  const filter: QuizFilter = useMemo(
    () => ({ brands: brand === 'all' ? [] : [brand], categories: category === 'all' ? [] : [category], mode, onlyInRange, ranges: prefs.ranges }),
    [brand, category, mode, onlyInRange, prefs.ranges],
  );

  const draw = useCallback(
    (reviewQueue: string[] | null = review, avoid?: string) => {
      setAnswer(null);
      if (reviewQueue) {
        for (const key of reviewQueue) {
          const q = questionFromKey(records, key);
          if (q) return setQuestion(q);
        }
        setQuestion(null);
        return;
      }
      setQuestion(nextQuestion(records, filter, Math.random, avoid));
    },
    [records, filter, review],
  );

  // Nueva pregunta al cambiar la configuración.
  useEffect(() => {
    setReview(null);
    setAnswer(null);
    setQuestion(nextQuestion(records, filter));
  }, [records, filter]);

  const label = `${brand === 'all' ? 'Todas las marcas' : BRAND_BY_ID[brand]?.name} · ${category === 'all' ? 'Todas' : CATEGORY_BY_ID[category].label} · ${
    mode === 'mixed' ? 'Mixto' : QUIZ_MODES.find((m) => m.id === mode)?.label
  }`;

  const choose = (opt: string) => {
    if (!question || answer) return;
    setAnswer(opt);
    const ok = opt === question.answer;
    const s: Session = {
      ...session,
      correct: session.correct + (ok ? 1 : 0),
      total: session.total + 1,
      streak: ok ? session.streak + 1 : 0,
      best: Math.max(session.best, ok ? session.streak + 1 : 0),
    };
    setSession(s);
    let next = ok ? (review ? clearMistake(store, question.key) : store) : recordMistake(store, question.key);
    const entry = { id: s.id, startedAt: s.startedAt, label: review ? 'Repaso de errores' : label, correct: s.correct, total: s.total };
    next = { ...next, sessions: [entry, ...next.sessions.filter((x) => x.id !== s.id)].slice(0, 50) };
    persist(next);
  };

  const onNext = () => {
    if (!question) return;
    if (review) {
      // En el repaso, las preguntas falladas vuelven al final de la cola.
      const queue = review.filter((k) => k !== question.key);
      if (answer !== question.answer) queue.push(question.key);
      setReview(queue);
      draw(queue);
      return;
    }
    draw(null, question.key);
  };

  const startReview = () => {
    const keys = store.mistakes.map((m) => m.key);
    setSession(newSession());
    setReview(keys);
    draw(keys);
  };

  const restart = () => {
    setSession(newSession());
    setReview(null);
    draw(null);
  };

  const record = question ? records.find((r) => r.id === question.recordId) : null;
  const pct = session.total ? Math.round((session.correct / session.total) * 100) : 0;

  return (
    <div className="space-y-4">
      <PageTitle title="Modo aprendizaje" subtitle="Practica equivalencias con las tablas oficiales." />

      {!review && (
        <section className="card space-y-3 p-4">
          <BrandSelector value={brand} onChange={setBrand} favorites={prefs.favoriteBrands} brands={SIZE_BRANDS} allOption="Todas" />
          <CategorySelector value={category} onChange={(c) => setCategory(c as CategoryId | 'all')} favorites={prefs.favoriteCategories} allOption="Todas" />
          <div className="grid grid-cols-2 gap-2">
            {[...QUIZ_MODES.map((m) => ({ id: m.id as QuizModeSel, label: m.label })), { id: 'mixed' as QuizModeSel, label: 'Mixto' }].map((m) => (
              <button key={m.id} type="button" onClick={() => setMode(m.id)} className={cx('chip rounded-xl px-2', mode === m.id ? 'chip-on' : 'chip-off')}>
                {m.id === 'mixed' && <Shuffle size={14} />}
                {m.label}
              </button>
            ))}
          </div>
          <label className="flex min-h-10 items-center gap-2 text-sm">
            <input type="checkbox" className="h-5 w-5 accent-zinc-900" checked={onlyInRange} onChange={(e) => setOnlyInRange(e.target.checked)} />
            Solo tallas dentro del rango de la tienda
          </label>
        </section>
      )}

      <div className="flex items-center justify-between gap-2 rounded-2xl bg-graphite px-4 py-3 text-white">
        <div className="tabular">
          <div className="text-xs text-zinc-400">{review ? 'Repasando errores' : 'Sesión'}</div>
          <div className="text-lg font-black">
            {session.correct}/{session.total} <span className="text-sm font-semibold text-zinc-400">({pct}%)</span>
          </div>
        </div>
        <div className="tabular text-right">
          <div className="text-xs text-zinc-400">Racha · mejor</div>
          <div className="flex items-center justify-end gap-1 text-lg font-black text-accent">
            <Trophy size={16} /> {session.streak} · {session.best}
          </div>
        </div>
      </div>

      {question ? (
        <section className="card animate-pop space-y-4 p-4" aria-live="polite">
          <div className="text-center">
            <div className="text-xs font-bold tracking-wider text-zinc-500 uppercase">{brandTitle(question.brand, question.category)}</div>
            <div className="mt-2 text-sm text-zinc-500">{qLabel(question, 'from')}</div>
            <div className="tabular text-5xl font-black">{question.prompt}</div>
            <div className="mt-2 text-base font-semibold">¿Cuál es la talla {qLabel(question, 'to')}?</div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {question.options.map((o) => {
              const isAnswer = o === question.answer;
              const chosen = o === answer;
              return (
                <button
                  key={o}
                  type="button"
                  disabled={!!answer}
                  onClick={() => choose(o)}
                  className={cx(
                    'tabular flex min-h-16 items-center justify-center gap-2 rounded-xl border-2 text-2xl font-black transition-colors',
                    !answer && 'border-zinc-200 bg-white active:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900',
                    answer && isAnswer && 'border-ok bg-green-100 text-green-900 dark:bg-green-500/20 dark:text-green-200',
                    answer && chosen && !isAnswer && 'border-red-500 bg-red-50 text-red-900 dark:bg-red-500/15 dark:text-red-200',
                    answer && !chosen && !isAnswer && 'border-zinc-200 opacity-50 dark:border-zinc-800',
                  )}
                >
                  {answer && isAnswer && <Check size={20} />}
                  {answer && chosen && !isAnswer && <X size={20} />}
                  {o}
                </button>
              );
            })}
          </div>
          {answer && (
            <div className="space-y-3">
              <p className={cx('text-center text-lg font-black', answer === question.answer ? 'text-ok' : 'text-red-600 dark:text-red-400')}>
                {answer === question.answer ? '¡Correcto!' : `Incorrecto: era ${question.answer}`}
              </p>
              <button type="button" className="btn btn-primary w-full text-base" onClick={onNext}>
                Siguiente pregunta
              </button>
              {record && (
                <RecordCard group={buildResultGroups([record], records)[0]} system={question.from} usGender={question.usGender} ranges={prefs.ranges} />
              )}
            </div>
          )}
        </section>
      ) : (
        <Callout>
          {review
            ? '¡Repaso completado! No quedan errores pendientes.'
            : 'No hay preguntas posibles con esta configuración (por ejemplo, la marca no publica CM). Cambia la marca, categoría o modo.'}
        </Callout>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-dark" disabled={store.mistakes.length === 0} onClick={startReview}>
          <RotateCcw size={16} /> Repasar errores ({store.mistakes.length})
        </button>
        <button type="button" className="btn btn-ghost" onClick={restart}>
          <Shuffle size={16} /> Nueva sesión
        </button>
      </div>

      {store.sessions.length > 0 && (
        <section className="card p-4">
          <h2 className="section-title mb-2">Historial de progreso</h2>
          <ul className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
            {store.sessions.slice(0, 10).map((s) => {
              const p = s.total ? Math.round((s.correct / s.total) * 100) : 0;
              return (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{s.label}</div>
                    <div className="text-xs text-zinc-500">{new Date(s.startedAt).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' })}</div>
                  </div>
                  <div className="tabular shrink-0 text-right">
                    <div className="font-black">
                      {s.correct}/{s.total}
                    </div>
                    <div className={cx('text-xs font-semibold', p >= 80 ? 'text-ok' : p >= 50 ? 'text-amber-600' : 'text-red-600')}>{p}%</div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
