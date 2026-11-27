/**
 * Generador pseudoaleatorio reproducible (sfc32) con semilla textual o numérica.
 * La misma semilla produce siempre la misma secuencia: los experimentos pueden repetirse.
 */
export interface Rng {
  next(): number; // uniforme en [0, 1)
  int(lo: number, hi: number): number; // entero uniforme en [lo, hi]
  normal(mu?: number, sigma?: number): number;
  pick<T>(xs: readonly T[]): T;
  shuffle<T>(xs: T[]): T[];
  categorical(weights: readonly number[]): number;
  binomial(n: number, p: number): number;
  poisson(lambda: number): number;
  seed: string;
}

function hashSeed(s: string): [number, number, number, number] {
  // cyrb128
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0; i < s.length; i++) {
    const k = s.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  return [(h1 ^ h2 ^ h3 ^ h4) >>> 0, (h2 ^ h1) >>> 0, (h3 ^ h1) >>> 0, (h4 ^ h1) >>> 0];
}

export function createRng(seed: string | number = Date.now()): Rng {
  const seedStr = String(seed);
  let [a, b, c, d] = hashSeed(seedStr);
  const next = () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    let t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    t = (t + d) | 0;
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 15; i++) next();
  let spare: number | null = null;
  const rng: Rng = {
    seed: seedStr,
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    normal(mu = 0, sigma = 1) {
      if (spare !== null) {
        const v = spare;
        spare = null;
        return mu + sigma * v;
      }
      let u = 0;
      while (u === 0) u = next();
      const v = next();
      const r = Math.sqrt(-2 * Math.log(u));
      spare = r * Math.sin(2 * Math.PI * v);
      return mu + sigma * r * Math.cos(2 * Math.PI * v);
    },
    pick: (xs) => xs[Math.floor(next() * xs.length)],
    shuffle(xs) {
      for (let i = xs.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [xs[i], xs[j]] = [xs[j], xs[i]];
      }
      return xs;
    },
    categorical(w) {
      const total = w.reduce((s, x) => s + x, 0);
      let u = next() * total;
      for (let i = 0; i < w.length; i++) {
        u -= w[i];
        if (u < 0) return i;
      }
      return w.length - 1;
    },
    binomial(n, p) {
      let k = 0;
      for (let i = 0; i < n; i++) if (next() < p) k++;
      return k;
    },
    poisson(lambda) {
      // Inversión secuencial (exacta), adecuada para λ moderados.
      let k = 0;
      let p = Math.exp(-lambda);
      let F = p;
      const u = next();
      while (u > F && k < 10000) {
        k++;
        p *= lambda / k;
        F += p;
      }
      return k;
    },
  };
  return rng;
}

export function randomSeed(): string {
  return Math.random().toString(36).slice(2, 8);
}
