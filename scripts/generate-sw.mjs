// Genera dist/sw.js con la lista completa de recursos de la compilación (precaché) y una
// versión derivada del contenido: cada compilación distinta produce una caché distinta.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'fs';
import { join, relative } from 'path';
import { createHash } from 'crypto';

const DIST = 'dist';
const files = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else files.push(p);
  }
})(DIST);
const assets = files.map((f) => relative(DIST, f).split('\\').join('/')).filter((f) => f !== 'sw.js' && !f.endsWith('.map')).sort();
const hash = createHash('sha256');
for (const a of assets) hash.update(a).update(readFileSync(join(DIST, a)));
const version = hash.digest('hex').slice(0, 12);

const sw = `/* Statistics Lab — Service Worker generado automáticamente. Versión ${version}. */
const CACHE = 'statistics-lab-${version}';
const ASSETS = ${JSON.stringify(['./', ...assets.map((a) => './' + a)], null, 0)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)));
});

// La actualización es controlada: la nueva versión espera hasta que el usuario la acepta.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('statistics-lab-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(caches.match('./index.html', { ignoreSearch: true }).then((r) => r || fetch(req)));
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => cached || fetch(req).then((res) => {
      if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })),
  );
});
`;
writeFileSync(join(DIST, 'sw.js'), sw);
console.log(`sw.js generado: ${assets.length} recursos en precaché, versión ${version}`);
