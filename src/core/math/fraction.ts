/** Fracciones exactas con BigInt, para probabilidades clásicas sin errores de redondeo. */
const babs = (a: bigint) => (a < 0n ? -a : a);
function gcd(a: bigint, b: bigint): bigint {
  a = babs(a);
  b = babs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

export class Fraction {
  readonly n: bigint;
  readonly d: bigint;
  constructor(n: bigint | number, d: bigint | number = 1n) {
    let N = BigInt(n);
    let D = BigInt(d);
    if (D === 0n) throw new Error('Denominador cero: la fracción no está definida.');
    if (D < 0n) {
      N = -N;
      D = -D;
    }
    const g = gcd(N, D) || 1n;
    this.n = N / g;
    this.d = D / g;
  }
  static of(n: number | bigint, d: number | bigint = 1) {
    return new Fraction(n, d);
  }
  /** Convierte un decimal finito (p. ej. 0,35) en fracción exacta. */
  static fromDecimal(x: number): Fraction {
    if (!Number.isFinite(x)) throw new Error('Número no finito');
    const s = x.toString();
    if (s.includes('e')) {
      const den = 10n ** 15n;
      return new Fraction(BigInt(Math.round(x * 1e15)), den);
    }
    const [i, f = ''] = s.split('.');
    const den = 10n ** BigInt(f.length);
    return new Fraction(BigInt(i + f), den);
  }
  add(o: Fraction) {
    return new Fraction(this.n * o.d + o.n * this.d, this.d * o.d);
  }
  sub(o: Fraction) {
    return new Fraction(this.n * o.d - o.n * this.d, this.d * o.d);
  }
  mul(o: Fraction) {
    return new Fraction(this.n * o.n, this.d * o.d);
  }
  div(o: Fraction) {
    if (o.n === 0n) throw new Error('División por cero.');
    return new Fraction(this.n * o.d, this.d * o.n);
  }
  complement() {
    return Fraction.of(1).sub(this);
  }
  equals(o: Fraction) {
    return this.n === o.n && this.d === o.d;
  }
  toNumber() {
    return Number(this.n) / Number(this.d);
  }
  toString() {
    return this.d === 1n ? this.n.toString() : `${this.n}/${this.d}`;
  }
  toLatex() {
    return this.d === 1n ? this.n.toString() : `\\frac{${this.n}}{${this.d}}`;
  }
}
