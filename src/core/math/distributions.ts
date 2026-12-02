/**
 * Distribuciones de probabilidad: Bernoulli, binomial, uniforme discreta, uniforme continua,
 * normal y Poisson. Se distinguen función de masa (pmf, discretas), función de densidad (pdf,
 * continuas) y función de distribución acumulada (cdf).
 */

/** log Γ(x) por aproximación de Lanczos (g = 7, n = 9), error relativo ~1e-15. */
export function lgamma(x: number): number {
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
  x -= 1;
  let a = c[0];
  const t = x + 7.5;
  for (let i = 1; i < 9; i++) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

export function logChoose(n: number, k: number): number {
  return lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1);
}

/** Función de distribución de la normal estándar Φ(z). Serie de Marsaglia (2004), precisión ~1e-15. */
export function phi(z: number): number {
  if (z < -38) return 0;
  if (z > 38) return 1;
  if (z < -6) {
    // Cola: fracción continua para mayor precisión relativa.
    const x = -z;
    let f = 0;
    for (let k = 60; k >= 1; k--) f = k / (x + f);
    return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI) / (x + f);
  }
  let s = z;
  let t = 0;
  let b = z;
  const q = z * z;
  let i = 1;
  while (s !== t) s = (t = s) + (b *= q / (i += 2));
  return 0.5 + s * Math.exp(-0.5 * q - 0.91893853320467274178);
}

/** Inversa de Φ (algoritmo de Acklam con un paso de refinamiento de Halley). */
export function phiInv(p: number): number {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const pl = 0.02425;
  let x: number;
  if (p < pl) {
    const q = Math.sqrt(-2 * Math.log(p));
    x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  } else if (p <= 1 - pl) {
    const q = p - 0.5;
    const r = q * q;
    x = ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  } else {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  const e = phi(x) - p;
  const u = e * Math.sqrt(2 * Math.PI) * Math.exp((x * x) / 2);
  return x - u / (1 + (x * u) / 2);
}

export type DistId = 'bernoulli' | 'binomial' | 'uniforme-discreta' | 'uniforme-continua' | 'normal' | 'poisson';

export interface DistParams {
  p?: number;
  n?: number;
  a?: number;
  b?: number;
  mu?: number;
  sigma?: number;
  lambda?: number;
}

export interface Distribution {
  id: DistId;
  discrete: boolean;
  /** pmf (discretas) o pdf (continuas). */
  f: (x: number) => number;
  cdf: (x: number) => number;
  mean: number;
  variance: number;
  support: [number, number];
  /** Dominio de graficación razonable. */
  plotRange: [number, number];
  valid: true;
}

export type DistResult = Distribution | { valid: false; reason: string };

export function makeDistribution(id: DistId, P: DistParams): DistResult {
  switch (id) {
    case 'bernoulli': {
      const p = P.p ?? 0.5;
      if (!(p >= 0 && p <= 1)) return { valid: false, reason: 'p debe estar en [0, 1].' };
      return {
        id, discrete: true, valid: true,
        f: (x) => (x === 0 ? 1 - p : x === 1 ? p : 0),
        cdf: (x) => (x < 0 ? 0 : x < 1 ? 1 - p : 1),
        mean: p, variance: p * (1 - p), support: [0, 1], plotRange: [-0.5, 1.5],
      };
    }
    case 'binomial': {
      const n = P.n ?? 10;
      const p = P.p ?? 0.5;
      if (!Number.isInteger(n) || n < 1 || n > 2000) return { valid: false, reason: 'n debe ser un entero entre 1 y 2000.' };
      if (!(p >= 0 && p <= 1)) return { valid: false, reason: 'p debe estar en [0, 1].' };
      const pmf = (k: number) => {
        if (!Number.isInteger(k) || k < 0 || k > n) return 0;
        if (p === 0) return k === 0 ? 1 : 0;
        if (p === 1) return k === n ? 1 : 0;
        return Math.exp(logChoose(n, k) + k * Math.log(p) + (n - k) * Math.log1p(-p));
      };
      const cum: number[] = [];
      let acc = 0;
      for (let k = 0; k <= n; k++) cum.push((acc += pmf(k)));
      return {
        id, discrete: true, valid: true, f: pmf,
        cdf: (x) => (x < 0 ? 0 : x >= n ? 1 : Math.min(1, cum[Math.floor(x)])),
        mean: n * p, variance: n * p * (1 - p), support: [0, n], plotRange: [-0.5, n + 0.5],
      };
    }
    case 'uniforme-discreta': {
      const a = P.a ?? 1;
      const b = P.b ?? 6;
      if (!Number.isInteger(a) || !Number.isInteger(b) || b < a) return { valid: false, reason: 'a y b deben ser enteros con a ≤ b.' };
      const m = b - a + 1;
      return {
        id, discrete: true, valid: true,
        f: (x) => (Number.isInteger(x) && x >= a && x <= b ? 1 / m : 0),
        cdf: (x) => (x < a ? 0 : x >= b ? 1 : (Math.floor(x) - a + 1) / m),
        mean: (a + b) / 2, variance: (m * m - 1) / 12, support: [a, b], plotRange: [a - 0.5, b + 0.5],
      };
    }
    case 'uniforme-continua': {
      const a = P.a ?? 0;
      const b = P.b ?? 1;
      if (!(b > a)) return { valid: false, reason: 'Se requiere a < b.' };
      const w = b - a;
      return {
        id, discrete: false, valid: true,
        f: (x) => (x >= a && x <= b ? 1 / w : 0),
        cdf: (x) => (x < a ? 0 : x > b ? 1 : (x - a) / w),
        mean: (a + b) / 2, variance: (w * w) / 12, support: [a, b], plotRange: [a - w * 0.2, b + w * 0.2],
      };
    }
    case 'normal': {
      const mu = P.mu ?? 0;
      const s = P.sigma ?? 1;
      if (!(s > 0)) return { valid: false, reason: 'σ debe ser mayor que 0.' };
      return {
        id, discrete: false, valid: true,
        f: (x) => Math.exp(-0.5 * ((x - mu) / s) ** 2) / (s * Math.sqrt(2 * Math.PI)),
        cdf: (x) => phi((x - mu) / s),
        mean: mu, variance: s * s, support: [-Infinity, Infinity], plotRange: [mu - 4 * s, mu + 4 * s],
      };
    }
    case 'poisson': {
      const l = P.lambda ?? 3;
      if (!(l > 0) || l > 500) return { valid: false, reason: 'λ debe estar en (0, 500].' };
      const pmf = (k: number) => (!Number.isInteger(k) || k < 0 ? 0 : Math.exp(k * Math.log(l) - l - lgamma(k + 1)));
      const hi = Math.ceil(l + 6 * Math.sqrt(l) + 5);
      // Para λ ≤ 500 la cola más allá de este límite es menor que la precisión de number.
      const cutoff = Math.ceil(l + 12 * Math.sqrt(l) + 64);
      const masses = [Math.exp(-l)];
      for (let k = 1; k <= cutoff; k++) masses.push(masses[k - 1] * (l / k));
      const cum: number[] = [];
      const mode = Math.floor(l);
      let acc = 0;
      for (let k = 0; k <= mode; k++) cum[k] = acc += masses[k];
      let tail = 0;
      for (let k = cutoff; k > mode; k--) {
        cum[k] = 1 - tail;
        tail += masses[k];
      }
      return {
        id, discrete: true, valid: true, f: pmf,
        cdf: (x) => x < 0 ? 0 : x >= cutoff ? 1 : cum[Math.floor(x)],
        mean: l, variance: l, support: [0, Infinity], plotRange: [-0.5, hi + 0.5],
      };
    }
  }
}

/** P(a ≤ X ≤ b). Para discretas incluye los extremos enteros. */
export function intervalProbability(d: Distribution, a: number, b: number): number {
  if (b < a) return 0;
  if (d.discrete) {
    const lo = Math.ceil(a - 1e-12);
    return d.cdf(b + 1e-12) - d.cdf(lo - 1);
  }
  return d.cdf(b) - d.cdf(a);
}
