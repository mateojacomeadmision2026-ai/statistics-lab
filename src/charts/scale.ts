/** Escalas y marcas de eje "bonitas" (1, 2, 2,5, 5 × 10^k). */
export interface Linear {
  (v: number): number;
  domain: [number, number];
  range: [number, number];
  invert: (px: number) => number;
  ticks: (n?: number) => number[];
}

export function linear(domain: [number, number], range: [number, number]): Linear {
  let [d0, d1] = domain;
  if (d0 === d1) {
    d0 -= 1;
    d1 += 1;
  }
  const [r0, r1] = range;
  const k = (r1 - r0) / (d1 - d0);
  const f = ((v: number) => r0 + (v - d0) * k) as Linear;
  f.domain = [d0, d1];
  f.range = range;
  f.invert = (px) => d0 + (px - r0) / k;
  f.ticks = (n = 6) => niceTicks(d0, d1, n);
  return f;
}

export function niceStep(span: number, n: number): number {
  const raw = span / Math.max(1, n);
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const m = raw / p;
  const nice = m < 1.5 ? 1 : m < 2.25 ? 2 : m < 3.5 ? 2.5 : m < 7.5 ? 5 : 10;
  return nice * p;
}

export function niceTicks(a: number, b: number, n = 6): number[] {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return [];
  if (a > b) [a, b] = [b, a];
  if (a === b) return [a];
  const step = niceStep(b - a, n);
  const start = Math.ceil(a / step - 1e-9) * step;
  const out: number[] = [];
  for (let v = start; v <= b + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : Number(v.toPrecision(12)));
  return out;
}

export function niceDomain(a: number, b: number, n = 6, includeZero = false): [number, number] {
  if (includeZero) {
    a = Math.min(0, a);
    b = Math.max(0, b);
  }
  if (a === b) return [a - 1, b + 1];
  const step = niceStep(b - a, n);
  return [Math.floor(a / step + 1e-9) * step, Math.ceil(b / step - 1e-9) * step];
}

export function extent(xs: readonly number[]): [number, number] {
  let lo = Infinity, hi = -Infinity;
  for (const x of xs) {
    if (x < lo) lo = x;
    if (x > hi) hi = x;
  }
  return [lo, hi];
}

export const SERIES_COLORS = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)', 'var(--c7)', 'var(--c8)'];
export const color = (i: number) => SERIES_COLORS[i % SERIES_COLORS.length];
/** Patrones de trazo para no depender solo del color. */
export const DASHES = ['', '6 3', '2 3', '10 3 2 3', '4 4', '1 2'];
