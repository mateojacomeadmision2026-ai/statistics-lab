/**
 * Capa mínima sobre IndexedDB (almacén clave-valor). Si IndexedDB no está disponible
 * (modo privado de algunos navegadores), se recurre a localStorage y, en último término, a memoria.
 */
const DB_NAME = 'statistics-lab';
const STORE = 'kv';
const VERSION = 1;
const SNAPSHOT = 'statistics-lab:snapshot';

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
    const data = readLocalStorage();
    backend = 'localstorage';
    return data;
  } catch {
    backend = 'memoria';
    return Object.fromEntries(memory);
  }
}

function readLocalStorage(): Record<string, unknown> {
  const snapshot = localStorage.getItem(SNAPSHOT);
  if (snapshot !== null) return JSON.parse(snapshot) as Record<string, unknown>;

  const out: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith('sl:')) out[key.slice(3)] = JSON.parse(localStorage.getItem(key)!);
  }
  return out;
}

async function writeTransaction(db: IDBDatabase, write: (store: IDBObjectStore) => void): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('Se canceló la escritura local.'));
    try {
      write(tx.objectStore(STORE));
    } catch (error) {
      tx.abort();
      reject(error);
    }
  });
}

export async function idbSetMany(entries: ReadonlyArray<readonly [string, unknown]>): Promise<void> {
  const db = await openDb();
  if (db) {
    await writeTransaction(db, (store) => {
      for (const [key, value] of entries) store.put(value, key);
    });
  } else if (backend === 'localstorage') {
    const previous = readLocalStorage();
    localStorage.setItem(SNAPSHOT, JSON.stringify({ ...previous, ...Object.fromEntries(entries) }));
  } else {
    for (const [key, value] of entries) memory.set(key, value);
  }
}

export async function idbClear(): Promise<void> {
  const db = await openDb();
  if (db) await writeTransaction(db, (store) => { store.clear(); });
  if (backend === 'localstorage') localStorage.setItem(SNAPSHOT, '{}');
  try {
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith('sl:') || (k === SNAPSHOT && backend !== 'localstorage')) localStorage.removeItem(k);
    }
  } catch {
    // Puede no haber acceso a localStorage cuando el almacén activo es IndexedDB o memoria.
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
