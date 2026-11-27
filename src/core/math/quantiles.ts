/**
 * Cuantiles muestrales según la clasificación de Hyndman y Fan (1996), tipos 1–9,
 * más las "bisagras de Tukey" para cuartiles. Distintos libros y calculadoras usan
 * convenciones diferentes; por eso los resultados pueden diferir ligeramente.
 */
import { Res, ok, fail } from './result';
import { sorted, isFiniteNumber } from './descriptive';

export type QuantileMethod = 'tipo1' | 'tipo2' | 'tipo3' | 'tipo4' | 'tipo5' | 'tipo6' | 'tipo7' | 'tipo8' | 'tipo9';

export interface QuantileMethodInfo {
  id: QuantileMethod;
  name: string;
  formula: string;
  usedBy: string;
  continuous: boolean;
}

export const QUANTILE_METHODS: QuantileMethodInfo[] = [
  { id: 'tipo7', name: 'Interpolación lineal (1 + (n−1)p)', formula: 'h = (n-1)p + 1', usedBy: 'R (por defecto), Excel PERCENTIL.INC / CUARTIL.INC, NumPy, Google Sheets', continuous: true },
  { id: 'tipo6', name: 'Posición (n+1)p', formula: 'h = (n+1)p', usedBy: 'Muchos libros escolares, Minitab, SPSS, Excel PERCENTIL.EXC', continuous: true },
  { id: 'tipo1', name: 'Inversa de la distribución empírica', formula: 'x_{\\lceil np \\rceil}', usedBy: 'Definición clásica; SAS (opción 3)', continuous: false },
  { id: 'tipo2', name: 'Inversa empírica con promedio', formula: '\\text{promedio en discontinuidades}', usedBy: 'Coincide con la mediana usual; SAS (opción 5)', continuous: false },
  { id: 'tipo3', name: 'Observación más cercana', formula: 'x_{\\text{round}(np)}', usedBy: 'SAS (opción 2)', continuous: false },
  { id: 'tipo4', name: 'Interpolación de la FDA empírica', formula: 'h = np', usedBy: 'Algunos textos de ingeniería', continuous: true },
  { id: 'tipo5', name: 'Punto medio (np + 1/2)', formula: 'h = np + 1/2', usedBy: 'Hidrología', continuous: true },
  { id: 'tipo8', name: 'Mediana-insesgado ((n+1/3)p + 1/3)', formula: 'h = (n + 1/3)p + 1/3', usedBy: 'Recomendado por Hyndman y Fan', continuous: true },
  { id: 'tipo9', name: 'Insesgado para la normal', formula: 'h = (n + 1/4)p + 3/8', usedBy: 'Gráficos de probabilidad normal', continuous: true },
];

export const DEFAULT_QUANTILE_METHOD: QuantileMethod = 'tipo7';

const roundG = (g: number) => (Math.abs(g) < 1e-10 ? 0 : Math.abs(g - 1) < 1e-10 ? 1 : g);

export interface QuantileDetail {
  value: number;
  /** Posición h (base 1) utilizada para interpolar, cuando aplica. */
  position: number;
  lowerIndex: number; // base 1
  upperIndex: number; // base 1
  weight: number; // peso del valor superior
  explanation: string;
}

/** Cuantil de orden p ∈ [0,1] de datos (se ordenan internamente). */
export function quantileDetail(xs: readonly number[], p: number, method: QuantileMethod = DEFAULT_QUANTILE_METHOD): Res<QuantileDetail> {
  if (!xs.length) return fail('El conjunto de datos está vacío: el cuantil no está definido.');
  if (xs.some((x) => !isFiniteNumber(x))) return fail('Hay valores no numéricos.');
  if (!(p >= 0 && p <= 1)) return fail('El orden del cuantil debe estar entre 0 y 1.');
  const s = sorted(xs);
  const n = s.length;
  const at = (i: number) => s[Math.min(n, Math.max(1, i)) - 1];
  const t = Number(method.slice(4));
  let j: number;
  let gamma: number;
  let h: number;
  if (t <= 3) {
    if (t === 3) {
      h = n * p - 0.5;
      j = Math.floor(h + 1e-12);
      const g = roundG(h - j);
      gamma = g === 0 && j % 2 === 0 ? 0 : 1;
    } else {
      h = n * p;
      j = Math.floor(h + 1e-12);
      const g = roundG(h - j);
      gamma = t === 1 ? (g > 0 ? 1 : 0) : g > 0 ? 1 : 0.5;
    }
    h = j + gamma;
  } else {
    const m = { 4: 0, 5: 0.5, 6: p, 7: 1 - p, 8: (p + 1) / 3, 9: p / 4 + 3 / 8 }[t as 4 | 5 | 6 | 7 | 8 | 9];
    h = n * p + m;
    j = Math.floor(h + 1e-12);
    gamma = roundG(h - j);
  }
  const lo = Math.min(n, Math.max(1, j));
  const hi = Math.min(n, Math.max(1, j + 1));
  const value = (1 - gamma) * at(j) + gamma * at(j + 1);
  let explanation: string;
  if (gamma === 0 || lo === hi) explanation = `La posición es ${fmtPos(h)}; el cuantil es el dato ordenado x₍${lo}₎ = ${at(lo)}.`;
  else
    explanation = `La posición es ${fmtPos(h)}: está entre x₍${lo}₎ = ${at(lo)} y x₍${hi}₎ = ${at(hi)}; se interpola ${at(lo)} + ${fmtPos(gamma)}·(${at(hi)} − ${at(lo)}) = ${fmtPos(value)}.`;
  return ok({ value, position: h, lowerIndex: lo, upperIndex: hi, weight: gamma, explanation });
}

function fmtPos(x: number) {
  return String(Math.round(x * 1e6) / 1e6).replace('.', ',');
}

export function quantile(xs: readonly number[], p: number, method: QuantileMethod = DEFAULT_QUANTILE_METHOD): Res {
  const r = quantileDetail(xs, p, method);
  return r.ok ? ok(r.value.value) : r;
}

/**
 * Bisagras de Tukey: Q1 y Q3 son las medianas de la mitad inferior y superior,
 * incluyendo la mediana en ambas mitades cuando n es impar.
 */
export function tukeyHinges(xs: readonly number[]): Res<{ q1: number; q2: number; q3: number }> {
  if (!xs.length) return fail('El conjunto de datos está vacío.');
  const s = sorted(xs);
  const n = s.length;
  const med = (a: number[]) => (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2);
  const half = Math.ceil(n / 2);
  const lower = s.slice(0, half);
  const upper = s.slice(n - half);
  return ok({ q1: med(lower), q2: med(s), q3: med(upper) });
}

export interface FiveNumber {
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  iqr: number;
  lowerFence: number;
  upperFence: number;
  outliers: number[];
  whiskerLow: number;
  whiskerHigh: number;
}

/** Resumen de cinco números, RIC y valores atípicos por la regla de 1,5·RIC. */
export function fiveNumber(xs: readonly number[], method: QuantileMethod = DEFAULT_QUANTILE_METHOD, k = 1.5): Res<FiveNumber> {
  if (!xs.length) return fail('El conjunto de datos está vacío.');
  const s = sorted(xs);
  const q1 = (quantile(s, 0.25, method) as { value: number }).value;
  const q3 = (quantile(s, 0.75, method) as { value: number }).value;
  const median = (quantile(s, 0.5, method) as { value: number }).value;
  const iqr = q3 - q1;
  const lowerFence = q1 - k * iqr;
  const upperFence = q3 + k * iqr;
  const inside = s.filter((x) => x >= lowerFence - 1e-12 && x <= upperFence + 1e-12);
  return ok({
    min: s[0],
    q1,
    median,
    q3,
    max: s[s.length - 1],
    iqr,
    lowerFence,
    upperFence,
    outliers: s.filter((x) => x < lowerFence - 1e-12 || x > upperFence + 1e-12),
    whiskerLow: inside.length ? inside[0] : s[0],
    whiskerHigh: inside.length ? inside[inside.length - 1] : s[s.length - 1],
  });
}
