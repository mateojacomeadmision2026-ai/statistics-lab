/**
 * Probabilidad: espacios muestrales finitos, reglas de adición/multiplicación,
 * condicional, Bayes, probabilidad total, diagramas de Venn y árboles, pruebas diagnósticas.
 */
import { Res, ok, fail, EPS } from './result';
import { Fraction } from './fraction';

export function isProb(p: number): boolean {
  return Number.isFinite(p) && p >= -EPS && p <= 1 + EPS;
}
function checkProbs(ps: Record<string, number>): string | null {
  for (const [k, v] of Object.entries(ps)) if (!isProb(v)) return `${k} = ${v} no es una probabilidad válida: debe estar entre 0 y 1.`;
  return null;
}

/** Enumera todos los resultados de lanzar `count` dados de `faces` caras (o monedas con faces=2). */
export function enumerateProduct(faces: number, count: number): number[][] {
  let out: number[][] = [[]];
  for (let i = 0; i < count; i++) {
    const next: number[][] = [];
    for (const o of out) for (let f = 1; f <= faces; f++) next.push([...o, f]);
    out = next;
  }
  return out;
}

/** Probabilidad clásica (regla de Laplace) de un suceso sobre un espacio equiprobable. */
export function laplace<T>(space: readonly T[], event: (o: T) => boolean): { favorable: number; total: number; p: Fraction } {
  const favorable = space.filter(event).length;
  return { favorable, total: space.length, p: Fraction.of(favorable, space.length) };
}

/** Probabilidad de un suceso en un espacio con probabilidades no uniformes. */
export function weightedEventProb<T>(space: readonly { outcome: T; p: number }[], event: (o: T) => boolean): Res {
  const total = space.reduce((a, b) => a + b.p, 0);
  if (Math.abs(total - 1) > 1e-9) return fail(`Las probabilidades de los resultados elementales suman ${total}, no 1.`);
  return ok(space.filter((s) => event(s.outcome)).reduce((a, b) => a + b.p, 0));
}

export const complement = (p: number): Res => (isProb(p) ? ok(1 - p) : fail('p debe estar en [0, 1].'));

/** Regla de adición: P(A∪B) = P(A) + P(B) − P(A∩B). Verifica coherencia. */
export function union(pA: number, pB: number, pAB: number): Res {
  const e = checkProbs({ 'P(A)': pA, 'P(B)': pB, 'P(A∩B)': pAB });
  if (e) return fail(e);
  if (pAB > Math.min(pA, pB) + EPS) return fail('Incoherente: P(A∩B) no puede superar a P(A) ni a P(B).');
  const u = pA + pB - pAB;
  if (u > 1 + EPS) return fail(`Incoherente: P(A∪B) resultaría ${u.toFixed(4)} > 1. Revisa P(A∩B).`);
  return ok(u);
}

/** Intersección para sucesos independientes: P(A∩B) = P(A)·P(B). */
export function intersectionIndependent(pA: number, pB: number): Res {
  const e = checkProbs({ 'P(A)': pA, 'P(B)': pB });
  return e ? fail(e) : ok(pA * pB);
}

/** Regla de multiplicación general: P(A∩B) = P(A)·P(B|A). */
export function intersection(pA: number, pBgivenA: number): Res {
  const e = checkProbs({ 'P(A)': pA, 'P(B|A)': pBgivenA });
  return e ? fail(e) : ok(pA * pBgivenA);
}

/** Probabilidad condicional: P(A|B) = P(A∩B)/P(B), definida solo si P(B) > 0. */
export function conditional(pAB: number, pB: number): Res {
  const e = checkProbs({ 'P(A∩B)': pAB, 'P(B)': pB });
  if (e) return fail(e);
  if (pB <= 0) return fail('P(B) = 0: la probabilidad condicional P(A|B) no está definida.');
  if (pAB > pB + EPS) return fail('Incoherente: P(A∩B) no puede ser mayor que P(B).');
  return ok(pAB / pB);
}

export function areIndependent(pA: number, pB: number, pAB: number, tol = 1e-9): boolean {
  return Math.abs(pAB - pA * pB) <= tol;
}
export function areMutuallyExclusive(pAB: number, tol = 1e-12): boolean {
  return Math.abs(pAB) <= tol;
}

/** Probabilidad total: P(B) = Σ P(Aᵢ)·P(B|Aᵢ), con {Aᵢ} partición. */
export function totalProbability(priors: number[], likelihoods: number[]): Res {
  if (priors.length !== likelihoods.length || !priors.length) return fail('Se necesita la misma cantidad de probabilidades a priori y verosimilitudes.');
  for (const p of [...priors, ...likelihoods]) if (!isProb(p)) return fail('Todas las probabilidades deben estar en [0, 1].');
  const s = priors.reduce((a, b) => a + b, 0);
  if (Math.abs(s - 1) > 1e-6) return fail(`Las probabilidades a priori deben formar una partición y sumar 1 (suman ${s.toFixed(6)}).`);
  return ok(priors.reduce((a, p, i) => a + p * likelihoods[i], 0));
}

/** Teorema de Bayes: P(Aᵢ|B) = P(Aᵢ)P(B|Aᵢ) / Σ P(Aⱼ)P(B|Aⱼ). */
export function bayes(priors: number[], likelihoods: number[]): Res<{ posteriors: number[]; evidence: number; joints: number[] }> {
  const t = totalProbability(priors, likelihoods);
  if (!t.ok) return t;
  if (t.value === 0) return fail('P(B) = 0: no se puede condicionar a un suceso de probabilidad nula.');
  const joints = priors.map((p, i) => p * likelihoods[i]);
  return ok({ posteriors: joints.map((j) => j / t.value), evidence: t.value, joints });
}

// ───────────── Diagramas de Venn ─────────────

/** Venn de dos conjuntos a partir de las 4 regiones: solo A, solo B, A∩B, ninguno. */
export interface Venn2 {
  onlyA: number;
  onlyB: number;
  both: number;
  neither: number;
}
export function venn2Check(v: Venn2): Res<{ pA: number; pB: number; union: number; total: number }> {
  const vals = Object.values(v);
  if (vals.some((x) => !isProb(x))) return fail('Cada región debe tener una probabilidad entre 0 y 1.');
  const total = vals.reduce((a, b) => a + b, 0);
  if (Math.abs(total - 1) > 1e-6) return fail(`Las cuatro regiones deben sumar 1 (suman ${total.toFixed(6)}).`);
  return ok({ pA: v.onlyA + v.both, pB: v.onlyB + v.both, union: v.onlyA + v.onlyB + v.both, total });
}

/** Venn de tres conjuntos: 8 regiones indexadas por máscara de bits (A=1, B=2, C=4). */
export function venn3Check(regions: number[]): Res<{ pA: number; pB: number; pC: number; total: number }> {
  if (regions.length !== 8) return fail('Se necesitan 8 regiones.');
  if (regions.some((x) => !isProb(x))) return fail('Cada región debe estar entre 0 y 1.');
  const total = regions.reduce((a, b) => a + b, 0);
  if (Math.abs(total - 1) > 1e-6) return fail(`Las 8 regiones deben sumar 1 (suman ${total.toFixed(6)}).`);
  const pOf = (bit: number) => regions.reduce((a, v, m) => a + (m & bit ? v : 0), 0);
  return ok({ pA: pOf(1), pB: pOf(2), pC: pOf(4), total });
}
/** Suma de regiones cuyo índice satisface el predicado (máscaras de bits). */
export function vennRegionSum(regions: number[], pred: (mask: number) => boolean): number {
  return regions.reduce((a, v, m) => a + (pred(m) ? v : 0), 0);
}

// ───────────── Árboles de probabilidad ─────────────

export interface TreeNode {
  id: string;
  label: string;
  p: number; // probabilidad de la rama que llega a este nodo (condicional al padre)
  children: TreeNode[];
}

export interface TreePath {
  labels: string[];
  probs: number[];
  joint: number;
  ids: string[];
}

export function treeValidate(root: TreeNode): string[] {
  const errors: string[] = [];
  const walk = (n: TreeNode, path: string) => {
    if (n.children.length) {
      const s = n.children.reduce((a, c) => a + c.p, 0);
      if (n.children.some((c) => !isProb(c.p))) errors.push(`En «${path || 'inicio'}» hay ramas con probabilidad fuera de [0, 1].`);
      if (Math.abs(s - 1) > 1e-6) errors.push(`Las ramas que salen de «${path || 'inicio'}» suman ${s.toFixed(4)}; deben sumar 1.`);
      n.children.forEach((c) => walk(c, path ? `${path} → ${c.label}` : c.label));
    }
  };
  walk(root, '');
  return errors;
}

export function treePaths(root: TreeNode): TreePath[] {
  const out: TreePath[] = [];
  const walk = (n: TreeNode, labels: string[], probs: number[], ids: string[]) => {
    if (!n.children.length) {
      out.push({ labels, probs, joint: probs.reduce((a, b) => a * b, 1), ids });
      return;
    }
    for (const c of n.children) walk(c, [...labels, c.label], [...probs, c.p], [...ids, c.id]);
  };
  walk(root, [], [], []);
  return out;
}

// ───────────── Pruebas diagnósticas (contexto educativo) ─────────────

export interface Contingency2x2 {
  tp: number; // verdaderos positivos (enfermo, prueba +)
  fp: number; // falsos positivos (sano, prueba +)
  fn: number; // falsos negativos (enfermo, prueba −)
  tn: number; // verdaderos negativos (sano, prueba −)
}

export interface DiagnosticMetrics {
  sensitivity: Res;
  specificity: Res;
  ppv: Res;
  npv: Res;
  prevalence: Res;
  accuracy: Res;
  lrPositive: Res;
  lrNegative: Res;
}

const ratio = (a: number, b: number, what: string): Res => (b > 0 ? ok(a / b) : fail(`${what}: el denominador es 0, no está definido.`));

export function diagnosticFromTable(t: Contingency2x2): Res<DiagnosticMetrics> {
  for (const v of Object.values(t)) if (!Number.isInteger(v) || v < 0) return fail('Las celdas deben ser conteos enteros no negativos.');
  const n = t.tp + t.fp + t.fn + t.tn;
  if (!n) return fail('La tabla está vacía.');
  const sens = ratio(t.tp, t.tp + t.fn, 'Sensibilidad');
  const spec = ratio(t.tn, t.tn + t.fp, 'Especificidad');
  const lrp: Res = sens.ok && spec.ok ? (spec.value < 1 ? ok(sens.value / (1 - spec.value)) : fail('Especificidad = 1: LR+ no está definido (división por cero).')) : fail('LR+ requiere sensibilidad y especificidad.');
  const lrn: Res = sens.ok && spec.ok ? (spec.value > 0 ? ok((1 - sens.value) / spec.value) : fail('Especificidad = 0: LR− no está definido.')) : fail('LR− requiere sensibilidad y especificidad.');
  return ok({
    sensitivity: sens,
    specificity: spec,
    ppv: ratio(t.tp, t.tp + t.fp, 'VPP'),
    npv: ratio(t.tn, t.tn + t.fn, 'VPN'),
    prevalence: ok((t.tp + t.fn) / n),
    accuracy: ok((t.tp + t.tn) / n),
    lrPositive: lrp,
    lrNegative: lrn,
  });
}

/** VPP y VPN a partir de prevalencia, sensibilidad y especificidad (Bayes). */
export function predictiveValues(prev: number, sens: number, spec: number): Res<{ ppv: number | null; npv: number | null; pPos: number }> {
  const e = checkProbs({ prevalencia: prev, sensibilidad: sens, especificidad: spec });
  if (e) return fail(e);
  const pPos = sens * prev + (1 - spec) * (1 - prev);
  const pNeg = 1 - pPos;
  return ok({ ppv: pPos > 0 ? (sens * prev) / pPos : null, npv: pNeg > 0 ? (spec * (1 - prev)) / pNeg : null, pPos });
}

/** Tabla esperada para una población hipotética de tamaño N (frecuencias naturales). */
export function naturalFrequencies(N: number, prev: number, sens: number, spec: number): Contingency2x2 {
  const sick = N * prev;
  const healthy = N - sick;
  return { tp: sens * sick, fn: (1 - sens) * sick, tn: spec * healthy, fp: (1 - spec) * healthy };
}

// ───────────── Problemas clásicos ─────────────

/** Paradoja del cumpleaños: P(al menos dos comparten cumpleaños) con n personas y d días. */
export function birthdayProbability(n: number, d = 365): number {
  if (n > d) return 1;
  let pNone = 1;
  for (let i = 0; i < n; i++) pNone *= (d - i) / d;
  return 1 - pNone;
}
