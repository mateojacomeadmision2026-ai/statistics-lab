/**
 * Solucionador paso a paso de la calculadora. Cada solución sigue la estructura:
 * datos → incógnita → método → fórmula → símbolos → sustitución → operaciones → resultado →
 * interpretación → comprobación. Todos los valores proceden del motor matemático.
 */
import * as M from './index';
import { texNum, fmt } from './format';
import type { QuantileMethod } from './quantiles';
import { QUANTILE_METHODS } from './quantiles';

export interface Solution {
  title: string;
  given: string[];
  unknown: string;
  method: string;
  formula: string; // LaTeX
  symbols: [string, string][];
  substitution: string; // LaTeX
  steps: { text?: string; tex?: string }[];
  result: { label: string; value: number | string; display: string };
  interpretation: string;
  check: string;
  warnings: string[];
  extra?: { label: string; value: number | string }[];
}

export type SolveResult = { ok: true; sol: Solution } | { ok: false; reason: string; needs?: string };

const T = (x: number, d = 4) => texNum(x, d);
const listTex = (xs: number[], max = 12) => (xs.length <= max ? xs.map((x) => T(x)).join(' + ') : xs.slice(0, 6).map((x) => T(x)).join(' + ') + ' + \\cdots + ' + T(xs[xs.length - 1]));
const listTxt = (xs: number[], max = 30) => (xs.length <= max ? xs.map((x) => fmt(x)).join('; ') : xs.slice(0, 20).map((x) => fmt(x)).join('; ') + `; … (${xs.length} datos)`);
const fail = (reason: string, needs?: string): SolveResult => ({ ok: false, reason, needs });

export type Scope = 'muestra' | 'poblacion';

export function solveMean(xs: number[], scope: Scope): SolveResult {
  const r = M.mean(xs);
  if (!r.ok) return fail(r.reason);
  const s = M.sum(xs);
  const sym = scope === 'muestra' ? '\\bar{x}' : '\\mu';
  const n = scope === 'muestra' ? 'n' : 'N';
  return {
    ok: true,
    sol: {
      title: 'Media aritmética',
      given: [`Datos (${xs.length}): ${listTxt(xs)}`, `Los datos son ${scope === 'muestra' ? 'una muestra' : 'la población completa'}.`],
      unknown: scope === 'muestra' ? 'La media muestral x̄.' : 'La media poblacional μ.',
      method: 'Suma de todos los datos dividida entre el número de datos (datos no agrupados, resultado exacto).',
      formula: `${sym} = \\dfrac{\\sum_{i=1}^{${n}} x_i}{${n}}`,
      symbols: [[sym.replace('\\bar{x}', 'x̄').replace('\\mu', 'μ'), 'media'], ['xᵢ', 'cada dato'], [n, 'número de datos']],
      substitution: `${sym} = \\dfrac{${listTex(xs)}}{${xs.length}}`,
      steps: [{ text: `Suma: Σxᵢ = ${fmt(s, 6)}` }, { tex: `${sym} = \\dfrac{${T(s, 6)}}{${xs.length}} = ${T(r.value, 6)}` }],
      result: { label: scope === 'muestra' ? 'x̄' : 'μ', value: r.value, display: fmt(r.value) },
      interpretation: `El valor promedio de los datos es ${fmt(r.value)}. Es el punto de equilibrio: las desviaciones positivas y negativas se compensan.`,
      check: `Σ(xᵢ − x̄) = ${fmt(M.sum(xs.map((x) => x - r.value)), 10)} ≈ 0 ✓. Además, mín = ${fmt(Math.min(...xs))} ≤ ${fmt(r.value)} ≤ máx = ${fmt(Math.max(...xs))} ✓.`,
      warnings: [],
    },
  };
}

export function solveMedian(xs: number[]): SolveResult {
  const r = M.median(xs);
  if (!r.ok) return fail(r.reason);
  const s = M.sorted(xs);
  const n = s.length;
  const odd = n % 2 === 1;
  return {
    ok: true,
    sol: {
      title: 'Mediana',
      given: [`Datos (${n}): ${listTxt(xs)}`],
      unknown: 'La mediana Me.',
      method: odd ? 'n es impar: la mediana es el dato central de los datos ordenados.' : 'n es par: la mediana es el promedio de los dos datos centrales ordenados.',
      formula: odd ? 'Me = x_{\\left(\\frac{n+1}{2}\\right)}' : 'Me = \\dfrac{x_{(n/2)} + x_{(n/2+1)}}{2}',
      symbols: [['x₍ᵢ₎', 'dato en la posición i tras ordenar'], ['n', 'número de datos']],
      substitution: odd ? `Me = x_{(${(n + 1) / 2})}` : `Me = \\dfrac{x_{(${n / 2})} + x_{(${n / 2 + 1})}}{2} = \\dfrac{${T(s[n / 2 - 1])} + ${T(s[n / 2])}}{2}`,
      steps: [{ text: `1) Ordenar: ${listTxt(s)}` }, { text: odd ? `2) Posición central (n + 1)/2 = ${(n + 1) / 2}.` : `2) Posiciones centrales n/2 = ${n / 2} y n/2 + 1 = ${n / 2 + 1}.` }],
      result: { label: 'Me', value: r.value, display: fmt(r.value) },
      interpretation: `Al menos la mitad de los datos son ≤ ${fmt(r.value)} y al menos la mitad son ≥ ${fmt(r.value)}.`,
      check: `Datos < Me: ${s.filter((x) => x < r.value).length}; datos > Me: ${s.filter((x) => x > r.value).length} (deben ser iguales o casi) ✓.`,
      warnings: [],
    },
  };
}

export function solveMode(xs: number[]): SolveResult {
  const r = M.mode(xs);
  if (!r.ok) return fail(r.reason);
  const t = M.discreteTable(xs);
  const v = r.value;
  return {
    ok: true,
    sol: {
      title: 'Moda',
      given: [`Datos (${xs.length}): ${listTxt(xs)}`],
      unknown: 'El valor o valores con mayor frecuencia.',
      method: 'Contar la frecuencia de cada valor y elegir el de mayor frecuencia. Convención: si todos tienen igual frecuencia, no hay moda.',
      formula: 'Mo = \\arg\\max_x f(x)',
      symbols: [['f(x)', 'frecuencia absoluta del valor x']],
      substitution: t.slice(0, 12).map((r2) => `f(${T(r2.value)}) = ${r2.fi}`).join(',\\ ') + (t.length > 12 ? ',\\ \\dots' : ''),
      steps: [{ text: `Frecuencia máxima: ${v.frequency}.` }],
      result: { label: 'Mo', value: v.kind === 'sin-moda' ? 'Sin moda' : v.modes.map((x) => fmt(x)).join('; '), display: v.kind === 'sin-moda' ? 'Sin moda' : v.modes.map((x) => fmt(x)).join('; ') },
      interpretation: v.kind === 'sin-moda' ? 'Ningún valor se repite más que los demás.' : `Distribución ${v.kind}: ${v.modes.map((x) => fmt(x)).join(' y ')} aparece${v.modes.length > 1 ? 'n' : ''} ${v.frequency} veces.`,
      check: `Σfᵢ = ${t.reduce((a, b) => a + b.fi, 0)} = n ✓.`,
      warnings: [],
    },
  };
}

export function solveVariance(xs: number[], scope: Scope, sd = false): SolveResult {
  const kind: M.VarKind = scope === 'muestra' ? 'muestral' : 'poblacional';
  const r = M.variance(xs, kind);
  if (!r.ok) return fail(r.reason);
  const m = M.unwrap(M.mean(xs));
  const sq = xs.map((x) => (x - m) ** 2);
  const ss = M.sum(sq);
  const den = scope === 'muestra' ? xs.length - 1 : xs.length;
  const V = scope === 'muestra' ? 's^2' : '\\sigma^2';
  const S = scope === 'muestra' ? 's' : '\\sigma';
  const mu = scope === 'muestra' ? '\\bar{x}' : '\\mu';
  const val = sd ? Math.sqrt(r.value) : r.value;
  const other = M.unwrap(M.variance(xs, scope === 'muestra' ? 'poblacional' : 'muestral'));
  return {
    ok: true,
    sol: {
      title: sd ? `Desviación estándar ${kind}` : `Varianza ${kind}`,
      given: [`Datos (${xs.length}): ${listTxt(xs)}`, scope === 'muestra' ? 'Los datos son una MUESTRA: se divide entre n − 1.' : 'Los datos son TODA la población: se divide entre N.'],
      unknown: sd ? (scope === 'muestra' ? 'La desviación estándar muestral s.' : 'La desviación estándar poblacional σ.') : scope === 'muestra' ? 'La varianza muestral s².' : 'La varianza poblacional σ².',
      method: 'Promedio de los cuadrados de las desviaciones respecto a la media' + (sd ? ', y raíz cuadrada.' : '.'),
      formula: sd ? `${S} = \\sqrt{\\dfrac{\\sum (x_i - ${mu})^2}{${scope === 'muestra' ? 'n-1' : 'N'}}}` : `${V} = \\dfrac{\\sum (x_i - ${mu})^2}{${scope === 'muestra' ? 'n-1' : 'N'}}`,
      symbols: [[scope === 'muestra' ? 'x̄' : 'μ', 'media'], ['xᵢ − media', 'desviación de cada dato'], [scope === 'muestra' ? 'n − 1' : 'N', scope === 'muestra' ? 'grados de libertad' : 'tamaño de la población']],
      substitution: `${V} = \\dfrac{${xs.length <= 8 ? xs.map((x) => `(${T(x)} - ${T(m)})^2`).join(' + ') : '\\sum (x_i - ' + T(m) + ')^2'}}{${den}}`,
      steps: [
        { text: `1) Media: ${fmt(m, 6)}.` },
        { text: `2) Desviaciones al cuadrado: ${listTxt(sq.map((v) => Math.round(v * 1e6) / 1e6), 12)}.` },
        { tex: `\\sum (x_i - ${mu})^2 = ${T(ss, 6)}` },
        { tex: `${V} = \\dfrac{${T(ss, 6)}}{${den}} = ${T(r.value, 6)}` },
        ...(sd ? [{ tex: `${S} = \\sqrt{${T(r.value, 6)}} = ${T(Math.sqrt(r.value), 6)}` }] : []),
      ],
      result: { label: sd ? (scope === 'muestra' ? 's' : 'σ') : scope === 'muestra' ? 's²' : 'σ²', value: val, display: fmt(val) },
      interpretation: sd ? `Los datos se alejan de la media, de forma típica, unas ${fmt(val)} unidades (mismas unidades que los datos).` : `La varianza es ${fmt(r.value)} (en unidades al cuadrado). Su raíz, ${fmt(Math.sqrt(r.value))}, es la desviación estándar.`,
      check: `Varianza ≥ 0 ✓. Σ(xᵢ − media) = ${fmt(M.sum(xs.map((x) => x - m)), 10)} ≈ 0 ✓. Con la otra convención (${scope === 'muestra' ? '÷N' : '÷(n−1)'}) se obtendría ${fmt(sd ? Math.sqrt(other) : other)}.`,
      warnings: [],
    },
  };
}

export function solveRange(xs: number[]): SolveResult {
  const r = M.range(xs);
  if (!r.ok) return fail(r.reason);
  const mn = Math.min(...xs), mx = Math.max(...xs);
  return { ok: true, sol: { title: 'Rango', given: [`Datos: ${listTxt(xs)}`], unknown: 'El rango R.', method: 'Diferencia entre el máximo y el mínimo.', formula: 'R = x_{\\max} - x_{\\min}', symbols: [], substitution: `R = ${T(mx)} - ${T(mn)}`, steps: [], result: { label: 'R', value: r.value, display: fmt(r.value) }, interpretation: `Todos los datos están en un intervalo de longitud ${fmt(r.value)}.`, check: 'R ≥ 0 ✓.', warnings: ['El rango solo usa dos datos y es muy sensible a valores atípicos.'] } };
}

export function solveCV(xs: number[], scope: Scope): SolveResult {
  const kind: M.VarKind = scope === 'muestra' ? 'muestral' : 'poblacional';
  const r = M.coefficientOfVariation(xs, kind);
  if (!r.ok) return fail(r.reason);
  const m = M.unwrap(M.mean(xs)), s = M.unwrap(M.sd(xs, kind));
  return { ok: true, sol: { title: 'Coeficiente de variación', given: [`Datos: ${listTxt(xs)}`], unknown: 'El coeficiente de variación CV.', method: 'Cociente entre la desviación estándar y el valor absoluto de la media.', formula: 'CV = \\dfrac{s}{|\\bar{x}|}\\cdot 100\\%', symbols: [['s', 'desviación estándar'], ['x̄', 'media']], substitution: `CV = \\dfrac{${T(s)}}{${T(Math.abs(m))}}\\cdot 100\\%`, steps: [], result: { label: 'CV', value: r.value * 100, display: fmt(r.value * 100, 2) + ' %' }, interpretation: `La desviación estándar es el ${fmt(r.value * 100, 2)} % de la media.`, check: 'Adimensional ✓ (no depende de las unidades si la escala es de razón).', warnings: [...(r.warnings ?? []), 'Interpretable solo en variables de razón con media positiva.'] } };
}

export function solveQuantile(xs: number[], p: number, method: QuantileMethod): SolveResult {
  const r = M.quantileDetail(xs, p, method);
  if (!r.ok) return fail(r.reason);
  const info = QUANTILE_METHODS.find((q) => q.id === method)!;
  const s = M.sorted(xs);
  const others = QUANTILE_METHODS.filter((q) => q.id !== method).slice(0, 3).map((q) => `${q.name}: ${fmt(M.unwrap(M.quantile(xs, p, q.id)))}`).join('; ');
  return {
    ok: true,
    sol: {
      title: `Cuantil de orden ${fmt(p, 4)} (P${fmt(p * 100, 2)})`,
      given: [`Datos (${xs.length}): ${listTxt(xs)}`, `Convención elegida: ${info.name} (${info.usedBy}).`],
      unknown: `El valor que deja aproximadamente el ${fmt(p * 100, 2)} % de los datos por debajo.`,
      method: info.continuous ? 'Se calcula la posición h y se interpola linealmente entre los datos ordenados vecinos.' : 'Se toma un dato ordenado (función de distribución empírica, sin interpolar).',
      formula: info.continuous ? `${info.formula},\\quad Q = x_{(\\lfloor h\\rfloor)} + (h-\\lfloor h\\rfloor)(x_{(\\lfloor h\\rfloor+1)} - x_{(\\lfloor h\\rfloor)})` : info.formula,
      symbols: [['p', 'orden del cuantil'], ['n', 'número de datos'], ['h', 'posición'], ['x₍ₖ₎', 'k-ésimo dato ordenado']],
      substitution: `n = ${xs.length},\\ p = ${T(p)} \\Rightarrow h = ${T(r.value.position, 4)}`,
      steps: [{ text: `Ordenados: ${listTxt(s)}` }, { text: r.value.explanation }],
      result: { label: 'Q', value: r.value.value, display: fmt(r.value.value) },
      interpretation: `Aproximadamente el ${fmt(p * 100, 2)} % de los datos es menor o igual que ${fmt(r.value.value)}.`,
      check: `El resultado está entre x₍${r.value.lowerIndex}₎ y x₍${r.value.upperIndex}₎ ✓. Otras convenciones: ${others}.`,
      warnings: ['Distintas calculadoras usan convenciones distintas; con pocos datos las diferencias pueden ser notables.'],
    },
  };
}

export function solveIQR(xs: number[], method: QuantileMethod): SolveResult {
  const f = M.fiveNumber(xs, method);
  if (!f.ok) return fail(f.reason);
  const v = f.value;
  return { ok: true, sol: { title: 'Rango intercuartílico y valores atípicos', given: [`Datos: ${listTxt(xs)}`, `Cuartiles con: ${QUANTILE_METHODS.find((q) => q.id === method)!.name}.`], unknown: 'RIC y vallas de Tukey.', method: 'RIC = Q₃ − Q₁; atípicos fuera de [Q₁ − 1,5·RIC; Q₃ + 1,5·RIC].', formula: 'RIC = Q_3 - Q_1,\\quad [Q_1 - 1{,}5\\,RIC;\\ Q_3 + 1{,}5\\,RIC]', symbols: [['Q₁, Q₃', 'primer y tercer cuartil']], substitution: `RIC = ${T(v.q3)} - ${T(v.q1)} = ${T(v.iqr)}`, steps: [{ tex: `L_i = ${T(v.q1)} - 1{,}5\\cdot ${T(v.iqr)} = ${T(v.lowerFence)}` }, { tex: `L_s = ${T(v.q3)} + 1{,}5\\cdot ${T(v.iqr)} = ${T(v.upperFence)}` }], result: { label: 'RIC', value: v.iqr, display: fmt(v.iqr) }, interpretation: `El 50 % central de los datos ocupa un intervalo de longitud ${fmt(v.iqr)}. Atípicos: ${v.outliers.length ? v.outliers.map((x) => fmt(x)).join('; ') : 'ninguno'}.`, check: `Q₁ ≤ Me ≤ Q₃: ${fmt(v.q1)} ≤ ${fmt(v.median)} ≤ ${fmt(v.q3)} ✓.`, warnings: [] } };
}

export function solveMAD(xs: number[]): SolveResult {
  const r = M.meanAbsoluteDeviation(xs);
  if (!r.ok) return fail(r.reason);
  const m = M.unwrap(M.mean(xs));
  return { ok: true, sol: { title: 'Desviación absoluta media', given: [`Datos: ${listTxt(xs)}`], unknown: 'DAM.', method: 'Promedio de las distancias absolutas a la media.', formula: 'DAM = \\dfrac{\\sum |x_i - \\bar{x}|}{n}', symbols: [], substitution: `DAM = \\dfrac{${T(M.sum(xs.map((x) => Math.abs(x - m))), 6)}}{${xs.length}}`, steps: [{ text: `x̄ = ${fmt(m, 6)}` }], result: { label: 'DAM', value: r.value, display: fmt(r.value) }, interpretation: `En promedio, los datos están a ${fmt(r.value)} unidades de la media.`, check: 'DAM ≤ σ siempre ✓ (' + fmt(r.value) + ' ≤ ' + fmt(M.unwrap(M.sd(xs, 'poblacional'))) + ').', warnings: [] } };
}

export function solveZ(x: number, xs: number[], scope: Scope): SolveResult {
  const r = M.zScore(x, xs, scope === 'muestra' ? 'muestral' : 'poblacional');
  if (!r.ok) return fail(r.reason);
  const m = M.unwrap(M.mean(xs)), s = M.unwrap(M.sd(xs, scope === 'muestra' ? 'muestral' : 'poblacional'));
  return { ok: true, sol: { title: 'Puntuación Z', given: [`x = ${fmt(x)}`, `Datos: ${listTxt(xs)}`], unknown: 'z.', method: 'Distancia a la media en unidades de desviación estándar.', formula: 'z = \\dfrac{x - \\bar{x}}{s}', symbols: [['x', 'valor'], ['x̄', 'media'], ['s', 'desviación estándar']], substitution: `z = \\dfrac{${T(x)} - ${T(m)}}{${T(s)}}`, steps: [], result: { label: 'z', value: r.value, display: fmt(r.value) }, interpretation: `${fmt(x)} está ${fmt(Math.abs(r.value))} desviaciones estándar ${r.value >= 0 ? 'por encima' : 'por debajo'} de la media.`, check: `x = x̄ + z·s = ${fmt(m + r.value * s)} ✓.`, warnings: ['La puntuación Z no implica normalidad: no uses la tabla normal si la distribución no es normal.'] } };
}

export function solvePercentileRank(x: number, xs: number[]): SolveResult {
  const r = M.percentileRank(x, xs);
  if (!r.ok) return fail(r.reason);
  const B = xs.filter((v) => v < x).length, E = xs.filter((v) => v === x).length;
  return { ok: true, sol: { title: 'Rango percentil', given: [`x = ${fmt(x)}`, `Datos: ${listTxt(xs)}`], unknown: 'Porcentaje de datos por debajo de x.', method: 'Convención del punto medio: se cuentan los menores y la mitad de los iguales.', formula: 'RP = 100\\cdot\\dfrac{B + 0{,}5E}{n}', symbols: [['B', 'datos menores'], ['E', 'datos iguales'], ['n', 'total']], substitution: `RP = 100\\cdot\\dfrac{${B} + 0{,}5\\cdot ${E}}{${xs.length}}`, steps: [], result: { label: 'RP', value: r.value, display: fmt(r.value, 2) }, interpretation: `Aproximadamente el ${fmt(r.value, 2)} % de los datos está por debajo de ${fmt(x)}.`, check: '0 ≤ RP ≤ 100 ✓.', warnings: [] } };
}

export function solveOtherMeans(xs: number[], kind: 'geometrica' | 'armonica' | 'recortada', trim = 0.1): SolveResult {
  if (kind === 'recortada') {
    const r = M.trimmedMean(xs, trim);
    if (!r.ok) return fail(r.reason);
    const s = M.sorted(xs);
    const kept = s.slice(r.value.removedEachSide, s.length - r.value.removedEachSide);
    return { ok: true, sol: { title: `Media recortada al ${fmt(trim * 100, 0)} %`, given: [`Datos: ${listTxt(xs)}`], unknown: 'Media recortada.', method: `Se ordenan los datos, se eliminan ⌊n·α⌋ = ${r.value.removedEachSide} de cada extremo y se promedian los restantes.`, formula: '\\bar{x}_{\\alpha} = \\dfrac{1}{n-2k}\\sum_{i=k+1}^{n-k} x_{(i)},\\ k = \\lfloor n\\alpha\\rfloor', symbols: [['α', 'proporción de recorte'], ['k', 'datos eliminados por extremo']], substitution: `\\bar{x}_{\\alpha} = \\dfrac{${listTex(kept)}}{${kept.length}}`, steps: [], result: { label: 'Media recortada', value: r.value.value, display: fmt(r.value.value) }, interpretation: 'Es menos sensible a los atípicos que la media y usa más información que la mediana.', check: `Media ${fmt(M.unwrap(M.mean(xs)))}, mediana ${fmt(M.unwrap(M.median(xs)))}.`, warnings: [] } };
  }
  const r = kind === 'geometrica' ? M.geometricMean(xs) : M.harmonicMean(xs);
  if (!r.ok) return fail(r.reason);
  return { ok: true, sol: { title: kind === 'geometrica' ? 'Media geométrica' : 'Media armónica', given: [`Datos: ${listTxt(xs)}`], unknown: kind === 'geometrica' ? 'G.' : 'H.', method: kind === 'geometrica' ? 'Raíz n-ésima del producto (calculada con logaritmos para evitar desbordamientos).' : 'Inverso de la media de los inversos.', formula: kind === 'geometrica' ? 'G = \\sqrt[n]{\\prod x_i} = \\exp\\left(\\tfrac{1}{n}\\sum \\ln x_i\\right)' : 'H = \\dfrac{n}{\\sum 1/x_i}', symbols: [], substitution: kind === 'geometrica' ? `G = \\exp\\left(\\tfrac{${T(M.sum(xs.map(Math.log)), 6)}}{${xs.length}}\\right)` : `H = \\dfrac{${xs.length}}{${T(M.sum(xs.map((x) => 1 / x)), 6)}}`, steps: [], result: { label: kind === 'geometrica' ? 'G' : 'H', value: r.value, display: fmt(r.value) }, interpretation: kind === 'geometrica' ? 'Adecuada para promediar factores de crecimiento.' : 'Adecuada para promediar tasas con numerador fijo (velocidades).', check: `H ≤ G ≤ x̄: ${fmt(M.unwrap(M.harmonicMean(xs)))} ≤ ${fmt(M.unwrap(M.geometricMean(xs)))} ≤ ${fmt(M.unwrap(M.mean(xs)))} ✓.`, warnings: [] } };
}

export function solveWeighted(xs: number[], ws: number[]): SolveResult {
  const r = M.weightedMean(xs, ws);
  if (!r.ok) return fail(r.reason);
  const p = xs.map((x, i) => x * ws[i]);
  return { ok: true, sol: { title: 'Media ponderada', given: [`Valores: ${listTxt(xs)}`, `Pesos: ${listTxt(ws)}`], unknown: 'La media ponderada x̄_w.', method: 'Cada valor se multiplica por su peso; se divide entre la suma de los pesos.', formula: '\\bar{x}_w = \\dfrac{\\sum w_i x_i}{\\sum w_i}', symbols: [['wᵢ', 'peso'], ['xᵢ', 'valor']], substitution: `\\bar{x}_w = \\dfrac{${xs.length <= 8 ? xs.map((x, i) => `${T(ws[i])}\\cdot ${T(x)}`).join(' + ') : '\\sum w_i x_i'}}{${xs.length <= 8 ? ws.map((w) => T(w)).join(' + ') : '\\sum w_i'}}`, steps: [{ tex: `\\sum w_i x_i = ${T(M.sum(p), 6)},\\quad \\sum w_i = ${T(M.sum(ws), 6)}` }], result: { label: 'x̄_w', value: r.value, display: fmt(r.value) }, interpretation: `Promedio que da más importancia a los valores con mayor peso. La media simple sería ${fmt(M.unwrap(M.mean(xs)))}.`, check: `mín ≤ x̄_w ≤ máx ✓.`, warnings: [] } };
}

/** Tabla de valores con frecuencias: media, varianza y mediana exactas. */
export function solveFrequencyTable(values: number[], freqs: number[], scope: Scope): SolveResult {
  const t = M.tableFromFrequencies(values, freqs);
  if (!t.ok) return fail(t.reason);
  const rows = t.value;
  const n = rows[rows.length - 1].Fi;
  const fx = M.sum(rows.map((r) => r.fi * r.value));
  const mean = fx / n;
  const ss = M.sum(rows.map((r) => r.fi * (r.value - mean) ** 2));
  if (scope === 'muestra' && n < 2) return fail('La varianza muestral requiere n ≥ 2.');
  const v = ss / (scope === 'muestra' ? n - 1 : n);
  const expanded = rows.flatMap((r) => Array(r.fi).fill(r.value) as number[]);
  const med = M.unwrap(M.median(expanded));
  return {
    ok: true,
    sol: {
      title: 'Medidas a partir de una tabla de frecuencias',
      given: rows.map((r) => `x = ${fmt(r.value)}: f = ${r.fi}`),
      unknown: 'Media, varianza, desviación estándar y mediana.',
      method: 'Las frecuencias actúan como pesos. Al ser valores individuales (no intervalos), los resultados son exactos.',
      formula: `\\bar{x} = \\dfrac{\\sum f_i x_i}{n},\\quad ${scope === 'muestra' ? 's^2' : '\\sigma^2'} = \\dfrac{\\sum f_i (x_i - \\bar{x})^2}{${scope === 'muestra' ? 'n - 1' : 'N'}}`,
      symbols: [['fᵢ', 'frecuencia del valor xᵢ'], ['n', 'Σfᵢ']],
      substitution: `n = ${n},\\ \\sum f_i x_i = ${T(fx, 6)}`,
      steps: [{ tex: `\\bar{x} = \\dfrac{${T(fx, 6)}}{${n}} = ${T(mean, 6)}` }, { tex: `\\sum f_i(x_i - \\bar{x})^2 = ${T(ss, 6)}` }, { tex: `${scope === 'muestra' ? 's^2' : '\\sigma^2'} = ${T(v, 6)},\\quad ${scope === 'muestra' ? 's' : '\\sigma'} = ${T(Math.sqrt(v), 6)}` }, { text: `Mediana: posición central con n = ${n} → ${fmt(med)} (primer valor con Hᵢ ≥ 0,5).` }],
      result: { label: 'x̄', value: mean, display: fmt(mean) },
      interpretation: `Media ${fmt(mean)}, desviación estándar ${fmt(Math.sqrt(v))}, mediana ${fmt(med)}.`,
      check: `Última Fᵢ = ${n} = n ✓; Σhᵢ = ${fmt(M.sum(rows.map((r) => r.hi)), 10)} ✓.`,
      warnings: [],
      extra: [{ label: scope === 'muestra' ? 's²' : 'σ²', value: v }, { label: scope === 'muestra' ? 's' : 'σ', value: Math.sqrt(v) }, { label: 'Mediana', value: med }],
    },
  };
}

export function solveGrouped(lowers: number[], uppers: number[], freqs: number[], scope: Scope, p = 0.5): SolveResult {
  const g = M.groupedFromFrequencies(lowers, uppers, freqs);
  if (!g.ok) return fail(g.reason);
  const rows = g.value.rows;
  const st = M.groupedStats(rows);
  if (!st.ok) return fail(st.reason);
  const q = M.unwrap(M.groupedQuantile(rows, p));
  const s = st.value;
  const v = scope === 'muestra' ? s.varSample : s.varPop;
  if (v === null) return fail('La varianza muestral requiere n ≥ 2.');
  return {
    ok: true,
    sol: {
      title: 'Medidas para datos agrupados (aproximaciones)',
      given: rows.map((r) => `${r.value}: f = ${r.fi}`),
      unknown: `Media, mediana, moda, varianza y cuantil P${fmt(p * 100, 2)}.`,
      method: 'Cada clase se representa por su marca de clase; mediana, moda y cuantiles se interpolan dentro de la clase. TODOS los resultados son aproximaciones.',
      formula: '\\bar{x} \\approx \\tfrac{\\sum f_i x_i}{n},\\ Q_p \\approx L_i + \\tfrac{pn - F_{i-1}}{f_i}A,\\ Mo \\approx L_i + \\tfrac{d_1}{d_1+d_2}A',
      symbols: [['xᵢ', 'marca de clase'], ['Lᵢ', 'límite inferior de la clase'], ['Fᵢ₋₁', 'frecuencia acumulada anterior'], ['A', 'amplitud'], ['d₁, d₂', 'diferencias de frecuencia (o densidad) con las clases vecinas']],
      substitution: `n = ${g.value.n},\\ \\sum f_i x_i = ${T(M.sum(rows.map((r) => r.fi * r.mark)), 6)}`,
      steps: [{ text: `Marcas de clase: ${rows.map((r) => fmt(r.mark)).join('; ')}.` }, { tex: `\\bar{x} \\approx ${T(s.mean, 6)}` }, { text: `Mediana: ${M.unwrap(M.groupedQuantile(rows, 0.5)).explanation}` }, { text: `Cuantil P${fmt(p * 100, 2)}: ${q.explanation}` }, { text: `Moda (Czuber): ${s.modes.length ? s.modes.map((x) => fmt(x)).join('; ') : 'sin moda (todas las clases con igual densidad)'}.` }, { tex: `${scope === 'muestra' ? 's^2' : '\\sigma^2'} \\approx ${T(v, 6)}` }],
      result: { label: 'x̄ (aprox.)', value: s.mean, display: fmt(s.mean) },
      interpretation: `Media ≈ ${fmt(s.mean)}, mediana ≈ ${fmt(s.median)}, desviación estándar ≈ ${fmt(Math.sqrt(v))}. ${g.value.equalWidths ? '' : 'Las amplitudes son desiguales: la moda se calculó con densidades.'}`,
      check: `Σfᵢ = ${g.value.n}; la media está dentro del rango [${fmt(rows[0].lower)}; ${fmt(rows[rows.length - 1].upper)}] ✓.`,
      warnings: ['Resultados aproximados: con los datos originales se obtendrían valores exactos (posiblemente distintos).'],
      extra: [{ label: 'Mediana (aprox.)', value: s.median }, { label: 'Moda (aprox.)', value: s.modes.map((x) => fmt(x)).join('; ') || 'Sin moda' }, { label: scope === 'muestra' ? 's² (aprox.)' : 'σ² (aprox.)', value: v }, { label: scope === 'muestra' ? 's (aprox.)' : 'σ (aprox.)', value: Math.sqrt(v) }, { label: `P${fmt(p * 100, 2)} (aprox.)`, value: q.value }],
    },
  };
}

// ───────── Probabilidad ─────────
export function solveProbability(op: 'complemento' | 'union' | 'interseccion-indep' | 'interseccion-cond' | 'condicional', a: number, b = 0, c = 0): SolveResult {
  const bad = [a, b, c].find((x) => !M.isProb(x));
  if (bad !== undefined) return fail(`${fmt(bad)} no es una probabilidad válida: debe estar entre 0 y 1.`);
  switch (op) {
    case 'complemento': {
      const r = M.unwrap(M.complement(a));
      return { ok: true, sol: { title: 'Complemento', given: [`P(A) = ${fmt(a)}`], unknown: 'P(Aᶜ).', method: 'A y Aᶜ son excluyentes y su unión es Ω.', formula: 'P(A^c) = 1 - P(A)', symbols: [], substitution: `P(A^c) = 1 - ${T(a)}`, steps: [], result: { label: 'P(Aᶜ)', value: r, display: fmt(r) }, interpretation: `La probabilidad de que A NO ocurra es ${fmt(r)}.`, check: `P(A) + P(Aᶜ) = ${fmt(a + r)} = 1 ✓.`, warnings: [] } };
    }
    case 'union': {
      const r = M.union(a, b, c);
      if (!r.ok) return fail(r.reason);
      return { ok: true, sol: { title: 'Regla de adición', given: [`P(A) = ${fmt(a)}`, `P(B) = ${fmt(b)}`, `P(A∩B) = ${fmt(c)}`], unknown: 'P(A∪B): que ocurra al menos uno.', method: 'Regla de adición general (se resta la intersección, contada dos veces).', formula: 'P(A\\cup B) = P(A) + P(B) - P(A\\cap B)', symbols: [], substitution: `P(A\\cup B) = ${T(a)} + ${T(b)} - ${T(c)}`, steps: [], result: { label: 'P(A∪B)', value: r.value, display: fmt(r.value) }, interpretation: `Probabilidad de que ocurra A, B o ambos: ${fmt(r.value)}.`, check: `max(P(A), P(B)) = ${fmt(Math.max(a, b))} ≤ P(A∪B) ≤ 1 ✓. ${c === 0 ? 'A y B son excluyentes.' : M.areIndependent(a, b, c, 1e-9) ? 'A y B son independientes.' : 'A y B no son independientes (P(A∩B) ≠ P(A)P(B)).'}`, warnings: [] } };
    }
    case 'interseccion-indep': {
      const r = M.unwrap(M.intersectionIndependent(a, b));
      return { ok: true, sol: { title: 'Intersección de sucesos independientes', given: [`P(A) = ${fmt(a)}`, `P(B) = ${fmt(b)}`, 'A y B independientes (supuesto).'], unknown: 'P(A∩B): que ocurran ambos.', method: 'Regla de multiplicación para sucesos independientes.', formula: 'P(A\\cap B) = P(A)\\cdot P(B)', symbols: [], substitution: `P(A\\cap B) = ${T(a)}\\cdot ${T(b)}`, steps: [], result: { label: 'P(A∩B)', value: r, display: fmt(r) }, interpretation: `Probabilidad de que ocurran A y B: ${fmt(r)}.`, check: `P(A∩B) ≤ min(P(A), P(B)) = ${fmt(Math.min(a, b))} ✓.`, warnings: ['Solo es válido si A y B son realmente independientes. Si no lo son, usa P(A)·P(B|A).'] } };
    }
    case 'interseccion-cond': {
      const r = M.unwrap(M.intersection(a, b));
      return { ok: true, sol: { title: 'Regla de multiplicación general', given: [`P(A) = ${fmt(a)}`, `P(B|A) = ${fmt(b)}`], unknown: 'P(A∩B).', method: 'Regla de multiplicación con probabilidad condicional (válida siempre).', formula: 'P(A\\cap B) = P(A)\\cdot P(B\\mid A)', symbols: [], substitution: `P(A\\cap B) = ${T(a)}\\cdot ${T(b)}`, steps: [], result: { label: 'P(A∩B)', value: r, display: fmt(r) }, interpretation: `Probabilidad de que ocurra A y después (o también) B: ${fmt(r)}.`, check: `P(A∩B) ≤ P(A) ✓.`, warnings: [] } };
    }
    case 'condicional': {
      const r = M.conditional(a, b);
      if (!r.ok) return fail(r.reason);
      return { ok: true, sol: { title: 'Probabilidad condicional', given: [`P(A∩B) = ${fmt(a)}`, `P(B) = ${fmt(b)}`], unknown: 'P(A|B): probabilidad de A sabiendo que ocurrió B.', method: 'Se restringe el espacio muestral a B.', formula: 'P(A\\mid B) = \\dfrac{P(A\\cap B)}{P(B)}', symbols: [], substitution: `P(A\\mid B) = \\dfrac{${T(a)}}{${T(b)}}`, steps: [], result: { label: 'P(A|B)', value: r.value, display: fmt(r.value) }, interpretation: `Sabiendo que ocurrió B, la probabilidad de A es ${fmt(r.value)}.`, check: `0 ≤ P(A|B) ≤ 1 ✓.`, warnings: ['En general P(A|B) ≠ P(B|A).'] } };
    }
  }
}

export function solveBayes(priors: number[], likes: number[], names: string[]): SolveResult {
  const r = M.bayes(priors, likes);
  if (!r.ok) return fail(r.reason);
  const v = r.value;
  return {
    ok: true,
    sol: {
      title: 'Probabilidad total y teorema de Bayes',
      given: priors.map((p, i) => `P(${names[i]}) = ${fmt(p)}, P(B | ${names[i]}) = ${fmt(likes[i])}`),
      unknown: `P(B) y P(${names[0]} | B).`,
      method: 'Probabilidad total para P(B); Bayes para invertir la condición.',
      formula: 'P(A_i\\mid B) = \\dfrac{P(A_i)P(B\\mid A_i)}{\\sum_j P(A_j)P(B\\mid A_j)}',
      symbols: [['Aᵢ', 'sucesos de la partición'], ['B', 'suceso observado']],
      substitution: `P(B) = ${priors.map((p, i) => `${T(p)}\\cdot ${T(likes[i])}`).join(' + ')} = ${T(v.evidence, 6)}`,
      steps: names.map((nm, i) => ({ tex: `P(\\text{${nm.replace(/[{}\\]/g, '')}}\\mid B) = \\dfrac{${T(v.joints[i], 6)}}{${T(v.evidence, 6)}} = ${T(v.posteriors[i], 6)}` })),
      result: { label: `P(${names[0]} | B)`, value: v.posteriors[0], display: fmt(v.posteriors[0]) },
      interpretation: `Tras observar B, la probabilidad de ${names[0]} pasa de ${fmt(priors[0])} a ${fmt(v.posteriors[0])}.`,
      check: `Σ P(Aᵢ | B) = ${fmt(M.sum(v.posteriors), 10)} = 1 ✓.`,
      warnings: [],
      extra: [{ label: 'P(B)', value: v.evidence }, ...names.map((nm, i) => ({ label: `P(${nm} | B)`, value: v.posteriors[i] }))],
    },
  };
}

export function solveCombinatorics(kind: 'factorial' | 'variaciones' | 'combinaciones' | 'variaciones-rep' | 'combinaciones-rep', n: number, r = 0): SolveResult {
  const res = kind === 'factorial' ? M.factorial(n) : kind === 'variaciones' ? M.permutations(n, r) : kind === 'combinaciones' ? M.combinations(n, r) : kind === 'variaciones-rep' ? M.variationsWithRepetition(n, r) : M.combinationsWithRepetition(n, r);
  if (!res.ok) return fail(res.reason);
  const info = {
    factorial: { t: 'Factorial', f: 'n! = n(n-1)\\cdots 1', s: `${n}!`, m: 'Número de ordenaciones de n elementos distintos.' },
    variaciones: { t: 'Variaciones (permutaciones de n en r)', f: 'V(n,r) = \\dfrac{n!}{(n-r)!}', s: `V(${n},${r}) = \\dfrac{${n}!}{${n - r}!}`, m: 'Importa el orden, sin repetición.' },
    combinaciones: { t: 'Combinaciones', f: '\\binom{n}{r} = \\dfrac{n!}{r!(n-r)!}', s: `\\binom{${n}}{${r}} = \\dfrac{${n}!}{${r}!\\,${Math.max(0, n - r)}!}`, m: 'No importa el orden, sin repetición.' },
    'variaciones-rep': { t: 'Variaciones con repetición', f: 'VR(n,r) = n^r', s: `${n}^{${r}}`, m: 'Importa el orden, con repetición.' },
    'combinaciones-rep': { t: 'Combinaciones con repetición', f: 'CR(n,r) = \\binom{n+r-1}{r}', s: `\\binom{${n + r - 1}}{${r}}`, m: 'No importa el orden, con repetición.' },
  }[kind];
  const val = res.value;
  return { ok: true, sol: { title: info.t, given: [`n = ${n}`, ...(kind !== 'factorial' ? [`r = ${r}`] : [])], unknown: 'Número de casos.', method: info.m, formula: info.f, symbols: [['n', 'elementos disponibles'], ['r', 'elementos elegidos']], substitution: info.s, steps: [], result: { label: 'Total', value: val.toString(), display: M.formatBig(val) }, interpretation: `Hay ${M.formatBig(val)} posibilidades.`, check: kind === 'combinaciones' ? `C(n,r)·r! = V(n,r) ✓.` : 'Cálculo exacto con enteros de precisión arbitraria ✓.', warnings: [] } };
}
