/**
 * Tablas de distribución de frecuencias (no agrupadas y agrupadas en intervalos)
 * y medidas aproximadas para datos agrupados.
 */
import { Res, ok, fail } from './result';
import { sum, sorted, isFiniteNumber } from './descriptive';

export interface FreqRow<K = string | number> {
  value: K;
  fi: number; // frecuencia absoluta
  Fi: number; // absoluta acumulada
  hi: number; // relativa
  Hi: number; // relativa acumulada
  pi: number; // porcentual
  Pi: number; // porcentual acumulada
}

function accumulate<K>(pairs: [K, number][]): FreqRow<K>[] {
  const n = sum(pairs.map((p) => p[1]));
  let F = 0;
  return pairs.map(([value, fi]) => {
    F += fi;
    const hi = n ? fi / n : NaN;
    const Hi = n ? F / n : NaN;
    return { value, fi, Fi: F, hi, Hi, pi: hi * 100, Pi: Hi * 100 };
  });
}

/** Tabla para datos cualitativos. El orden puede ser de aparición, alfabético, por frecuencia o personalizado (ordinal). */
export function categoricalTable(
  xs: readonly string[],
  order: 'aparicion' | 'alfabetico' | 'frecuencia' | string[] = 'aparicion',
): FreqRow<string>[] {
  const counts = new Map<string, number>();
  for (const x of xs) counts.set(x, (counts.get(x) ?? 0) + 1);
  let keys = [...counts.keys()];
  if (Array.isArray(order)) keys = [...order.filter((k) => counts.has(k)), ...keys.filter((k) => !order.includes(k))];
  else if (order === 'alfabetico') keys.sort((a, b) => a.localeCompare(b, 'es'));
  else if (order === 'frecuencia') keys.sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0));
  return accumulate(keys.map((k) => [k, counts.get(k) ?? 0]));
}

/** Tabla para datos cuantitativos discretos (cada valor distinto es una fila, en orden creciente). */
export function discreteTable(xs: readonly number[]): FreqRow<number>[] {
  const counts = new Map<number, number>();
  for (const x of sorted(xs)) counts.set(x, (counts.get(x) ?? 0) + 1);
  return accumulate([...counts.entries()]);
}

/** Tabla a partir de pares (valor, frecuencia) proporcionados por el usuario. */
export function tableFromFrequencies(values: readonly number[], freqs: readonly number[]): Res<FreqRow<number>[]> {
  if (values.length !== freqs.length) return fail('Cada valor necesita su frecuencia.');
  if (!values.length) return fail('La tabla está vacía.');
  for (const f of freqs) {
    if (!isFiniteNumber(f) || f < 0) return fail('Las frecuencias absolutas no pueden ser negativas.');
    if (!Number.isInteger(f)) return fail('Las frecuencias absolutas deben ser números enteros.');
  }
  if (sum(freqs) === 0) return fail('La suma de las frecuencias es 0: no hay observaciones.');
  const pairs = values.map((v, i) => [v, freqs[i]] as [number, number]).sort((a, b) => a[0] - b[0]);
  return ok(accumulate(pairs));
}

// ───────────── Datos agrupados ─────────────

export interface ClassInterval {
  lower: number;
  upper: number;
  /** El último intervalo se cierra por la derecha para incluir el máximo. */
  closedRight: boolean;
}

export interface GroupedRow extends FreqRow<string> {
  lower: number;
  upper: number;
  mark: number; // marca de clase
  width: number; // amplitud
  density: number; // fi / amplitud
  closedRight: boolean;
}

export interface GroupedTable {
  rows: GroupedRow[];
  n: number;
  min: number;
  max: number;
  range: number;
  k: number;
  width: number | null; // null si las amplitudes son desiguales
  equalWidths: boolean;
  steps: string[];
}

export type KRule = 'sturges' | 'raiz' | 'manual';

/** Regla de Sturges: k = 1 + log₂(n) = 1 + 3,322·log₁₀(n). */
export function sturges(n: number): number {
  return 1 + Math.log2(n);
}

const fmt = (x: number, d = 4) => String(Math.round(x * 10 ** d) / 10 ** d).replace('.', ',');

/** Número de decimales "naturales" de los datos (unidad de medida). */
export function dataPrecision(xs: readonly number[]): number {
  let d = 0;
  for (const x of xs) {
    const s = String(x);
    if (s.includes('e')) continue;
    const i = s.indexOf('.');
    if (i >= 0) d = Math.max(d, s.length - i - 1);
  }
  return Math.min(d, 6);
}

export function intervalLabel(r: { lower: number; upper: number; closedRight: boolean }): string {
  return `[${fmt(r.lower)}; ${fmt(r.upper)}${r.closedRight ? ']' : ')'}`;
}

function buildRows(xs: readonly number[], intervals: ClassInterval[]): GroupedRow[] {
  const counts = intervals.map(() => 0);
  for (const x of xs) {
    for (let i = 0; i < intervals.length; i++) {
      const it = intervals[i];
      const inside = x >= it.lower - 1e-12 && (it.closedRight ? x <= it.upper + 1e-12 : x < it.upper - 1e-12);
      if (inside) {
        counts[i]++;
        break;
      }
    }
  }
  const base = accumulate(intervals.map((it, i) => [intervalLabel(it), counts[i]] as [string, number]));
  return base.map((r, i) => {
    const it = intervals[i];
    const width = it.upper - it.lower;
    return { ...r, lower: it.lower, upper: it.upper, mark: (it.lower + it.upper) / 2, width, density: r.fi / width, closedRight: it.closedRight };
  });
}

/**
 * Construye una tabla agrupada con intervalos de igual amplitud.
 * Procedimiento: rango → k (Sturges, raíz o manual) → amplitud redondeada hacia arriba
 * a la unidad de medida → límites desde el mínimo.
 */
export function groupedTable(xs: readonly number[], opts: { rule?: KRule; k?: number; width?: number; start?: number } = {}): Res<GroupedTable> {
  if (xs.length < 2) return fail('Se necesitan al menos 2 datos para agrupar en intervalos.');
  if (xs.some((x) => !isFiniteNumber(x))) return fail('Hay valores no numéricos.');
  const s = sorted(xs);
  const n = s.length;
  const mn = s[0];
  const mx = s[n - 1];
  const R = mx - mn;
  if (R === 0) return fail('Todos los datos son iguales (rango 0): no tiene sentido agrupar en intervalos.');
  const steps: string[] = [];
  steps.push(`1. Ordenar los datos: mínimo = ${fmt(mn)}, máximo = ${fmt(mx)}, n = ${n}.`);
  steps.push(`2. Rango: R = máx − mín = ${fmt(mx)} − ${fmt(mn)} = ${fmt(R)}.`);
  const rule = opts.rule ?? 'sturges';
  let k: number;
  if (rule === 'manual') {
    k = Math.max(1, Math.round(opts.k ?? 5));
    steps.push(`3. Número de intervalos elegido manualmente: k = ${k}.`);
  } else if (rule === 'raiz') {
    const raw = Math.sqrt(n);
    k = Math.max(1, Math.round(raw));
    steps.push(`3. Regla de la raíz: k = √n = √${n} ≈ ${fmt(raw)} → k = ${k}.`);
  } else {
    const raw = sturges(n);
    k = Math.max(1, Math.round(raw));
    steps.push(`3. Regla de Sturges: k = 1 + log₂(n) = 1 + 3,322·log₁₀(${n}) ≈ ${fmt(raw)} → k = ${k} (redondeo al entero más próximo).`);
  }
  const d = dataPrecision(s);
  const unit = 10 ** -d;
  let width: number;
  if (opts.width && opts.width > 0) {
    width = opts.width;
    steps.push(`4. Amplitud elegida: A = ${fmt(width)}.`);
  } else {
    const rawW = R / k;
    width = Math.ceil(rawW / unit - 1e-9) * unit;
    width = Number(width.toFixed(d));
    // Asegurar que k intervalos cubran el máximo
    steps.push(
      `4. Amplitud: A = R / k = ${fmt(R)} / ${k} ≈ ${fmt(rawW)}; se redondea hacia arriba a la unidad de medida (${fmt(unit)}) → A = ${fmt(width)}.`,
    );
  }
  const start = opts.start ?? mn;
  if (start > mn) return fail('El inicio del primer intervalo no puede ser mayor que el dato mínimo.');
  const intervals: ClassInterval[] = [];
  let lo = start;
  while (intervals.length < 200) {
    const up = Number((lo + width).toFixed(Math.max(d, 6)));
    intervals.push({ lower: lo, upper: up, closedRight: false });
    if (up >= mx) break;
    lo = up;
  }
  // El último intervalo se cierra por la derecha si su límite superior coincide con el máximo.
  const last = intervals[intervals.length - 1];
  if (Math.abs(last.upper - mx) < 1e-12) last.closedRight = true;
  steps.push(
    `5. Límites: se empieza en ${fmt(start)} y se suma A sucesivamente. Los intervalos son cerrados por la izquierda y abiertos por la derecha [Lᵢ; Lᵢ + A)${last.closedRight ? ', salvo el último, que se cierra para incluir el máximo' : ''}. Se obtienen ${intervals.length} intervalos.`,
  );
  steps.push('6. Marca de clase: xᵢ = (Lᵢ + Lₛ)/2. Se cuentan los datos de cada intervalo (fᵢ) y se acumulan.');
  const rows = buildRows(s, intervals);
  const counted = sum(rows.map((r) => r.fi));
  if (counted !== n) return fail('Error interno: no todos los datos quedaron dentro de algún intervalo.');
  steps.push(`7. Comprobación: Σfᵢ = ${counted} = n, y la última frecuencia relativa acumulada es 1.`);
  return ok({ rows, n, min: mn, max: mx, range: R, k: intervals.length, width, equalWidths: true, steps });
}

/** Tabla agrupada con límites personalizados (pueden tener amplitudes desiguales). */
export function groupedTableFromBreaks(xs: readonly number[], breaks: readonly number[]): Res<GroupedTable> {
  if (breaks.length < 2) return fail('Se necesitan al menos 2 límites.');
  for (let i = 1; i < breaks.length; i++) if (!(breaks[i] > breaks[i - 1])) return fail('Los límites deben ser estrictamente crecientes.');
  const s = sorted(xs);
  if (!s.length) return fail('No hay datos.');
  if (s[0] < breaks[0] || s[s.length - 1] > breaks[breaks.length - 1])
    return fail('Hay datos fuera de los límites indicados; amplía el primer o el último límite.');
  const intervals: ClassInterval[] = [];
  for (let i = 0; i < breaks.length - 1; i++) intervals.push({ lower: breaks[i], upper: breaks[i + 1], closedRight: i === breaks.length - 2 });
  const rows = buildRows(s, intervals);
  const widths = rows.map((r) => r.width);
  const equal = widths.every((w) => Math.abs(w - widths[0]) < 1e-9);
  return ok({
    rows,
    n: s.length,
    min: s[0],
    max: s[s.length - 1],
    range: s[s.length - 1] - s[0],
    k: rows.length,
    width: equal ? widths[0] : null,
    equalWidths: equal,
    steps: [
      'Intervalos definidos por el usuario.',
      equal ? 'Todas las amplitudes son iguales.' : 'Las amplitudes son desiguales: en el histograma la altura debe ser la densidad fᵢ/Aᵢ, no la frecuencia.',
    ],
  });
}

/** Tabla agrupada a partir de intervalos y frecuencias dadas (sin datos originales). */
export function groupedFromFrequencies(lowers: number[], uppers: number[], freqs: number[]): Res<GroupedTable> {
  if (!(lowers.length === uppers.length && uppers.length === freqs.length) || !lowers.length) return fail('Cada intervalo necesita límite inferior, superior y frecuencia.');
  for (let i = 0; i < lowers.length; i++) {
    if (!(uppers[i] > lowers[i])) return fail(`En el intervalo ${i + 1}, el límite superior debe ser mayor que el inferior.`);
    if (i > 0 && lowers[i] < uppers[i - 1] - 1e-12) return fail('Los intervalos no deben solaparse.');
    if (!Number.isInteger(freqs[i]) || freqs[i] < 0) return fail('Las frecuencias deben ser enteros no negativos.');
  }
  const n = sum(freqs);
  if (n === 0) return fail('No hay observaciones (Σfᵢ = 0).');
  const base = accumulate(lowers.map((l, i) => [intervalLabel({ lower: l, upper: uppers[i], closedRight: i === lowers.length - 1 }), freqs[i]] as [string, number]));
  const rows: GroupedRow[] = base.map((r, i) => {
    const width = uppers[i] - lowers[i];
    return { ...r, lower: lowers[i], upper: uppers[i], mark: (lowers[i] + uppers[i]) / 2, width, density: r.fi / width, closedRight: i === lowers.length - 1 };
  });
  const widths = rows.map((r) => r.width);
  const equal = widths.every((w) => Math.abs(w - widths[0]) < 1e-9);
  return ok({ rows, n, min: lowers[0], max: uppers[uppers.length - 1], range: uppers[uppers.length - 1] - lowers[0], k: rows.length, width: equal ? widths[0] : null, equalWidths: equal, steps: [] });
}

// ───────────── Medidas para datos agrupados (aproximaciones) ─────────────

export interface GroupedStats {
  mean: number;
  median: number;
  modes: number[]; // moda de Czuber para cada clase modal
  modalClasses: number[];
  varPop: number;
  varSample: number | null;
  sdPop: number;
  sdSample: number | null;
}

/** Media agrupada x̄ ≈ Σ fᵢ·xᵢ / n (xᵢ = marca de clase). Es una APROXIMACIÓN. */
export function groupedMean(rows: readonly GroupedRow[]): Res {
  const n = sum(rows.map((r) => r.fi));
  if (!n) return fail('Σfᵢ = 0.');
  return ok(sum(rows.map((r) => r.fi * r.mark)) / n);
}

/** Cuantil agrupado por interpolación lineal: Q = Lᵢ + ((p·n − Fᵢ₋₁)/fᵢ)·Aᵢ. */
export function groupedQuantile(rows: readonly GroupedRow[], p: number): Res<{ value: number; classIndex: number; explanation: string }> {
  const n = sum(rows.map((r) => r.fi));
  if (!n) return fail('Σfᵢ = 0.');
  if (!(p >= 0 && p <= 1)) return fail('p debe estar entre 0 y 1.');
  const target = p * n;
  let prevF = 0;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (r.Fi >= target - 1e-12 && r.fi > 0) {
      const value = r.lower + ((target - prevF) / r.fi) * r.width;
      return ok({
        value,
        classIndex: i,
        explanation: `p·n = ${fmt(target)} cae en la clase ${intervalLabel(r)} (primera con Fᵢ ≥ ${fmt(target)}). Q = ${fmt(r.lower)} + ((${fmt(target)} − ${fmt(prevF)}) / ${r.fi})·${fmt(r.width)} = ${fmt(value)}.`,
      });
    }
    prevF = r.Fi;
  }
  const last = rows[rows.length - 1];
  return ok({ value: last.upper, classIndex: rows.length - 1, explanation: 'El cuantil coincide con el límite superior.' });
}

/**
 * Moda agrupada (fórmula de Czuber): Mo = Lᵢ + d₁/(d₁ + d₂)·A, con d₁ = fᵢ − fᵢ₋₁, d₂ = fᵢ − fᵢ₊₁.
 * Con amplitudes desiguales se usan densidades. Si d₁ + d₂ = 0 se toma la marca de clase.
 */
export function groupedMode(rows: readonly GroupedRow[]): Res<{ modes: number[]; classes: number[] }> {
  if (!rows.length) return fail('Tabla vacía.');
  const h = rows.map((r) => r.density);
  const mx = Math.max(...h);
  if (mx === 0) return fail('Todas las frecuencias son 0.');
  const classes = h.map((v, i) => (v === mx ? i : -1)).filter((i) => i >= 0);
  if (classes.length === rows.length && rows.length > 1) return ok({ modes: [], classes: [] });
  const modes = classes.map((i) => {
    const d1 = h[i] - (i > 0 ? h[i - 1] : 0);
    const d2 = h[i] - (i < rows.length - 1 ? h[i + 1] : 0);
    return d1 + d2 === 0 ? rows[i].mark : rows[i].lower + (d1 / (d1 + d2)) * rows[i].width;
  });
  return ok({ modes, classes });
}

export function groupedVariance(rows: readonly GroupedRow[], kind: 'poblacional' | 'muestral'): Res {
  const n = sum(rows.map((r) => r.fi));
  const m = groupedMean(rows);
  if (!m.ok) return m;
  if (kind === 'muestral' && n < 2) return fail('La varianza muestral requiere n ≥ 2.');
  const ss = sum(rows.map((r) => r.fi * (r.mark - m.value) ** 2));
  return ok(ss / (kind === 'poblacional' ? n : n - 1));
}

export function groupedStats(rows: readonly GroupedRow[]): Res<GroupedStats> {
  const m = groupedMean(rows);
  if (!m.ok) return m;
  const med = groupedQuantile(rows, 0.5);
  const mo = groupedMode(rows);
  const vp = groupedVariance(rows, 'poblacional');
  const vs = groupedVariance(rows, 'muestral');
  if (!med.ok || !mo.ok || !vp.ok) return fail('No se pudieron calcular las medidas agrupadas.');
  return ok({
    mean: m.value,
    median: med.value.value,
    modes: mo.value.modes,
    modalClasses: mo.value.classes,
    varPop: vp.value,
    varSample: vs.ok ? vs.value : null,
    sdPop: Math.sqrt(vp.value),
    sdSample: vs.ok ? Math.sqrt(vs.value) : null,
  });
}

/** Diagrama de tallo y hojas. La unidad de hoja se elige automáticamente (o se indica). */
export function stemAndLeaf(xs: readonly number[], leafUnit?: number): Res<{ stems: { stem: string; leaves: number[] }[]; leafUnit: number; note: string }> {
  if (!xs.length) return fail('No hay datos.');
  const s = sorted(xs);
  let unit = leafUnit;
  if (!unit) {
    const R = s[s.length - 1] - s[0];
    const d = dataPrecision(s);
    unit = 10 ** -d;
    while (R / (unit * 10) > 15) unit *= 10;
  }
  // Las claves de tallo se guardan como texto para distinguir "−0" de "0" con datos negativos.
  const map = new Map<string, { order: number; leaves: number[] }>();
  for (const x of s) {
    const scaled = Math.round(x / unit);
    const neg = scaled < 0;
    const a = Math.abs(scaled);
    const stemAbs = Math.floor(a / 10);
    const key = (neg ? '−' : '') + stemAbs;
    const order = neg ? -stemAbs - 0.5 : stemAbs;
    if (!map.has(key)) map.set(key, { order, leaves: [] });
    map.get(key)!.leaves.push(a % 10);
  }
  const orders = [...map.values()].map((v) => v.order);
  const lo = Math.min(...orders);
  const hi = Math.max(...orders);
  const stems: { stem: string; leaves: number[] }[] = [];
  // Recorre tallos negativos (−k … −0) y positivos (0 … k) sin huecos.
  if (lo < 0) for (let k = Math.round(-lo - 0.5); k >= 0; k--) {
    const key = '−' + k;
    if (hi < 0 && -k - 0.5 > hi) continue;
    stems.push({ stem: key, leaves: (map.get(key)?.leaves ?? []).sort((a, b) => b - a) });
  }
  if (hi >= 0) for (let k = Math.max(0, Math.ceil(lo)); k <= hi; k++) stems.push({ stem: String(k), leaves: (map.get(String(k))?.leaves ?? []).sort((a, b) => a - b) });
  return ok({ stems, leafUnit: unit, note: `Clave: 3 | 4 representa ${fmt(34 * unit)}. Unidad de hoja = ${fmt(unit)}.` });
}
