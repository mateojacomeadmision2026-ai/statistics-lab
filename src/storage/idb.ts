/**
 * Capa mínima sobre IndexedDB (almacén clave-valor). Si IndexedDB no está disponible
 * (modo privado de algunos navegadores), se recurre a localStorage y, en último término, a memoria.
 */
const DB_NAME = 'statistics-lab';
const STORE = 'kv';
const VERSION = 1;

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

const memory = new Map<string, unknown>();

export type Backend = 'indexeddb' | 'localstorage' | 'memoria';
let backend: Backend = 'memoria';
export const getBackend = () => backend;

export async function idbGetAll(): Promise<Record<string, unknown>> {
  const db = await openDb();
  if (db) {
    backend = 'indexeddb';
    return new Promise((resolve) => {
      const out: Record<string, unknown> = {};
      const tx = db.transaction(STORE, 'readonly');
      const st = tx.objectStore(STORE);
      const req = st.openCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (c) {
          out[String(c.key)] = c.value;
          c.continue();
        } else resolve(out);
      };
      req.onerror = () => resolve(out);
    });
  }
  try {
    const out: Record<string, unknown> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (k.startsWith('sl:')) out[k.slice(3)] = JSON.parse(localStorage.getItem(k)!);
    }
    backend = 'localstorage';
    return out;
  } catch {
    backend = 'memoria';
    return Object.fromEntries(memory);
  }
}

export async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
    return;
  }
  try {
    localStorage.setItem('sl:' + key, JSON.stringify(value));
  } catch {
    memory.set(key, value);
  }
}

export async function idbClear(): Promise<void> {
  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('sl:')) localStorage.removeItem(k);
  } catch {
    /* sin almacenamiento */
  }
  memory.clear();
}

/** Solicita almacenamiento persistente (reduce el riesgo de que el sistema borre los datos). */
export async function requestPersistence(): Promise<boolean | null> {
  try {
    if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist();
  } catch {
    /* no soportado */
  }
  return null;
}
export async function isPersisted(): Promise<boolean | null> {
  try {
    if (navigator.storage && navigator.storage.persisted) return await navigator.storage.persisted();
  } catch {
    /* no soportado */
  }
  return null;
}
export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const e = await navigator.storage.estimate();
      return { usage: e.usage ?? 0, quota: e.quota ?? 0 };
    }
  } catch {
    /* no soportado */
  }
  return null;
}
