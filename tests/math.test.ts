import { describe, it, expect } from 'vitest';
import * as M from '../src/core/math';

const v = <T>(r: M.Res<T>) => M.unwrap(r);

describe('Casos de referencia obligatorios: 2, 4, 4, 6, 8', () => {
  const xs = [2, 4, 4, 6, 8];
  it('media 4,8', () => expect(v(M.mean(xs))).toBeCloseTo(4.8, 12));
  it('mediana 4', () => expect(v(M.median(xs))).toBe(4));
  it('moda 4', () => expect(v(M.mode(xs)).modes).toEqual([4]));
  it('rango 6', () => expect(v(M.range(xs))).toBe(6));
  it('varianza poblacional 4,16', () => expect(v(M.variance(xs, 'poblacional'))).toBeCloseTo(4.16, 12));
  it('varianza muestral 5,2', () => expect(v(M.variance(xs, 'muestral'))).toBeCloseTo(5.2, 12));
  it('DE poblacional ≈ 2,039608', () => expect(v(M.sd(xs, 'poblacional'))).toBeCloseTo(2.039608, 6));
  it('DE muestral ≈ 2,280351', () => expect(v(M.sd(xs, 'muestral'))).toBeCloseTo(2.280351, 6));
});

describe('Casos de referencia: 1, 2, 3, 4, 5', () => {
  const xs = [1, 2, 3, 4, 5];
  it('media 3', () => expect(v(M.mean(xs))).toBe(3));
  it('mediana 3', () => expect(v(M.median(xs))).toBe(3));
  it('rango 4', () => expect(v(M.range(xs))).toBe(4));
  it('varianza poblacional 2', () => expect(v(M.variance(xs, 'poblacional'))).toBeCloseTo(2, 12));
  it('varianza muestral 2,5', () => expect(v(M.variance(xs, 'muestral'))).toBeCloseTo(2.5, 12));
  it('sin moda (convención: todas las frecuencias iguales)', () => expect(v(M.mode(xs)).kind).toBe('sin-moda'));
});

describe('Probabilidad clásica de referencia', () => {
  it('dado: P(6) = 1/6', () => {
    const r = M.laplace([1, 2, 3, 4, 5, 6], (o) => o === 6);
    expect(r.p.toString()).toBe('1/6');
  });
  it('dado: P(par) = 1/2', () => expect(M.laplace([1, 2, 3, 4, 5, 6], (o) => o % 2 === 0).p.toString()).toBe('1/2'));
  const coins = M.enumerateProduct(2, 2); // 1 = cara, 2 = cruz
  const heads = (o: number[]) => o.filter((x) => x === 1).length;
  it('dos monedas: exactamente una cara = 1/2', () => expect(M.laplace(coins, (o) => heads(o) === 1).p.toString()).toBe('1/2'));
  it('dos monedas: dos caras = 1/4', () => expect(M.laplace(coins, (o) => heads(o) === 2).p.toString()).toBe('1/4'));
  it('dos monedas: al menos una cara = 3/4', () => expect(M.laplace(coins, (o) => heads(o) >= 1).p.toString()).toBe('3/4'));
  it('P(A) + P(Aᶜ) = 1', () => {
    for (const p of [0, 0.1, 0.33, 0.5, 0.999, 1]) expect(p + v(M.complement(p))).toBeCloseTo(1, 15);
    const a = M.laplace(coins, (o) => heads(o) >= 1).p;
    expect(a.add(a.complement()).toString()).toBe('1');
  });
});

describe('Casos límite y operaciones indefinidas', () => {
  it('conjunto vacío → indefinido (no 0)', () => {
    expect(M.mean([]).ok).toBe(false);
    expect(M.median([]).ok).toBe(false);
    expect(M.variance([], 'poblacional').ok).toBe(false);
  });
  it('un solo dato: varianza poblacional 0, muestral indefinida', () => {
    expect(v(M.variance([7], 'poblacional'))).toBe(0);
    expect(M.variance([7], 'muestral').ok).toBe(false);
  });
  it('datos constantes: varianza 0, Z indefinida', () => {
    expect(v(M.variance([3, 3, 3], 'muestral'))).toBe(0);
    expect(M.zScore(3, [3, 3, 3], 'muestral').ok).toBe(false);
  });
  it('CV con media 0 indefinido; advertencias con negativos', () => {
    expect(M.coefficientOfVariation([-1, 1], 'muestral').ok).toBe(false);
    const r = M.coefficientOfVariation([-1, 2, 5], 'muestral');
    expect(r.ok && r.warnings && r.warnings.length > 0).toBe(true);
  });
  it('estabilidad numérica: desplazamiento grande', () => {
    const big = [1e9 + 4, 1e9 + 7, 1e9 + 13, 1e9 + 16];
    expect(v(M.variance(big, 'muestral'))).toBeCloseTo(30, 6);
  });
  it('varianzas nunca negativas', () => {
    const rng = M.createRng('var');
    for (let t = 0; t < 200; t++) {
      const xs = Array.from({ length: rng.int(1, 30) }, () => rng.normal(rng.int(-1000, 1000), 0.001 + rng.next()));
      expect(v(M.variance(xs, 'poblacional'))).toBeGreaterThanOrEqual(0);
    }
  });
  it('valores negativos y decimales', () => {
    expect(v(M.mean([-1.5, 2.5, -3]))).toBeCloseTo(-2 / 3, 12);
    expect(v(M.median([-1.5, 2.5, -3, 4]))).toBeCloseTo(0.5, 12);
  });
  it('media ponderada', () => {
    expect(v(M.weightedMean([7, 8, 9], [2, 3, 5]))).toBeCloseTo((14 + 24 + 45) / 10, 12);
    expect(M.weightedMean([1, 2], [0, 0]).ok).toBe(false);
    expect(M.weightedMean([1, 2], [-1, 2]).ok).toBe(false);
  });
  it('modas bimodal y multimodal', () => {
    expect(v(M.mode([1, 1, 2, 2, 3])).kind).toBe('bimodal');
    expect(v(M.mode([1, 1, 2, 2, 3, 3, 4])).kind).toBe('multimodal');
    expect(v(M.mode([5, 5, 5])).modes).toEqual([5]);
  });
  it('medias geométrica, armónica y recortada', () => {
    expect(v(M.geometricMean([1, 4, 16]))).toBeCloseTo(4, 12);
    expect(v(M.harmonicMean([1, 2, 4]))).toBeCloseTo(3 / 1.75, 12);
    expect(M.geometricMean([0, 1]).ok).toBe(false);
    expect(v(M.trimmedMean([1, 2, 3, 4, 100], 0.2)).value).toBeCloseTo(3, 12);
  });
  it('desviación absoluta media', () => expect(v(M.meanAbsoluteDeviation([2, 4, 4, 6, 8]))).toBeCloseTo(1.76, 12));
  it('transformaciones lineales: media a+b·x̄, DE |b|·s', () => {
    const xs = [2, 4, 4, 6, 8];
    const ys = M.linearTransform(xs, 10, -3);
    expect(v(M.mean(ys))).toBeCloseTo(10 - 3 * 4.8, 12);
    expect(v(M.sd(ys, 'muestral'))).toBeCloseTo(3 * v(M.sd(xs, 'muestral')), 12);
  });
  it('rango percentil', () => expect(v(M.percentileRank(4, [2, 4, 4, 6, 8]))).toBeCloseTo(40, 12));
});

describe('Cuantiles según convención', () => {
  const xs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  it('tipo 7 (Excel PERCENTIL.INC / R)', () => {
    expect(v(M.quantile(xs, 0.25, 'tipo7'))).toBeCloseTo(3.25, 12);
    expect(v(M.quantile(xs, 0.75, 'tipo7'))).toBeCloseTo(7.75, 12);
  });
  it('tipo 6 ((n+1)p)', () => {
    expect(v(M.quantile(xs, 0.25, 'tipo6'))).toBeCloseTo(2.75, 12);
    expect(v(M.quantile(xs, 0.75, 'tipo6'))).toBeCloseTo(8.25, 12);
  });
  it('tipo 1 y 2', () => {
    expect(v(M.quantile(xs, 0.25, 'tipo1'))).toBe(3);
    expect(v(M.quantile(xs, 0.5, 'tipo2'))).toBe(5.5);
    expect(v(M.quantile(xs, 0.5, 'tipo1'))).toBe(5);
  });
  it('valores de R para tipos 4, 5, 8, 9 (p = 0,1)', () => {
    // quantile(1:10, 0.1, type = k) en R: t4 = 1, t5 = 1.5, t8 = 1.366667, t9 = 1.4 (h = np + p/4 + 3/8)
    expect(v(M.quantile(xs, 0.1, 'tipo4'))).toBeCloseTo(1, 10);
    expect(v(M.quantile(xs, 0.1, 'tipo5'))).toBeCloseTo(1.5, 10);
    expect(v(M.quantile(xs, 0.1, 'tipo8'))).toBeCloseTo(1.366667, 5);
    expect(v(M.quantile(xs, 0.1, 'tipo9'))).toBeCloseTo(1.4, 10);
  });
  it('mediana tipo 7 = mediana usual', () => {
    for (const d of [[3, 1, 2], [4, 1, 3, 2], [5]]) expect(v(M.quantile(d, 0.5, 'tipo7'))).toBe(v(M.median(d)));
  });
  it('bisagras de Tukey', () => {
    expect(v(M.tukeyHinges([1, 2, 3, 4, 5, 6, 7]))).toEqual({ q1: 2.5, q2: 4, q3: 5.5 });
  });
  it('atípicos por 1,5·RIC', () => {
    const f = v(M.fiveNumber([1, 2, 3, 4, 5, 6, 7, 8, 9, 50], 'tipo7'));
    expect(f.outliers).toEqual([50]);
    expect(f.whiskerHigh).toBe(9);
  });
});

describe('Tablas de frecuencia', () => {
  const rng = M.createRng('tablas');
  it('Σhᵢ = 1 y Fₖ = n (no agrupadas)', () => {
    for (let t = 0; t < 50; t++) {
      const xs = Array.from({ length: rng.int(1, 80) }, () => rng.int(0, 12));
      const tab = M.discreteTable(xs);
      expect(tab[tab.length - 1].Fi).toBe(xs.length);
      expect(tab.reduce((a, r) => a + r.hi, 0)).toBeCloseTo(1, 12);
      expect(tab[tab.length - 1].Hi).toBeCloseTo(1, 12);
    }
  });
  it('agrupadas: todos los datos contados y última fila cerrada', () => {
    for (let t = 0; t < 60; t++) {
      const xs = Array.from({ length: rng.int(5, 200) }, () => Math.round(rng.normal(50, 12) * 10) / 10);
      const g = v(M.groupedTable(xs));
      expect(g.rows.reduce((a, r) => a + r.fi, 0)).toBe(xs.length);
      expect(g.rows[g.rows.length - 1].Fi).toBe(xs.length);
      expect(g.rows.reduce((a, r) => a + r.hi, 0)).toBeCloseTo(1, 12);
      expect(g.rows[0].lower).toBeLessThanOrEqual(Math.min(...xs));
      expect(g.rows[g.rows.length - 1].upper).toBeGreaterThanOrEqual(Math.max(...xs));
    }
  });
  it('Sturges con n = 50 → 7 intervalos', () => expect(Math.round(M.sturges(50))).toBe(7));
  it('frecuencias negativas o no enteras rechazadas', () => {
    expect(M.tableFromFrequencies([1, 2], [3, -1]).ok).toBe(false);
    expect(M.tableFromFrequencies([1, 2], [3, 1.5]).ok).toBe(false);
    expect(M.groupedFromFrequencies([0, 10], [10, 20], [2, -1]).ok).toBe(false);
  });
  it('medidas agrupadas (ejemplo de libro)', () => {
    const g = v(M.groupedFromFrequencies([10, 20, 30, 40], [20, 30, 40, 50], [5, 12, 8, 5]));
    const s = v(M.groupedStats(g.rows));
    expect(s.mean).toBeCloseTo((15 * 5 + 25 * 12 + 35 * 8 + 45 * 5) / 30, 12);
    // Mediana: n/2 = 15 en [20,30): 20 + (15-5)/12*10
    expect(s.median).toBeCloseTo(20 + (10 / 12) * 10, 12);
    // Moda de Czuber: 20 + 7/(7+4)*10
    expect(s.modes[0]).toBeCloseTo(20 + (7 / 11) * 10, 12);
  });
  it('densidad en amplitudes desiguales', () => {
    const g = v(M.groupedTableFromBreaks([1, 2, 3, 12, 15, 18], [0, 5, 20]));
    expect(g.equalWidths).toBe(false);
    expect(g.rows[0].density).toBeCloseTo(3 / 5, 12);
    expect(g.rows[1].density).toBeCloseTo(3 / 15, 12);
  });
  it('tallo y hojas', () => {
    const s = v(M.stemAndLeaf([12, 15, 21, 23, 23, 38]));
    expect(s.stems.map((x) => x.stem)).toEqual(['1', '2', '3']);
    expect(s.stems[1].leaves).toEqual([1, 3, 3]);
  });
});

describe('Probabilidad general', () => {
  it('unión, condicional, incoherencias', () => {
    expect(v(M.union(0.5, 0.4, 0.2))).toBeCloseTo(0.7, 12);
    expect(M.union(0.5, 0.4, 0.6).ok).toBe(false);
    expect(M.union(0.9, 0.9, 0.1).ok).toBe(false);
    expect(v(M.conditional(0.2, 0.4))).toBeCloseTo(0.5, 12);
    expect(M.conditional(0.2, 0).ok).toBe(false);
    expect(M.complement(1.2).ok).toBe(false);
  });
  it('independencia vs exclusión', () => {
    expect(M.areIndependent(0.5, 0.4, 0.2)).toBe(true);
    expect(M.areMutuallyExclusive(0.2)).toBe(false);
  });
  it('Bayes en prueba diagnóstica', () => {
    const b = v(M.bayes([0.01, 0.99], [0.9, 0.09]));
    expect(b.posteriors[0]).toBeCloseTo(0.009 / (0.009 + 0.0891), 12);
    const pv = v(M.predictiveValues(0.01, 0.9, 0.91));
    expect(pv.ppv!).toBeCloseTo(b.posteriors[0], 12);
  });
  it('tabla 2×2', () => {
    const d = v(M.diagnosticFromTable({ tp: 90, fn: 10, fp: 45, tn: 855 }));
    expect(v(d.sensitivity)).toBeCloseTo(0.9, 12);
    expect(v(d.specificity)).toBeCloseTo(0.95, 12);
    expect(v(d.ppv)).toBeCloseTo(90 / 135, 12);
    expect(v(d.npv)).toBeCloseTo(855 / 865, 12);
  });
  it('árboles: validación y caminos', () => {
    const tree: M.TreeNode = {
      id: 'r', label: 'inicio', p: 1, children: [
        { id: 'a', label: 'A', p: 0.3, children: [{ id: 'a1', label: 'B', p: 0.5, children: [] }, { id: 'a2', label: 'Bᶜ', p: 0.5, children: [] }] },
        { id: 'b', label: 'Aᶜ', p: 0.7, children: [{ id: 'b1', label: 'B', p: 0.2, children: [] }, { id: 'b2', label: 'Bᶜ', p: 0.8, children: [] }] },
      ],
    };
    expect(M.treeValidate(tree)).toEqual([]);
    const paths = M.treePaths(tree);
    expect(paths.reduce((a, p) => a + p.joint, 0)).toBeCloseTo(1, 12);
    tree.children[1].children[1].p = 0.7;
    expect(M.treeValidate(tree).length).toBe(1);
  });
  it('Venn', () => {
    expect(M.venn2Check({ onlyA: 0.2, onlyB: 0.3, both: 0.1, neither: 0.4 }).ok).toBe(true);
    expect(M.venn2Check({ onlyA: 0.2, onlyB: 0.3, both: 0.1, neither: 0.5 }).ok).toBe(false);
  });
  it('cumpleaños: 23 personas ≈ 0,5073', () => expect(M.birthdayProbability(23)).toBeCloseTo(0.507297, 5));
  it('fracciones exactas', () => {
    expect(M.Fraction.of(1, 3).add(M.Fraction.of(1, 6)).toString()).toBe('1/2');
    expect(M.Fraction.fromDecimal(0.35).toString()).toBe('7/20');
  });
});

describe('Combinatoria', () => {
  it('factoriales y conteos', () => {
    expect(v(M.factorial(0))).toBe(1n);
    expect(v(M.factorial(10))).toBe(3628800n);
    expect(v(M.permutations(5, 3))).toBe(60n);
    expect(v(M.combinations(52, 5))).toBe(2598960n);
    expect(v(M.variationsWithRepetition(10, 4))).toBe(10000n);
    expect(v(M.combinationsWithRepetition(3, 2))).toBe(6n);
    expect(v(M.multinomial([2, 1, 1]))).toBe(12n);
    expect(M.permutations(3, 5).ok).toBe(false);
  });
});

describe('Distribuciones', () => {
  const D = (id: M.DistId, p: M.DistParams) => M.makeDistribution(id, p) as M.Distribution;
  it('normal: Φ(0)=0,5, Φ(1,96)≈0,975, regla 68-95-99,7 SOLO en la normal', () => {
    expect(M.phi(0)).toBe(0.5);
    expect(M.phi(1.959963984540054)).toBeCloseTo(0.975, 12);
    expect(M.phi(1) - M.phi(-1)).toBeCloseTo(0.682689492137, 10);
    expect(M.phi(2) - M.phi(-2)).toBeCloseTo(0.954499736104, 10);
    expect(M.phi(3) - M.phi(-3)).toBeCloseTo(0.997300203937, 10);
    expect(M.phi(-8)).toBeCloseTo(6.22096057427e-16, 25);
  });
  it('inversa normal', () => {
    for (const p of [0.001, 0.025, 0.3, 0.5, 0.9, 0.999]) expect(M.phi(M.phiInv(p))).toBeCloseTo(p, 12);
  });
  it('binomial suma 1, media np', () => {
    const d = D('binomial', { n: 20, p: 0.3 });
    let s = 0, m = 0;
    for (let k = 0; k <= 20; k++) { s += d.f(k); m += k * d.f(k); }
    expect(s).toBeCloseTo(1, 12);
    expect(m).toBeCloseTo(6, 10);
    expect(d.f(3)).toBeCloseTo(0.0716037, 6);
    expect(d.cdf(20)).toBe(1);
  });
  it('Poisson', () => {
    const d = D('poisson', { lambda: 4 });
    expect(d.f(2)).toBeCloseTo(0.146525, 6);
    expect(d.cdf(4)).toBeCloseTo(0.628837, 6);
    expect(d.cdf(1e9)).toBe(1);
    expect(d.cdf(Infinity)).toBe(1);
    expect(M.intervalProbability(d, 0, 1e9)).toBe(1);
  });
  it('uniformes y Bernoulli', () => {
    expect(D('uniforme-discreta', { a: 1, b: 6 }).variance).toBeCloseTo(35 / 12, 12);
    expect(D('uniforme-continua', { a: 2, b: 5 }).cdf(3)).toBeCloseTo(1 / 3, 12);
    expect(D('bernoulli', { p: 0.3 }).variance).toBeCloseTo(0.21, 12);
    expect((M.makeDistribution('normal', { sigma: 0 }) as { valid: boolean }).valid).toBe(false);
  });
  it('probabilidad de intervalo discreta incluye extremos', () => {
    const d = D('uniforme-discreta', { a: 1, b: 6 });
    expect(M.intervalProbability(d, 2, 4)).toBeCloseTo(0.5, 12);
  });
  it('lgamma', () => expect(Math.exp(M.lgamma(6))).toBeCloseTo(120, 9));
});

describe('RNG reproducible', () => {
  it('misma semilla, misma secuencia', () => {
    const a = M.createRng('abc'), b = M.createRng('abc');
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });
  it('uniformidad aproximada', () => {
    const r = M.createRng(42);
    const c = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 60000; i++) c[r.int(1, 6) - 1]++;
    for (const x of c) expect(Math.abs(x - 10000)).toBeLessThan(400);
  });
});

describe('Lectura de datos', () => {
  it('coma decimal con punto y coma', () => {
    const p = M.parseNumbers('4,8; 2,5; 3');
    expect(p.values).toEqual([4.8, 2.5, 3]);
  });
  it('comas como separador', () => expect(M.parseNumbers('2, 4, 4, 6, 8').values).toEqual([2, 4, 4, 6, 8]));
  it('líneas de hoja de cálculo con coma decimal', () => expect(M.parseNumbers('1,5\n2,25\n3').values).toEqual([1.5, 2.25, 3]));
  it('tokens inválidos y faltantes informados, no descartados en silencio', () => {
    const p = M.parseNumbers('1 2 abc NA 0 4', 'punto');
    expect(p.values).toEqual([1, 2, 0, 4]);
    expect(p.invalid.map((i) => i.token)).toEqual(['abc']);
    expect(p.missing).toBe(1);
  });
  it('CSV con comillas', () => {
    const r = M.parseCSV('a,b\n"x, y",2\n"con ""comillas""",3');
    expect(r).toEqual([['a', 'b'], ['x, y', '2'], ['con "comillas"', '3']]);
    expect(M.parseCSV(M.toCSV(r))).toEqual(r);
  });
  it('formato español', () => {
    expect(M.fmt(4.8)).toBe('4,8');
    expect(M.fmt(2.0396078054, 6)).toBe('2,039608');
    expect(M.fmt(-0.5)).toBe('−0,5');
    expect(M.fmt(NaN)).toBe('indefinido');
    expect(M.round(1.005, 2)).toBe(1.01);
  });
});
