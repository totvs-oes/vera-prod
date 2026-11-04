import { useReducer, useCallback } from 'react';

// Estado com histórico (desfazer/refazer). `set` grava um passo por padrão; passe record=false para
// atualizações contínuas (ex.: arrastar) e chame `checkpoint()` uma vez no início da interação para
// agrupar tudo num único passo. `reset` zera o histórico (ao abrir outro documento).

type Updater<T> = T | ((prev: T) => T);
interface Hist<T> { past: T[]; present: T; future: T[] }
type Action<T> =
  | { t: 'set'; v: Updater<T>; rec: boolean }
  | { t: 'checkpoint' }
  | { t: 'undo' }
  | { t: 'redo' }
  | { t: 'reset'; v: T };

const LIMIT = 100;

function reducer<T>(s: Hist<T>, a: Action<T>): Hist<T> {
  switch (a.t) {
    case 'set': {
      const v = typeof a.v === 'function' ? (a.v as (p: T) => T)(s.present) : a.v;
      if (v === s.present) return s;
      if (!a.rec) return { ...s, present: v };
      return { past: [...s.past, s.present].slice(-LIMIT), present: v, future: [] };
    }
    case 'checkpoint':
      return { past: [...s.past, s.present].slice(-LIMIT), present: s.present, future: [] };
    case 'undo': {
      if (s.past.length === 0) return s;
      const prev = s.past[s.past.length - 1];
      return { past: s.past.slice(0, -1), present: prev, future: [s.present, ...s.future] };
    }
    case 'redo': {
      if (s.future.length === 0) return s;
      const next = s.future[0];
      return { past: [...s.past, s.present], present: next, future: s.future.slice(1) };
    }
    case 'reset':
      return { past: [], present: a.v, future: [] };
  }
}

export function useHistoryState<T>(initial: T) {
  const [s, dispatch] = useReducer(reducer<T>, { past: [], present: initial, future: [] });
  const set = useCallback((next: Updater<T>, record = true) => dispatch({ t: 'set', v: next, rec: record }), []);
  const checkpoint = useCallback(() => dispatch({ t: 'checkpoint' }), []);
  const undo = useCallback(() => dispatch({ t: 'undo' }), []);
  const redo = useCallback(() => dispatch({ t: 'redo' }), []);
  const reset = useCallback((value: T) => dispatch({ t: 'reset', v: value }), []);
  return { state: s.present, set, checkpoint, undo, redo, reset, canUndo: s.past.length > 0, canRedo: s.future.length > 0 };
}
