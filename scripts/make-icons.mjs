// Genera los iconos PNG a partir de los SVG (se ejecuta una vez; los PNG se incluyen en public/).
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
import { readFileSync } from 'fs';
const browser = await chromium.launch();
const page = await browser.newPage();
const jobs = [['icon.svg', 'icon-192.png', 192], ['icon.svg', 'icon-512.png', 512], ['maskable.svg', 'maskable-512.png', 512], ['icon.svg', 'apple-touch-icon.png', 180]];
for (const [src, out, size] of jobs) {
  const svg = readFileSync(`public/icons/${src}`, 'utf8');
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: `public/icons/${out}`, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
}
await browser.close();
console.log('Iconos generados');
