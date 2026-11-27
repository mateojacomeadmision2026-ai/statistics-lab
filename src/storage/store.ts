/**
 * Estado persistente de la aplicación. Cada sección de nivel superior se guarda
 * como una entrada independiente en IndexedDB (escritura diferida y agrupada).
 * Incluye versión de esquema, migraciones, copia de seguridad y restauración.
 */
import { useSyncExternalStore } from 'react';
import { idbGetAll, idbSet, idbClear } from './idb';
import type { QuantileMethod } from '../core/math/quantiles';

export const SCHEMA_VERSION = 2;

export interface Settings {
  theme: 'auto' | 'claro' | 'oscuro';
  accent: string;
  textScale: number; // 0.85 – 1.4
  reduceMotion: 'auto' | 'si' | 'no';
  palette: 'estandar' | 'daltonismo' | 'alto-contraste';
  digits: number;
  quantileMethod: QuantileMethod;
  dailyGoal: number; // ejercicios por día
  showExtensions: boolean;
}

export interface Attempt {
  id: string; // id del ejercicio
  topic: string;
  module: number;
  correct: boolean;
  ts: number;
  timeMs: number;
  errorTag?: string;
  source: 'banco' | 'simulacro' | 'diagnostico' | 'leccion';
  level?: number;
}

export interface ExamRecord {
  id: string;
  ts: number;
  mode: 'examen' | 'practica';
  modules: number[];
  level: number;
  total: number;
  correct: number;
  score1000: number;
  durationMs: number;
  items: { id: string; topic: string; module: number; correct: boolean; timeMs: number; chosen: string | null; answer: string }[];
}

export interface Note {
  id: string;
  lessonId?: string;
  title: string;
  body: string;
  updated: number;
  created: number;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  lessonId?: string;
  ef: number; // factor de facilidad (SM-2)
  interval: number; // días
  reps: number;
  due: number; // timestamp
  lapses: number;
  created: number;
}

export interface SavedDataset {
  id: string;
  name: string;
  columns: string[];
  rows: (string | null)[][];
  updated: number;
}

export interface SavedExperiment {
  id: string;
  experiment: string;
  title: string;
  seed: string;
  params: Record<string, unknown>;
  prediction: string;
  conclusion: string;
  ts: number;
}

export interface Bookmark {
  id: string;
  label: string;
  route: string;
  ts: number;
}

export interface AppState {
  schemaVersion: number;
  settings: Settings;
  progress: {
    lessonsCompleted: Record<string, number>;
    lessonsVisited: Record<string, number>;
    attempts: Attempt[];
    exams: ExamRecord[];
    errorLog: { tag: string; ts: number; context: string }[];
    diagnostic: { ts: number; byModule: Record<number, { correct: number; total: number }> } | null;
    experimentsDone: Record<string, number>;
  };
  notes: Record<string, Note>;
  flashcards: Record<string, Flashcard>;
  favorites: { formulas: string[]; lessons: string[]; glossary: string[] };
  bookmarks: Bookmark[];
  datasets: Record<string, SavedDataset>;
  experiments: SavedExperiment[];
  calendar: Record<string, { text: string; done: boolean }[]>;
}

export const defaultSettings: Settings = {
  theme: 'auto',
  accent: '#0a84ff',
  textScale: 1,
  reduceMotion: 'auto',
  palette: 'estandar',
  digits: 4,
  quantileMethod: 'tipo7',
  dailyGoal: 10,
  showExtensions: true,
};

export function initialState(): AppState {
  return {
    schemaVersion: SCHEMA_VERSION,
    settings: { ...defaultSettings },
    progress: { lessonsCompleted: {}, lessonsVisited: {}, attempts: [], exams: [], errorLog: [], diagnostic: null, experimentsDone: {} },
    notes: {},
    flashcards: {},
    favorites: { formulas: [], lessons: [], glossary: [] },
    bookmarks: [],
    datasets: {},
    experiments: [],
    calendar: {},
  };
}

type Key = keyof AppState;
const KEYS: Key[] = ['schemaVersion', 'settings', 'progress', 'notes', 'flashcards', 'favorites', 'bookmarks', 'datasets', 'experiments', 'calendar'];

/** Migraciones de esquema: cada función transforma el estado de la versión v a v+1. */
const migrations: Record<number, (s: Record<string, unknown>) => Record<string, unknown>> = {
  1: (s) => {
    // v1 → v2: se añadió progress.experimentsDone y favorites.glossary.
    const p = (s.progress ?? {}) as Record<string, unknown>;
    p.experimentsDone = p.experimentsDone ?? {};
    const f = (s.favorites ?? {}) as Record<string, unknown>;
    f.glossary = f.glossary ?? [];
    return { ...s, progress: p, favorites: f, schemaVersion: 2 };
  },
};

export function migrate(raw: Record<string, unknown>): AppState {
  let s = { ...raw };
  let v = typeof s.schemaVersion === 'number' ? (s.schemaVersion as number) : SCHEMA_VERSION;
  while (v < SCHEMA_VERSION && migrations[v]) {
    s = migrations[v](s);
    v++;
  }
  const base = initialState();
  const merged = { ...base } as Record<string, unknown>;
  for (const k of KEYS) {
    if (s[k] === undefined) continue;
    const bv = (base as unknown as Record<string, unknown>)[k];
    if (bv && typeof bv === 'object' && !Array.isArray(bv) && typeof s[k] === 'object' && !Array.isArray(s[k]))
      merged[k] = { ...(bv as object), ...(s[k] as object) };
    else merged[k] = s[k];
  }
  merged.schemaVersion = SCHEMA_VERSION;
  return merged as unknown as AppState;
}

// ───────── Almacén reactivo ─────────
let state: AppState = initialState();
let loaded = false;
const listeners = new Set<() => void>();
const dirty = new Set<Key>();
let timer: ReturnType<typeof setTimeout> | null = null;
let saveListeners: ((status: 'guardando' | 'guardado') => void)[] = [];

export function onSaveStatus(fn: (s: 'guardando' | 'guardado') => void) {
  saveListeners.push(fn);
  return () => {
    saveListeners = saveListeners.filter((f) => f !== fn);
  };
}

function scheduleSave() {
  if (timer) clearTimeout(timer);
  saveListeners.forEach((f) => f('guardando'));
  timer = setTimeout(flush, 350);
}

export async function flush() {
  timer = null;
  const keys = [...dirty];
  dirty.clear();
  await Promise.all(keys.map((k) => idbSet(k, state[k])));
  saveListeners.forEach((f) => f('guardado'));
}

export async function loadState(): Promise<AppState> {
  const raw = await idbGetAll();
  state = Object.keys(raw).length ? migrate(raw) : initialState();
  loaded = true;
  listeners.forEach((l) => l());
  return state;
}

export const isLoaded = () => loaded;
export const getState = () => state;

export function setState(updater: (s: AppState) => Partial<AppState>) {
  const patch = updater(state);
  state = { ...state, ...patch };
  for (const k of Object.keys(patch) as Key[]) dirty.add(k);
  listeners.forEach((l) => l());
  scheduleSave();
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStore<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state), () => selector(state));
}

// ───────── Acciones comunes ─────────
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function updateSettings(p: Partial<Settings>) {
  setState((s) => ({ settings: { ...s.settings, ...p } }));
}

export function recordAttempt(a: Omit<Attempt, 'ts'> & { ts?: number }) {
  setState((s) => ({
    progress: {
      ...s.progress,
      attempts: [...s.progress.attempts, { ...a, ts: a.ts ?? Date.now() }].slice(-5000),
      errorLog: !a.correct && a.errorTag ? [...s.progress.errorLog, { tag: a.errorTag, ts: Date.now(), context: a.id }].slice(-2000) : s.progress.errorLog,
    },
  }));
}

export function logError(tag: string, context: string) {
  setState((s) => ({ progress: { ...s.progress, errorLog: [...s.progress.errorLog, { tag, ts: Date.now(), context }].slice(-2000) } }));
}

export function markLessonVisited(id: string) {
  setState((s) => (s.progress.lessonsVisited[id] ? {} : { progress: { ...s.progress, lessonsVisited: { ...s.progress.lessonsVisited, [id]: Date.now() } } }));
}
export function toggleLessonCompleted(id: string) {
  setState((s) => {
    const lc = { ...s.progress.lessonsCompleted };
    if (lc[id]) delete lc[id];
    else lc[id] = Date.now();
    return { progress: { ...s.progress, lessonsCompleted: lc } };
  });
}
export function markExperimentDone(id: string) {
  setState((s) => ({ progress: { ...s.progress, experimentsDone: { ...s.progress.experimentsDone, [id]: Date.now() } } }));
}

export function toggleFavorite(kind: 'formulas' | 'lessons' | 'glossary', id: string) {
  setState((s) => {
    const list = s.favorites[kind];
    return { favorites: { ...s.favorites, [kind]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] } };
  });
}

export function toggleBookmark(route: string, label: string) {
  setState((s) => {
    const ex = s.bookmarks.find((b) => b.route === route);
    return { bookmarks: ex ? s.bookmarks.filter((b) => b.route !== route) : [...s.bookmarks, { id: uid(), route, label, ts: Date.now() }] };
  });
}

// ───────── Copias de seguridad ─────────
export function exportBackup(): string {
  return JSON.stringify({ app: 'statistics-lab', exportedAt: new Date().toISOString(), data: state }, null, 2);
}

export function validateBackup(text: string): { ok: true; data: AppState } | { ok: false; reason: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'El archivo no es JSON válido.' };
  }
  const p = parsed as { app?: string; data?: Record<string, unknown> };
  if (!p || p.app !== 'statistics-lab' || !p.data || typeof p.data !== 'object') return { ok: false, reason: 'El archivo no es una copia de seguridad de Statistics Lab.' };
  if (typeof p.data.schemaVersion === 'number' && (p.data.schemaVersion as number) > SCHEMA_VERSION)
    return { ok: false, reason: 'La copia procede de una versión más reciente de la aplicación.' };
  return { ok: true, data: migrate(p.data) };
}

export async function restoreBackup(data: AppState) {
  state = data;
  KEYS.forEach((k) => dirty.add(k));
  listeners.forEach((l) => l());
  await flush();
}

export async function resetAll() {
  await idbClear();
  state = initialState();
  listeners.forEach((l) => l());
}

// Guardado inmediato al ocultar la página (cierre de pestaña o cambio de aplicación en iPad).
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && dirty.size) void flush();
  });
}
