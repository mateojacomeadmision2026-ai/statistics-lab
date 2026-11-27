/** Simulador visual de población y muestreo (Módulo 2) y distribución muestral (ampliación). */
import { useMemo, useState } from 'react';
import * as M from '../core/math';
import { fmt } from '../core/math/format';
import { createRng, randomSeed } from '../core/math/rng';
import { Note, Seg, Slider } from '../ui/controls';
import { HistogramChart, LineChart } from '../charts/charts';
import { simulate } from '../core/sim/client';

interface Person {
  id: number;
  height: number; // estatura (cm)
  stratum: number; // curso 0..3
  cluster: number; // aula 0..9
  sporty: boolean; // asiste al gimnasio
}

const STRATA = ['1.º', '2.º', '3.º', '4.º'];
type Method = 'simple' | 'sistematico' | 'estratificado' | 'conglomerados' | 'conveniencia' | 'manual';
const METHOD_LABEL: Record<Method, string> = { simple: 'Aleatorio simple', sistematico: 'Sistemático', estratificado: 'Estratificado', conglomerados: 'Conglomerados', conveniencia: 'Conveniencia', manual: 'Manual' };

function makePopulation(N: number, seed: string): Person[] {
  const r = createRng(seed);
  return Array.from({ length: N }, (_, i) => {
    const stratum = Math.floor((i / N) * 4);
    const sporty = r.next() < 0.2;
    const height = Math.round((152 + stratum * 5 + (sporty ? 6 : 0) + r.normal(0, 6)) * 10) / 10;
    return { id: i, height, stratum, cluster: i % 10, sporty };
  });
}

function drawSample(pop: Person[], n: number, method: Method, seed: string, bias: number): number[] {
  const r = createRng(seed);
  const N = pop.length;
  n = Math.min(n, N);
  switch (method) {
    case 'simple':
    case 'manual': {
      if (bias > 0) {
        // Sesgo de selección: los deportistas (más altos) tienen más probabilidad de ser elegidos.
        const w = pop.map((p) => (p.sporty ? 1 + bias * 9 : 1));
        const chosen = new Set<number>();
        while (chosen.size < n) {
          const tot = w.reduce((a, b, i) => a + (chosen.has(i) ? 0 : b), 0);
          let u = r.next() * tot;
          for (let i = 0; i < N; i++) {
            if (chosen.has(i)) continue;
            u -= w[i];
            if (u < 0) { chosen.add(i); break; }
          }
        }
        return [...chosen];
      }
      return r.shuffle(pop.map((p) => p.id)).slice(0, n);
    }
    case 'sistematico': {
      const k = N / n;
      const start = r.next() * k;
      return Array.from({ length: n }, (_, j) => Math.floor(start + j * k));
    }
    case 'estratificado': {
      const out: number[] = [];
      for (let s = 0; s < 4; s++) {
        const ids = pop.filter((p) => p.stratum === s).map((p) => p.id);
        const ns = Math.round((ids.length / N) * n);
        out.push(...r.shuffle(ids).slice(0, ns));
      }
      return out;
    }
    case 'conglomerados': {
      const perCluster = N / 10;
      const m = Math.max(1, Math.round(n / perCluster));
      const clusters = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, m);
      return pop.filter((p) => clusters.includes(p.cluster)).map((p) => p.id);
    }
    case 'conveniencia':
      // Se elige a los primeros de la lista (p. ej., los que están en la puerta: un solo curso).
      return pop.slice(0, n).map((p) => p.id);
  }
}

export function SamplingSimulator({ bias: showBias }: { bias?: boolean }) {
  const [N, setN] = useState(200);
  const [n, setNs] = useState(20);
  const [method, setMethod] = useState<Method>('simple');
  const [bias, setBias] = useState(0);
  const [seed, setSeed] = useState('poblacion');
  const [sampleSeed, setSampleSeed] = useState('m1');
  const [manual, setManual] = useState<Set<number>>(new Set());
  const [history, setHistory] = useState<{ mean: number; method: string }[]>([]);
  const pop = useMemo(() => makePopulation(N, seed), [N, seed]);
  const sample = useMemo(() => (method === 'manual' ? [...manual] : drawSample(pop, n, method, sampleSeed, bias)), [pop, n, method, sampleSeed, bias, manual]);
  const inSample = new Set(sample);
  const mu = M.unwrap(M.mean(pop.map((p) => p.height)));
  const sigma = M.unwrap(M.sd(pop.map((p) => p.height), 'poblacional'));
  const sh = sample.map((i) => pop[i].height);
  const xbar = M.mean(sh);
  const cols = Math.ceil(Math.sqrt(N * 2));
  const rows = Math.ceil(N / cols);
  const cell = 14;
  const repeat = (times: number) => {
    const out: { mean: number; method: string }[] = [];
    for (let t = 0; t < times; t++) {
      const s = drawSample(pop, n, method === 'manual' ? 'simple' : method, randomSeed(), bias);
      out.push({ mean: M.unwrap(M.mean(s.map((i) => pop[i].height))), method: METHOD_LABEL[method] });
    }
    setHistory((h) => [...h, ...out].slice(-5000));
  };
  const hm = history.map((h) => h.mean);
  const hist = hm.length >= 5 ? M.groupedTable(hm, { rule: 'sturges' }) : null;
  return (
    <div className="card sunken stack">
      <div className="grid two">
        <Slider label="Tamaño de la población N" value={N} min={40} max={600} step={20} onChange={(v) => { setN(v); setManual(new Set()); setHistory([]); }} />
        <Slider label="Tamaño de la muestra n" value={n} min={2} max={Math.min(150, N)} onChange={(v) => { setNs(v); setHistory([]); }} />
      </div>
      <div className="pill-row">
        {(Object.keys(METHOD_LABEL) as Method[]).map((m) => <button key={m} className={'btn small' + (m === method ? ' primary' : '')} onClick={() => { setMethod(m); setHistory([]); }}>{METHOD_LABEL[m]}</button>)}
      </div>
      {(showBias || method === 'simple') && <Slider label="Sesgo de selección (preferencia por deportistas)" value={bias} min={0} max={1} step={0.1} onChange={(v) => { setBias(v); setHistory([]); }} format={(v) => (v === 0 ? 'ninguno' : fmt(v * 100, 0) + ' %')} />}
      <div style={{ overflowX: 'auto' }}>
        <svg viewBox={`0 0 ${cols * cell + 4} ${rows * cell + 4}`} style={{ width: '100%', maxWidth: cols * cell * 1.6, display: 'block' }} role="img" aria-label={`Población de ${N} estudiantes; ${sample.length} seleccionados en la muestra. Colores: curso (estrato). Puntos rellenos: en la muestra.`}>
          {pop.map((p) => {
            const x = (p.id % cols) * cell + cell / 2 + 2;
            const y = Math.floor(p.id / cols) * cell + cell / 2 + 2;
            const sel = inSample.has(p.id);
            return (
              <g key={p.id} style={{ cursor: method === 'manual' ? 'pointer' : undefined }} onClick={() => method === 'manual' && setManual((s) => { const ns = new Set(s); if (ns.has(p.id)) ns.delete(p.id); else ns.add(p.id); return ns; })}>
                {p.sporty ? <rect x={x - 4.5} y={y - 4.5} width={9} height={9} rx={1.5} fill={sel ? `var(--c${p.stratum + 1})` : 'none'} stroke={`var(--c${p.stratum + 1})`} strokeWidth={1.6} />
                  : <circle cx={x} cy={y} r={4.6} fill={sel ? `var(--c${p.stratum + 1})` : 'none'} stroke={`var(--c${p.stratum + 1})`} strokeWidth={1.6} />}
                <title>{`Estudiante ${p.id + 1}: ${fmt(p.height, 1)} cm, curso ${STRATA[p.stratum]}, aula ${p.cluster + 1}${p.sporty ? ', deportista' : ''}${sel ? ' — EN LA MUESTRA' : ''}`}</title>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="faint">Color = curso (estrato: {STRATA.map((s, i) => <span key={s} style={{ color: `var(--c${i + 1})`, fontWeight: 700 }}>{s} </span>)}). ■ = deportista, ● = no deportista. Relleno = seleccionado. Las aulas (conglomerados) son las columnas de 10 en 10.{method === 'manual' && ' Pulsa los individuos para seleccionarlos.'}</div>
      <div className="row">
        <button className="btn primary" onClick={() => setSampleSeed(randomSeed())} disabled={method === 'manual'}>Nueva muestra</button>
        <button className="btn" onClick={() => repeat(100)} disabled={method === 'manual'}>Repetir 100 veces</button>
        <button className="btn" onClick={() => repeat(1000)} disabled={method === 'manual'}>Repetir 1000 veces</button>
        <button className="btn ghost" onClick={() => { setSeed(randomSeed()); setHistory([]); }}>Nueva población</button>
        {method === 'manual' && <button className="btn ghost" onClick={() => setManual(new Set())}>Vaciar selección</button>}
      </div>
      <div className="stat-grid">
        <div><div className="s-l">Media poblacional μ (parámetro)</div><div className="s-v">{fmt(mu, 2)} cm</div></div>
        <div><div className="s-l">Media muestral x̄ (estadístico)</div><div className="s-v">{xbar.ok ? fmt(xbar.value, 2) + ' cm' : '—'}</div></div>
        <div><div className="s-l">Error x̄ − μ</div><div className="s-v">{xbar.ok ? fmt(xbar.value - mu, 2) + ' cm' : '—'}</div></div>
        <div><div className="s-l">Tamaño real de la muestra</div><div className="s-v">{sample.length}</div></div>
        <div><div className="s-l">% deportistas población / muestra</div><div className="s-v">{fmt((pop.filter((p) => p.sporty).length / N) * 100, 1)} % / {sample.length ? fmt((sample.filter((i) => pop[i].sporty).length / sample.length) * 100, 1) : '—'} %</div></div>
        <div><div className="s-l">% de 1.º población / muestra</div><div className="s-v">25 % / {sample.length ? fmt((sample.filter((i) => pop[i].stratum === 0).length / sample.length) * 100, 1) : '—'} %</div></div>
      </div>
      {hm.length > 0 && hist && hist.ok && (
        <>
          <HistogramChart rows={hist.value.rows} title={`Medias de ${hm.length} muestras (${METHOD_LABEL[method]}, n = ${n})`} overlays={[{ id: 'mu', label: `μ = ${fmt(mu, 2)}`, value: mu, color: 'var(--c4)' }, { id: 'mm', label: `Promedio de x̄ = ${fmt(M.unwrap(M.mean(hm)), 2)}`, value: M.unwrap(M.mean(hm)), color: 'var(--c3)', dash: '5 3' }]} height={230} xLabel="Media muestral (cm)" />
          <div className="stat-grid">
            <div><div className="s-l">Promedio de las x̄</div><div className="s-v">{fmt(M.unwrap(M.mean(hm)), 3)}</div></div>
            <div><div className="s-l">Sesgo promedio</div><div className="s-v">{fmt(M.unwrap(M.mean(hm)) - mu, 3)}</div></div>
            <div><div className="s-l">DE de las x̄ (error típico observado)</div><div className="s-v">{hm.length > 1 ? fmt(M.unwrap(M.sd(hm, 'muestral')), 3) : '—'}</div></div>
            <div><div className="s-l">σ/√n (referencia, con reemplazo)</div><div className="s-v">{fmt(sigma / Math.sqrt(n), 3)}</div></div>
          </div>
        </>
      )}
      <SamplingExplanation method={method} bias={bias} hm={hm} mu={mu} n={n} />
    </div>
  );
}

function SamplingExplanation({ method, bias, hm, mu, n }: { method: Method; bias: number; hm: number[]; mu: number; n: number }) {
  if (hm.length < 50) return <Note kind="info">Repite el muestreo muchas veces para ver si el método está centrado en μ (insesgado) y cuánto varía x̄.</Note>;
  const avg = M.unwrap(M.mean(hm));
  const sdv = M.unwrap(M.sd(hm, 'muestral'));
  const biased = Math.abs(avg - mu) > 3 * (sdv / Math.sqrt(hm.length)) + 0.05;
  if (biased)
    return (
      <Note kind="warning">
        El promedio de las medias muestrales ({fmt(avg, 2)}) se aleja sistemáticamente de μ = {fmt(mu, 2)}: el método {method === 'conveniencia' ? 'por conveniencia (solo los primeros de la lista, todos de 1.º)' : bias > 0 ? 'con sesgo de selección' : METHOD_LABEL[method].toLowerCase()} está <b>sesgado</b>. Aumentar n = {n} no corregirá este error.
      </Note>
    );
  return <Note kind="tip">El promedio de las x̄ ({fmt(avg, 2)}) coincide con μ dentro del error aleatorio: el método es (aproximadamente) insesgado. La dispersión de las x̄ es el error de muestreo; disminuye al aumentar n.</Note>;
}

// ═══════════ Distribución muestral de la media / TCL ═══════════
export function SamplingDistribution({ clt }: { clt?: boolean }) {
  const [shape, setShape] = useState<'normal' | 'uniforme' | 'exponencial' | 'bimodal'>(clt ? 'exponencial' : 'normal');
  const [n, setN] = useState(5);
  const [reps, setReps] = useState(2000);
  const [result, setResult] = useState<{ means: number[]; n: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const population = useMemo(() => {
    const r = createRng('pob-' + shape);
    return Array.from({ length: 5000 }, () => {
      switch (shape) {
        case 'normal': return r.normal(50, 10);
        case 'uniforme': return 20 + r.next() * 60;
        case 'exponencial': return 30 + -Math.log(1 - r.next()) * 10;
        case 'bimodal': return r.next() < 0.5 ? r.normal(35, 5) : r.normal(65, 5);
      }
    });
  }, [shape]);
  const mu = M.unwrap(M.mean(population));
  const sigma = M.unwrap(M.sd(population, 'poblacional'));
  const run = async () => {
    setBusy(true);
    const { result: r } = await simulate({ kind: 'medias', reps, population, n, replace: true, seed: randomSeed() });
    if (r.kind === 'medias') setResult({ means: r.means, n });
    setBusy(false);
  };
  const popTable = useMemo(() => M.unwrap(M.groupedTable(population, { rule: 'manual', k: 30 })), [population]);
  const meansTable = result ? M.groupedTable(result.means, { rule: 'manual', k: 30 }) : null;
  return (
    <div className="card sunken stack">
      <div className="row">
        <Seg label="Forma de la población" value={shape} onChange={(v) => { setShape(v); setResult(null); }} options={[{ value: 'normal', label: 'Normal' }, { value: 'uniforme', label: 'Uniforme' }, { value: 'exponencial', label: 'Asimétrica' }, { value: 'bimodal', label: 'Bimodal' }]} />
      </div>
      <div className="grid two">
        <Slider label="Tamaño de cada muestra n" value={n} min={1} max={100} onChange={(v) => { setN(v); }} />
        <Slider label="Número de muestras" value={reps} min={100} max={20000} step={100} onChange={setReps} />
      </div>
      <div className="row"><button className="btn primary" onClick={run} disabled={busy}>{busy ? 'Simulando…' : 'Tomar muestras'}</button></div>
      <div className="grid two">
        <HistogramChart rows={popTable.rows} title="Población" height={210} overlays={[{ id: 'mu', label: `μ = ${fmt(mu, 2)}`, value: mu, color: 'var(--c4)' }]} />
        {meansTable && meansTable.ok ? (
          <HistogramChart rows={meansTable.value.rows} title={`Distribución de x̄ (n = ${result!.n})`} height={210} density kdeData={undefined} overlays={[{ id: 'mm', label: `media de x̄ = ${fmt(M.unwrap(M.mean(result!.means)), 2)}`, value: M.unwrap(M.mean(result!.means)), color: 'var(--c3)' }]} />
        ) : <div className="empty card flat">Pulsa «Tomar muestras».</div>}
      </div>
      {result && (
        <div className="stat-grid">
          <div><div className="s-l">μ de la población</div><div className="s-v">{fmt(mu, 3)}</div></div>
          <div><div className="s-l">Media de las x̄</div><div className="s-v">{fmt(M.unwrap(M.mean(result.means)), 3)}</div></div>
          <div><div className="s-l">DE de las x̄</div><div className="s-v">{fmt(M.unwrap(M.sd(result.means, 'muestral')), 3)}</div></div>
          <div><div className="s-l">σ/√n teórico</div><div className="s-v">{fmt(sigma / Math.sqrt(result.n), 3)}</div></div>
        </div>
      )}
      <Note kind="info">{clt ? 'Teorema central del límite: aunque la población no sea normal, la distribución de x̄ se parece cada vez más a una normal al aumentar n (prueba la población asimétrica o bimodal con n = 1, 5, 30).' : 'La media de las medias muestrales coincide con μ, y su dispersión (error típico) es aproximadamente σ/√n: cuadruplicar n reduce el error a la mitad.'}</Note>
    </div>
  );
}

/** Convergencia del error de muestreo con n (para el laboratorio). */
export function SampleSizeEffect() {
  const [res, setRes] = useState<{ ns: number[]; sds: number[] } | null>(null);
  const population = useMemo(() => { const r = createRng('tam'); return Array.from({ length: 5000 }, () => r.normal(170, 10)); }, []);
  const run = async () => {
    const ns = [2, 5, 10, 20, 40, 80, 160, 320];
    const sds: number[] = [];
    for (const n of ns) {
      const { result } = await simulate({ kind: 'medias', reps: 2000, population, n, replace: true, seed: 'tam' + n });
      if (result.kind === 'medias') sds.push(M.unwrap(M.sd(result.means, 'muestral')));
    }
    setRes({ ns, sds });
  };
  return (
    <div className="stack">
      <button className="btn primary" onClick={run}>Simular 2000 muestras para cada n</button>
      {res && <LineChart title="Variabilidad de x̄ según el tamaño de muestra" x={res.ns} series={[{ label: 'DE observada de x̄', values: res.sds }, { label: 'σ/√n teórico', values: res.ns.map((n) => 10 / Math.sqrt(n)), dash: '5 3' }]} xLabel="n (escala logarítmica)" yLabel="Error típico" logX />}
    </div>
  );
}
