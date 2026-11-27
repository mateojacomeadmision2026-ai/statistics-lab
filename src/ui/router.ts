/** Enrutador por hash: funciona sin servidor, desde un archivo local y sin conexión. */
import { useSyncExternalStore } from 'react';

export interface Route {
  path: string;
  segments: string[];
  query: URLSearchParams;
  hash: string;
}

function parse(): Route {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [pathAndQuery, hash = ''] = raw.split('#');
  const [path, qs = ''] = pathAndQuery.split('?');
  const clean = '/' + path.split('/').filter(Boolean).join('/');
  return { path: clean, segments: clean.split('/').filter(Boolean), query: new URLSearchParams(qs), hash };
}

let current = typeof location !== 'undefined' ? parse() : { path: '/', segments: [], query: new URLSearchParams(), hash: '' };
const subs = new Set<() => void>();
if (typeof window !== 'undefined')
  window.addEventListener('hashchange', () => {
    const next = parse();
    // Solo se notifica si la ruta cambió de verdad (evita renderizados innecesarios, p. ej. «» → «#/»).
    if (next.path === current.path && next.query.toString() === current.query.toString() && next.hash === current.hash) return;
    current = next;
    subs.forEach((s) => s());
  });

export function useRoute(): Route {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => current,
  );
}

export function navigate(to: string, replace = false) {
  const h = '#' + (to.startsWith('/') ? to : '/' + to);
  if (replace) history.replaceState(null, '', h);
  else location.hash = h;
  if (replace) {
    current = parse();
    subs.forEach((s) => s());
  }
}

export const href = (to: string) => '#' + (to.startsWith('/') ? to : '/' + to);
