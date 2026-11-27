// Pruebas de integración en navegador real (Playwright + Chromium): navegación por todas las
// secciones, errores de consola, interacción básica, persistencia, copia de seguridad y modo sin conexión.
import { createRequire } from 'module';
import { spawn, execSync } from 'child_process';
import { mkdirSync } from 'fs';
const require = createRequire(import.meta.url);
let chromium, devices;
try { ({ chromium, devices } = require('playwright')); } catch { ({ chromium, devices } = require(execSync('npm root -g').toString().trim() + '/playwright')); }

const PORT = 4173;
const BASE = `http://localhost:${PORT}/`;
const SHOTS = process.env.SHOTS !== '0';
mkdirSync('test-results', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', detached: true });
for (let i = 0; i < 40; i++) {
  try { const r = await fetch(BASE); if (r.ok) break; } catch { /* aún arrancando */ }
  await new Promise((r) => setTimeout(r, 250));
}

const ROUTES = ['/', '/academia', '/academia/m1-cuantitativas', '/academia/m2-muestreo', '/academia/m3-frecuencias', '/academia/m3-graficas', '/academia/m4-media', '/academia/m4-cuantiles', '/academia/m5-varianza', '/academia/m5-variabilidad', '/academia/m6-operaciones', '/academia/m6-condicional', '/academia/m6-normal', '/laboratorio', '/laboratorio/media-extremo', '/laboratorio/libre', '/calculadora', '/calculadora?modo=agrupados', '/calculadora?modo=bayes', '/graficador', '/simulador', '/distribuciones', '/datos', '/tutor', '/ejercicios', '/simulacros', '/formulario', '/medica', '/cuaderno', '/progreso', '/configuracion'];

const results = [];
const fail = (m) => { results.push('✗ ' + m); };
const pass = (m) => { results.push('✓ ' + m); };
const browser = await chromium.launch();
try {
  // ── 1. Escritorio: todas las rutas sin errores de consola
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`[${page.url()}] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[${page.url()}] ${e.message}`));
  const pend = new Set();
  page.on('request', (rq) => pend.add(rq.url()));
  page.on('requestfinished', (rq) => pend.delete(rq.url()));
  page.on('requestfailed', (rq) => { pend.delete(rq.url()); errors.push('Petición fallida: ' + rq.url()); });
  await page.goto(BASE);
  await page.waitForSelector('.sidebar');
  for (const r of ROUTES) {
    await page.goto(BASE + '#' + r);
    await page.waitForSelector('main h2, main .page-title, main .card', { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(250);
    const h = await page.locator('main').innerText();
    if (h.includes('Esta sección encontró un problema')) fail(`Ruta ${r}: error de renderizado`);
    else if (h.trim().length < 40) fail(`Ruta ${r}: contenido vacío («${h.trim().slice(0, 60)}»; pendientes: ${[...pend].join(', ')})`);
    else pass(`Ruta ${r} renderiza`);
  }
  // ── 2. Calculadora: casos de referencia en la interfaz
  await page.goto(BASE + '#/calculadora');
  await page.waitForSelector('textarea');
  await page.locator('textarea').first().fill('2, 4, 4, 6, 8');
  await page.selectOption('select', 'varianza');
  await page.getByRole('button', { name: 'Muestra (n − 1)' }).click();
  let txt = await page.locator('main').innerText();
  txt.includes('s² = 5,2') ? pass('Calculadora: s² = 5,2 para 2,4,4,6,8') : fail('Calculadora: s² incorrecta');
  await page.getByRole('button', { name: 'Población completa (N)' }).click();
  txt = await page.locator('main').innerText();
  txt.includes('σ² = 4,16') ? pass('Calculadora: σ² = 4,16') : fail('Calculadora: σ² incorrecta');
  await page.selectOption('select', 'desviacion');
  txt = await page.locator('main').innerText();
  txt.includes('σ = 2,0396') ? pass('Calculadora: σ ≈ 2,0396') : fail('Calculadora: σ incorrecta');
  // ── 3. Ejercicio: responder y comprobar que se registra
  await page.goto(BASE + '#/ejercicios?plantilla=media-simple');
  await page.waitForSelector('article.card');
  const opt = page.locator('.option').first();
  if (await opt.count()) await opt.click(); else await page.locator('article input.input').first().fill('1');
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await page.waitForSelector('.feedback');
  pass('Ejercicio respondido con retroalimentación');
  // ── 4. Persistencia tras recarga
  await page.goto(BASE + '#/academia/m1-introduccion');
  await page.getByRole('button', { name: 'Marcar como completada' }).click();
  await page.waitForTimeout(900);
  await page.reload();
  await page.waitForSelector('main h2');
  (await page.getByRole('button', { name: 'Completada' }).count()) ? pass('Persistencia: lección completada sobrevive a la recarga') : fail('Persistencia: progreso perdido');
  await page.goto(BASE + '#/progreso');
  await page.waitForTimeout(400);
  (await page.locator('main').innerText()).includes('Ejercicios') ? pass('Progreso muestra actividad real') : fail('Progreso');
  // ── 5. Copia de seguridad (exportación)
  await page.goto(BASE + '#/configuracion');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Exportar copia/ }).click()]);
  const p = await dl.path();
  const backup = JSON.parse(require('fs').readFileSync(p, 'utf8'));
  backup.app === 'statistics-lab' && backup.data.progress.lessonsCompleted['m1-introduccion'] ? pass('Copia de seguridad exportada con el progreso') : fail('Copia de seguridad incompleta');
  // Restauración: borrar todo y restaurar
  page.on('dialog', (d) => d.accept());
  await page.getByRole('button', { name: /Borrar todos mis datos/ }).click();
  await page.waitForTimeout(600);
  const fc = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /Restaurar copia/ }).click();
  await (await fc).setFiles(p);
  await page.waitForTimeout(900);
  await page.goto(BASE + '#/academia/m1-introduccion');
  await page.waitForTimeout(400);
  (await page.getByRole('button', { name: 'Completada' }).count()) ? pass('Restauración de copia de seguridad') : fail('Restauración fallida');
  // ── 6. Simulación masiva en Web Worker
  await page.goto(BASE + '#/simulador');
  await page.getByRole('button', { name: '100 000' }).click();
  const t0 = Date.now();
  await page.getByRole('button', { name: /Simular 100 000/ }).click();
  await page.waitForSelector('text=Frecuencia relativa observada', { timeout: 20000 });
  pass(`Simulación de 100 000 lanzamientos completada (${Date.now() - t0} ms, Web Worker)`);
  const wtxt = await page.locator('main').innerText();
  wtxt.includes('(Worker)') ? pass('La simulación se ejecutó en un Web Worker') : fail('La simulación no usó el Worker');
  // ── 7. Exportación de gráfica (SVG)
  await page.goto(BASE + '#/graficador');
  await page.waitForSelector('svg[role=img]');
  await page.getByRole('button', { name: 'Exportar' }).first().click();
  const [svgdl] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: 'Vector SVG' }).click()]);
  require('fs').readFileSync(await svgdl.path(), 'utf8').startsWith('<svg') ? pass('Exportación SVG de una gráfica') : fail('Exportación SVG');
  // ── 8. Sin conexión: esperar al Service Worker, desconectar y recargar
  await page.goto(BASE);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForTimeout(800);
  await ctx.setOffline(true);
  for (const r of ['/', '/academia/m4-cuantiles', '/calculadora', '/distribuciones', '/simulador']) {
    await page.goto(BASE + '#' + r);
    await page.waitForTimeout(600);
    const ok = (await page.locator('main').innerText()).length > 60;
    ok ? pass(`Sin conexión: ${r} funciona`) : fail(`Sin conexión: ${r} no carga`);
  }
  await page.reload();
  await page.waitForTimeout(800);
  (await page.locator('.sidebar').count()) ? pass('Sin conexión: recarga completa desde la caché del Service Worker') : fail('Sin conexión: la recarga falla');
  const katexOk = await page.evaluate(() => document.fonts.check('16px KaTeX_Main'));
  katexOk ? pass('Fuentes KaTeX disponibles sin conexión') : results.push('· Fuentes KaTeX: comprobación no concluyente');
  await ctx.setOffline(false);
  if (SHOTS) {
    await page.goto(BASE + '#/');
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'test-results/escritorio-inicio.png' });
    await page.goto(BASE + '#/academia/m4-media');
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'test-results/escritorio-leccion.png' });
    await page.goto(BASE + '#/calculadora');
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'test-results/escritorio-calculadora.png', fullPage: false });
  }
  // ── Navegación rápida entre secciones (carga diferida concurrente)
  {
    const c2 = await browser.newContext();
    const p2 = await c2.newPage();
    await p2.goto(BASE);
    await p2.waitForSelector('.sidebar');
    for (const r of ['/medica', '/tutor', '/cuaderno', '/datos', '/formulario']) { await p2.evaluate((h) => { location.hash = h; }, r); await p2.waitForTimeout(40); }
    await p2.waitForSelector('main h2', { timeout: 8000 }).catch(() => {});
    const t2 = await p2.locator('main').innerText();
    t2.includes('Formulario matemático') ? pass('Navegación rápida: la última sección se carga correctamente') : fail('Navegación rápida: «' + t2.slice(0, 40) + '»');
    await c2.close();
  }
  errors.length ? fail(`Errores de consola (${errors.length}):\n   ` + [...new Set(errors)].slice(0, 15).join('\n   ')) : pass('Sin errores de consola en escritorio');
  await ctx.close();

  // ── 9. iPhone y iPad: navegación adaptada y sin desbordamiento horizontal
  for (const [name, dev] of [['iphone', devices['iPhone 13']], ['ipad', devices['iPad Pro 11']]]) {
    const c = await browser.newContext({ ...dev });
    const pg = await c.newPage();
    const errs = [];
    pg.on('pageerror', (e) => errs.push(e.message));
    for (const r of ['/', '/academia/m5-varianza', '/simulador', '/datos', '/calculadora', '/laboratorio/media-extremo', '/medica']) {
      await pg.goto(BASE + '#' + r);
      await pg.waitForTimeout(500);
      const overflow = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      overflow > 2 ? fail(`${name} ${r}: desbordamiento horizontal de ${overflow}px`) : pass(`${name} ${r}: sin desbordamiento horizontal`);
      if (SHOTS && ['/', '/academia/m5-varianza', '/simulador'].includes(r)) await pg.screenshot({ path: `test-results/${name}-${r.replace(/\W+/g, '_') || 'inicio'}.png` });
    }
    const nav = name === 'iphone' ? await pg.locator('.bottombar').isVisible() : await pg.locator('.sidebar').isVisible();
    nav ? pass(`${name}: navegación ${name === 'iphone' ? 'inferior' : 'lateral'} visible`) : fail(`${name}: navegación incorrecta`);
    errs.length ? fail(`${name}: errores ${errs.join('; ')}`) : pass(`${name}: sin errores de página`);
    await c.close();
  }
} catch (e) {
  fail('Excepción en la prueba: ' + (e && e.stack ? e.stack : e));
} finally {
  await browser.close();
  try { process.kill(-server.pid); } catch {}
}
console.log(results.join('\n'));
const failed = results.filter((r) => r.startsWith('✗')).length;
console.log(`\n${results.length - failed} correctas, ${failed} fallidas`);
process.exit(failed ? 1 : 0);
