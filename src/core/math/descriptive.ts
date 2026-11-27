/**
 * Motor de estadística descriptiva para datos no agrupados.
 * Todas las funciones son puras. Las sumas utilizan el algoritmo de Neumaier
 * (suma compensada) y la varianza el algoritmo de Welford, ambos numéricamente estables.
 */
import { Res, ok, fail } from './result';

export function isFiniteNumber(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x);
}

/** Suma compensada de Neumaier: reduce la pérdida de precisión por cancelación. */
export function sum(xs: readonly number[]): number {
  let s = 0;
  let c = 0;
  for (const x of xs) {
    const t = s + x;
    if (Math.abs(s) >= Math.abs(x)) c += s - t + x;
    else c += x - t + s;
    s = t;
  }
  return s + c;
}

export function sorted(xs: readonly number[]): number[] {
  return [...xs].sort((a, b) => a - b);
}

function requireData(xs: readonly number[], min = 1): string | null {
  if (xs.length < min) {
    if (xs.length === 0) return 'El conjunto de datos está vacío: la operación no está definida.';
    return `Se necesitan al menos ${min} datos; hay ${xs.length}.`;
  }
  for (const x of xs) if (!isFiniteNumber(x)) return 'Hay valores no numéricos o infinitos en los datos.';
  return null;
}

export function mean(xs: readonly number[]): Res {
  const e = requireData(xs);
  if (e) return fail(e);
  return ok(sum(xs) / xs.length);
}

/** Media ponderada Σ wᵢxᵢ / Σ wᵢ. Los pesos deben ser no negativos y no todos nulos. */
export function weightedMean(xs: readonly number[], ws: readonly number[]): Res {
  if (xs.length !== ws.length) return fail('El número de valores y de pesos no coincide.');
  const e = requireData(xs);
  if (e) return fail(e);
  if (ws.some((w) => !isFiniteNumber(w) || w < 0)) return fail('Los pesos deben ser números no negativos.');
  const W = sum(ws);
  if (W === 0) return fail('La suma de los pesos es 0: la media ponderada no está definida.');
  return ok(sum(xs.map((x, i) => x * ws[i])) / W);
}

export function median(xs: readonly number[]): Res {
  const e = requireData(xs);
  if (e) return fail(e);
  const s = sorted(xs);
  const n = s.length;
  const m = Math.floor(n / 2);
  return ok(n % 2 === 1 ? s[m] : (s[m - 1] + s[m]) / 2);
}

export interface ModeResult {
  modes: number[];
  frequency: number;
  /** 'sin-moda' cuando todos los valores tienen la misma frecuencia (convención adoptada). */
  kind: 'unimodal' | 'bimodal' | 'multimodal' | 'sin-moda';
}

/**
 * Moda. Convención adoptada en la aplicación: si todos los valores distintos aparecen
 * con la misma frecuencia (y hay más de un valor distinto), el conjunto se considera "sin moda".
 * Un conjunto con un único valor distinto (p. ej., 5, 5, 5) tiene moda 5.
 */
export function mode(xs: readonly number[]): Res<ModeResult> {
  const e = requireData(xs);
  if (e) return fail(e);
  const counts = new Map<number, number>();
  for (const x of xs) counts.set(x, (counts.get(x) ?? 0) + 1);
  let max = 0;
  for (const c of counts.values()) max = Math.max(max, c);
  const modes = [...counts.entries()].filter(([, c]) => c === max).map(([v]) => v).sort((a, b) => a - b);
  if (counts.size > 1 && modes.length === counts.size) return ok({ modes: [], frequency: max, kind: 'sin-moda' });
  const kind = modes.length === 1 ? 'unimodal' : modes.length === 2 ? 'bimodal' : 'multimodal';
  return ok({ modes, frequency: max, kind });
}

/** Moda para datos cualitativos (categorías). */
export function categoricalMode(xs: readonly string[]): { modes: string[]; frequency: number; kind: ModeResult['kind'] } | null {
  if (!xs.length) return null;
  const counts = new Map<string, number>();
  for (const x of xs) counts.set(x, (counts.get(x) ?? 0) + 1);
  const max = Math.max(...counts.values());
  const modes = [...counts.entries()].filter(([, c]) => c === max).map(([v]) => v);
  if (counts.size > 1 && modes.length === counts.size) return { modes: [], frequency: max, kind: 'sin-moda' };
  return { modes, frequency: max, kind: modes.length === 1 ? 'unimodal' : modes.length === 2 ? 'bimodal' : 'multimodal' };
}

export function min(xs: readonly number[]): Res {
  const e = requireData(xs);
  if (e) return fail(e);
  let m = Infinity;
  for (const x of xs) if (x < m) m = x;
  return ok(m);
}
export function max(xs: readonly number[]): Res {
  const e = requireData(xs);
  if (e) return fail(e);
  let m = -Infinity;
  for (const x of xs) if (x > m) m = x;
  return ok(m);
}

export function range(xs: readonly number[]): Res {
  const e = requireData(xs);
  if (e) return fail(e);
  return ok((max(xs) as { value: number }).value - (min(xs) as { value: number }).value);
}

/** Suma de cuadrados de las desviaciones (algoritmo de Welford). */
function welford(xs: readonly number[]): { n: number; mean: number; m2: number } {
  let n = 0;
  let mu = 0;
  let m2 = 0;
  for (const x of xs) {
    n++;
    const d = x - mu;
    mu += d / n;
    m2 += d * (x - mu);
  }
  return { n, mean: mu, m2: Math.max(0, m2) };
}

export type VarKind = 'poblacional' | 'muestral';

/** Varianza poblacional σ² = Σ(x−μ)²/N  o muestral s² = Σ(x−x̄)²/(n−1). */
export function variance(xs: readonly number[], kind: VarKind): Res {
  const e = requireData(xs, kind === 'muestral' ? 2 : 1);
  if (e)
    return fail(
      kind === 'muestral' && xs.length === 1
        ? 'La varianza muestral requiere n ≥ 2: con un solo dato, n − 1 = 0 y la división no está definida.'
        : e,
    );
  const { n, m2 } = welford(xs);
  // Se recalcula con dos pasadas compensadas para máxima precisión.
  const mu = sum(xs) / n;
  const ss = sum(xs.map((x) => (x - mu) * (x - mu)));
  const value = Math.max(0, Number.isFinite(ss) ? ss : m2) / (kind === 'poblacional' ? n : n - 1);
  return ok(value);
}

export function sd(xs: readonly number[], kind: VarKind): Res {
  const v = variance(xs, kind);
  return v.ok ? ok(Math.sqrt(v.value)) : v;
}

/** Desviación absoluta media respecto a la media: Σ|x − x̄| / n. */
export function meanAbsoluteDeviation(xs: readonly number[]): Res {
  const m = mean(xs);
  if (!m.ok) return m;
  return ok(sum(xs.map((x) => Math.abs(x - m.value))) / xs.length);
}

/** Coeficiente de variación CV = s / |x̄|, con advertencias de interpretación. */
export function coefficientOfVariation(xs: readonly number[], kind: VarKind): Res {
  const m = mean(xs);
  if (!m.ok) return m;
  const s = sd(xs, kind);
  if (!s.ok) return s;
  if (m.value === 0) return fail('La media es 0: el coeficiente de variación no está definido (división por cero).');
  const warnings: string[] = [];
  if (Math.abs(m.value) < 1e-6 * Math.max(1, s.value) || Math.abs(m.value) < s.value * 0.1)
    warnings.push('La media es cercana a 0: el CV se vuelve muy grande e inestable; interprétalo con cautela.');
  if (xs.some((x) => x < 0))
    warnings.push(
      'Hay valores negativos: el CV solo es interpretable en variables de razón (con cero absoluto y valores positivos), no en escalas de intervalo como °C.',
    );
  return ok(s.value / Math.abs(m.value), warnings);
}

/** Media geométrica (todos los datos deben ser positivos). Se calcula en escala logarítmica. */
export function geometricMean(xs: readonly number[]): Res {
  const e = requireData(xs);
  if (e) return fail(e);
  if (xs.some((x) => x <= 0)) return fail('La media geométrica solo está definida aquí para datos estrictamente positivos.');
  return ok(Math.exp(sum(xs.map(Math.log)) / xs.length));
}

/** Media armónica n / Σ(1/x) (datos estrictamente positivos). */
export function harmonicMean(xs: readonly number[]): Res {
  const e = requireData(xs);
  if (e) return fail(e);
  if (xs.some((x) => x <= 0)) return fail('La media armónica requiere datos estrictamente positivos.');
  return ok(xs.length / sum(xs.map((x) => 1 / x)));
}

/** Media recortada: elimina floor(n·p) datos de cada extremo. p ∈ [0, 0.5). */
export function trimmedMean(xs: readonly number[], p: number): Res<{ value: number; removedEachSide: number }> {
  const e = requireData(xs);
  if (e) return fail(e);
  if (!(p >= 0 && p < 0.5)) return fail('La proporción de recorte debe estar en [0, 0,5).');
  const s = sorted(xs);
  const k = Math.floor(s.length * p + 1e-12);
  const kept = s.slice(k, s.length - k);
  if (!kept.length) return fail('El recorte elimina todos los datos.');
  return ok({ value: sum(kept) / kept.length, removedEachSide: k });
}

/** Puntuación Z de un valor: z = (x − media) / desviación estándar. */
export function zScore(x: number, xs: readonly number[], kind: VarKind): Res {
  const m = mean(xs);
  if (!m.ok) return m;
  const s = sd(xs, kind);
  if (!s.ok) return s;
  if (s.value === 0) return fail('La desviación estándar es 0 (datos constantes): la puntuación Z no está definida.');
  return ok((x - m.value) / s.value);
}

/**
 * Rango percentil de un valor x: porcentaje de datos menores que x más la mitad de los iguales.
 * PR = 100·(B + 0,5·E)/n  (convención de "punto medio").
 */
export function percentileRank(x: number, xs: readonly number[]): Res {
  const e = requireData(xs);
  if (e) return fail(e);
  let below = 0;
  let equal = 0;
  for (const v of xs) {
    if (v < x) below++;
    else if (v === x) equal++;
  }
  return ok((100 * (below + 0.5 * equal)) / xs.length);
}

/** Transformación lineal y = a + b·x. */
export function linearTransform(xs: readonly number[], a: number, b: number): number[] {
  return xs.map((x) => a + b * x);
}

/** Estimación de densidad por núcleo gaussiano con ancho de banda de Silverman. */
export function kde(xs: readonly number[], points: readonly number[], bandwidth?: number): Res<{ y: number[]; h: number }> {
  const e = requireData(xs, 2);
  if (e) return fail(e);
  const s = (sd(xs, 'muestral') as { ok: true; value: number }).value;
  const n = xs.length;
  const h = bandwidth ?? 1.06 * (s > 0 ? s : 1) * Math.pow(n, -1 / 5);
  if (!(h > 0)) return fail('Ancho de banda no válido.');
  const c = 1 / (n * h * Math.sqrt(2 * Math.PI));
  const y = points.map((p) => {
    let acc = 0;
    for (const x of xs) {
      const u = (p - x) / h;
      acc += Math.exp(-0.5 * u * u);
    }
    return acc * c;
  });
  return ok({ y, h });
}
