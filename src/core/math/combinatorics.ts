/** Combinatoria exacta con BigInt. */
import { Res, ok, fail } from './result';

function checkInt(n: number, name: string): string | null {
  if (!Number.isInteger(n) || n < 0) return `${name} debe ser un entero no negativo.`;
  if (n > 5000) return `${name} es demasiado grande para cálculo exacto (máx. 5000).`;
  return null;
}

export function factorial(n: number): Res<bigint> {
  const e = checkInt(n, 'n');
  if (e) return fail(e);
  let r = 1n;
  for (let i = 2n; i <= BigInt(n); i++) r *= i;
  return ok(r);
}

/** Permutaciones (variaciones sin repetición) P(n,r) = n!/(n−r)!. */
export function permutations(n: number, r: number): Res<bigint> {
  const e = checkInt(n, 'n') ?? checkInt(r, 'r');
  if (e) return fail(e);
  if (r > n) return fail('r no puede ser mayor que n cuando no hay repetición.');
  let p = 1n;
  for (let i = 0; i < r; i++) p *= BigInt(n - i);
  return ok(p);
}

/** Combinaciones C(n,r) = n!/(r!(n−r)!). */
export function combinations(n: number, r: number): Res<bigint> {
  const e = checkInt(n, 'n') ?? checkInt(r, 'r');
  if (e) return fail(e);
  if (r > n) return ok(0n);
  const k = Math.min(r, n - r);
  let c = 1n;
  for (let i = 1; i <= k; i++) c = (c * BigInt(n - k + i)) / BigInt(i);
  return ok(c);
}

/** Variaciones con repetición: nʳ. */
export function variationsWithRepetition(n: number, r: number): Res<bigint> {
  const e = checkInt(n, 'n') ?? checkInt(r, 'r');
  if (e) return fail(e);
  return ok(BigInt(n) ** BigInt(r));
}

/** Combinaciones con repetición: C(n + r − 1, r). */
export function combinationsWithRepetition(n: number, r: number): Res<bigint> {
  if (n === 0) return r === 0 ? ok(1n) : ok(0n);
  return combinations(n + r - 1, r);
}

/** Permutaciones con elementos repetidos: n!/(n₁!·n₂!·…). */
export function multinomial(counts: number[]): Res<bigint> {
  if (counts.some((c) => !Number.isInteger(c) || c < 0)) return fail('Los conteos deben ser enteros no negativos.');
  const n = counts.reduce((a, b) => a + b, 0);
  const f = factorial(n);
  if (!f.ok) return f;
  let d = 1n;
  for (const c of counts) d *= (factorial(c) as { value: bigint }).value;
  return ok(f.value / d);
}

/** Formatea un BigInt grande con separadores o notación científica. */
export function formatBig(b: bigint): string {
  const s = b.toString();
  if (s.length <= 15) return s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${s[0]},${s.slice(1, 6)} × 10^${s.length - 1}`;
}
