/**
 * Formato numérico en español (coma decimal). El redondeo solo se aplica al mostrar;
 * internamente se conserva la precisión completa de doble precisión.
 */
let defaultDigits = 4;
export function setDefaultDigits(d: number) {
  defaultDigits = Math.max(0, Math.min(12, Math.round(d)));
}
export function getDefaultDigits() {
  return defaultDigits;
}

/** Redondeo "mitad lejos de cero" robusto ante errores binarios (p. ej. 1,005 → 1,01). */
export function round(x: number, digits = defaultDigits): number {
  if (!Number.isFinite(x)) return x;
  const f = 10 ** digits;
  const v = Math.abs(x) * f;
  const r = Math.round(Number(v.toPrecision(15)));
  return (Math.sign(x) * r) / f;
}

export function fmt(x: number | null | undefined, digits = defaultDigits, opts: { trim?: boolean } = {}): string {
  if (x === null || x === undefined) return '—';
  if (Number.isNaN(x)) return 'indefinido';
  if (!Number.isFinite(x)) return x > 0 ? '∞' : '−∞';
  const trim = opts.trim ?? true;
  if (x !== 0 && (Math.abs(x) >= 1e12 || Math.abs(x) < 10 ** -(digits + 1))) {
    const [m, e] = x.toExponential(Math.max(1, digits - 1)).split('e');
    return `${m.replace('.', ',')} × 10^${Number(e)}`;
  }
  const r = round(x, digits);
  let s = r.toFixed(digits);
  if (trim && s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  if (s === '-0') s = '0';
  const [int, dec] = s.split('.');
  const neg = int.startsWith('-');
  const digitsInt = neg ? int.slice(1) : int;
  const grouped = digitsInt.length > 4 ? digitsInt.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : digitsInt;
  return (neg ? '−' : '') + grouped + (dec ? ',' + dec : '');
}

export function pct(x: number | null | undefined, digits = 2): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return fmt(x as number);
  return fmt(x * 100, digits) + ' %';
}

/** Número para LaTeX con coma decimal. */
export function texNum(x: number, digits = defaultDigits): string {
  return fmt(x, digits).replace('−', '-').replace(',', '{,}').replace(/ /g, '\\,');
}
