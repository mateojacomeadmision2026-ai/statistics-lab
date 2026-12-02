/**
 * Estado persistente de la aplicación. Cada sección de nivel superior se guarda
 * como una entrada independiente en IndexedDB (escritura diferida y agrupada).
 * Incluye versión de esquema, migraciones, copia de seguridad y restauración.
 */
import { useSyncExternalStore } from 'react';
import { idbGetAll, idbSetMany, idbClear, getBackend } from './idb';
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
    if (bv && typeof bv === 'object' && !Array.isArray(bv) && s[k] !== null && typeof s[k] === 'object' && !Array.isArray(s[k]))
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
export type SaveStatus = 'guardando' | 'guardado' | 'temporal' | 'error';
let saveStatus: SaveStatus = 'guardado';
const saveListeners = new Set<(status: SaveStatus) => void>();
let writes = Promise.resolve();

export function onSaveStatus(fn: (status: SaveStatus) => void) {
  saveListeners.add(fn);
  fn(saveStatus);
  return () => { saveListeners.delete(fn); };
}

function reportSaveStatus(status: SaveStatus) {
  saveStatus = status;
  saveListeners.forEach((fn) => fn(status));
}

function enqueueWrite(write: () => Promise<void>): Promise<void> {
  const next = writes.then(write);
  writes = next.catch(() => {});
  return next;
}

function cancelSaveTimer() {
  if (timer !== null) clearTimeout(timer);
  timer = null;
}

function scheduleSave() {
  cancelSaveTimer();
  reportSaveStatus('guardando');
  timer = setTimeout(() => { void flush().catch(() => {}); }, 350);
}

function reportSaved() {
  if (dirty.size === 0) reportSaveStatus(getBackend() === 'memoria' ? 'temporal' : 'guardado');
}

export function flush(): Promise<void> {
  cancelSaveTimer();
  return enqueueWrite(async () => {
    if (dirty.size === 0) return;
    reportSaveStatus('guardando');
    const keys = [...dirty];
    dirty.clear();
    try {
      await idbSetMany(keys.map((key) => [key, state[key]]));
    } catch (error) {
      keys.forEach((key) => dirty.add(key));
      reportSaveStatus('error');
      throw error;
    }
    reportSaved();
  });
}

export async function loadState(): Promise<AppState> {
  const raw = await idbGetAll();
  state = Object.keys(raw).length ? migrate(raw) : initialState();
  loaded = true;
  reportSaved();
  listeners.forEach((l) => l());
  return state;
}

export const isLoaded = () => loaded;
export const getState = () => state;

export function setState(updater: (s: AppState) => Partial<AppState>) {
  const patch = updater(state);
  const keys = Object.keys(patch) as Key[];
  if (keys.length === 0) return;
  state = { ...state, ...patch };
  for (const key of keys) dirty.add(key);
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

type ValueCheck = (value: unknown) => boolean;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const isText: ValueCheck = (value) => typeof value === 'string';
const isNumber: ValueCheck = (value) => typeof value === 'number' && Number.isFinite(value);
const isBoolean: ValueCheck = (value) => typeof value === 'boolean';
const arrayOf = (check: ValueCheck): ValueCheck => (value) => Array.isArray(value) && value.every(check);
const recordOf = (check: ValueCheck): ValueCheck => (value) => isRecord(value) && Object.values(value).every(check);
const fields = (checks: Record<string, ValueCheck>): ValueCheck => (value) =>
  isRecord(value) && Object.entries(checks).every(([key, check]) => check(value[key]));
const optional = (check: ValueCheck): ValueCheck => (value) => value === undefined || check(value);
const nullable = (check: ValueCheck): ValueCheck => (value) => value === null || check(value);
const oneOf = (...values: string[]): ValueCheck => (value) => typeof value === 'string' && values.includes(value);

const examItem = fields({ id: isText, topic: isText, module: isNumber, correct: isBoolean, timeMs: isNumber, chosen: nullable(isText), answer: isText });
const validBackupState = fields({
  settings: fields({
    theme: oneOf('auto', 'claro', 'oscuro'), accent: isText, textScale: isNumber,
    reduceMotion: oneOf('auto', 'si', 'no'), palette: oneOf('estandar', 'daltonismo', 'alto-contraste'),
    digits: (value) => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 10,
    quantileMethod: (value) => typeof value === 'string' && /^tipo[1-9]$/.test(value),
    dailyGoal: isNumber, showExtensions: isBoolean,
  }),
  progress: fields({
    lessonsCompleted: recordOf(isNumber), lessonsVisited: recordOf(isNumber),
    attempts: arrayOf(fields({
      id: isText, topic: isText, module: isNumber, correct: isBoolean, ts: isNumber, timeMs: isNumber,
      errorTag: optional(isText), source: oneOf('banco', 'simulacro', 'diagnostico', 'leccion'), level: optional(isNumber),
    })),
    exams: arrayOf(fields({
      id: isText, ts: isNumber, mode: oneOf('examen', 'practica'), modules: arrayOf(isNumber), level: isNumber,
      total: isNumber, correct: isNumber, score1000: isNumber, durationMs: isNumber, items: arrayOf(examItem),
    })),
    errorLog: arrayOf(fields({ tag: isText, ts: isNumber, context: isText })),
    diagnostic: nullable(fields({ ts: isNumber, byModule: recordOf(fields({ correct: isNumber, total: isNumber })) })),
    experimentsDone: recordOf(isNumber),
  }),
  notes: recordOf(fields({ id: isText, lessonId: optional(isText), title: isText, body: isText, updated: isNumber, created: isNumber })),
  flashcards: recordOf(fields({
    id: isText, front: isText, back: isText, lessonId: optional(isText), ef: isNumber, interval: isNumber,
    reps: isNumber, due: isNumber, lapses: isNumber, created: isNumber,
  })),
  favorites: fields({ formulas: arrayOf(isText), lessons: arrayOf(isText), glossary: arrayOf(isText) }),
  bookmarks: arrayOf(fields({ id: isText, label: isText, route: isText, ts: isNumber })),
  datasets: recordOf(fields({ id: isText, name: isText, columns: arrayOf(isText), rows: arrayOf(arrayOf(nullable(isText))), updated: isNumber })),
  experiments: arrayOf(fields({
    id: isText, experiment: isText, title: isText, seed: isText, params: isRecord,
    prediction: isText, conclusion: isText, ts: isNumber,
  })),
  calendar: recordOf(arrayOf(fields({ text: isText, done: isBoolean }))),
});

export function validateBackup(text: string): { ok: true; data: AppState } | { ok: false; reason: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'El archivo no es JSON válido.' };
  }
  if (!isRecord(parsed) || parsed.app !== 'statistics-lab' || !isRecord(parsed.data))
    return { ok: false, reason: 'El archivo no es una copia de seguridad de Statistics Lab.' };
  const raw = parsed.data;
  const version = raw.schemaVersion;
  if (typeof version === 'number' && version > SCHEMA_VERSION)
    return { ok: false, reason: 'La copia procede de una versión más reciente de la aplicación.' };
  const invalid = { ok: false as const, reason: 'La copia contiene datos incompletos o de un tipo incorrecto.' };
  if (version !== undefined && version !== 1 && version !== SCHEMA_VERSION) return invalid;
  if (['settings', 'progress', 'favorites'].some((key) => key in raw && !isRecord(raw[key]))) return invalid;
  const data = migrate(raw);
  return validBackupState(data) ? { ok: true, data } : invalid;
}

function replaceState(data: AppState, persist: () => Promise<void>): Promise<void> {
  cancelSaveTimer();
  return enqueueWrite(async () => {
    const previous = state;
    const previousStatus = saveStatus;
    reportSaveStatus('guardando');
    try {
      await persist();
    } catch (error) {
      if (dirty.size > 0) scheduleSave();
      else reportSaveStatus(previousStatus);
      throw error;
    }
    const concurrentChanges = KEYS.filter((key) => dirty.has(key) && state[key] !== previous[key]);
    state = { ...data, ...Object.fromEntries(concurrentChanges.map((key) => [key, state[key]])) };
    dirty.clear();
    concurrentChanges.forEach((key) => dirty.add(key));
    listeners.forEach((listener) => listener());
    reportSaved();
  });
}

export function restoreBackup(data: AppState): Promise<void> {
  return replaceState(data, () => idbSetMany(KEYS.map((key) => [key, data[key]])));
}

export function resetAll(): Promise<void> {
  return replaceState(initialState(), idbClear);
}

// Guardado inmediato al ocultar la página (cierre de pestaña o cambio de aplicación en iPad).
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && dirty.size) void flush().catch(() => {});
  });
}
