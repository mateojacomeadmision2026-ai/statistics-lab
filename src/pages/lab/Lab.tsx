import { ReactNode, useEffect, useMemo, useState } from 'react';
import { EXPERIMENTS, ExperimentMeta } from './experiments-meta';
import { useRoute, href } from '../../ui/router';
import { Icon } from '../../ui/Icon';
import { Note, PageHeader, Slider, toast } from '../../ui/controls';
import { Tex } from '../../ui/Tex';
import * as M from '../../core/math';
import { fmt } from '../../core/math/format';
import { createRng, randomSeed } from '../../core/math/rng';
import { DotPlot, LineChart, BoxPlot } from '../../charts/charts';
import { statOverlays, SameMeanWidget, TransformWidget, HistogramIntervals } from '../../widgets/stats-widgets';
import { SampleSizeEffect, SamplingSimulator } from '../../widgets/sampling';
import { ConvergenceWidget } from '../../widgets/prob-widgets';
import { useStore, setState, uid, markExperimentDone } from '../../storage/store';
import { DataInput } from '../../ui/DataInput';
import { StatsSummary } from '../../widgets/StatsSummary';

export default function Lab() {
  const route = useRoute();
  const id = route.segments[1];
  const exp = EXPERIMENTS.find((e) => e.id === id);
  if (id === 'libre') return <FreeLab />;
  if (exp) return <ExperimentRunner exp={exp} initialSeed={route.query.get('semilla') ?? undefined} />;
  return <LabIndex />;
}

function LabIndex() {
  const done = useStore((s) => s.progress.experimentsDone);
  const saved = useStore((s) => s.experiments);
  return (
    <>
      <PageHeader title="Laboratorio estadístico" lead="Aprende manipulando los datos. Cada experimento sigue el método científico: pregunta, predicción, simulación, resultados y conclusión matemática. Las simulaciones usan una semilla reproducible." actions={<a className="btn primary" href={href('/laboratorio/libre')}><Icon name="flask" size={16} /> Laboratorio libre</a>} />
      <div className="grid three">
        {EXPERIMENTS.map((e) => (
          <a key={e.id} className="card module-card" href={href(`/laboratorio/${e.id}`)}>
            <div className="row" style={{ justifyContent: 'space-between' }}><span className="module-num">Experimento {e.n} · M{e.module}</span>{done[e.id] && <span className="chip good">Hecho</span>}</div>
            <b style={{ fontSize: '1.05rem' }}>{e.title}</b>
            <span className="muted">{e.question}</span>
          </a>
        ))}
      </div>
      <section className="section card">
        <h3>Experimentos guardados</h3>
        {saved.length === 0 ? <p className="faint">Cuando guardes un experimento aparecerá aquí, con su semilla para repetirlo exactamente.</p> : (
          <div className="list">
            {[...saved].reverse().map((s) => (
              <div key={s.id} className="list-item">
                <span className="li-main"><span className="li-title">{s.title}</span><span className="li-sub" style={{ display: 'block' }}>{new Date(s.ts).toLocaleString('es')} · semilla <code>{s.seed}</code> · tu predicción: {s.prediction}</span></span>
                <a className="btn small" href={href(`/laboratorio/${s.experiment}?semilla=${encodeURIComponent(s.seed)}`)}>Repetir</a>
                <button className="btn ghost small danger" aria-label="Eliminar" onClick={() => setState((st) => ({ experiments: st.experiments.filter((x) => x.id !== s.id) }))}><Icon name="trash" size={15} /></button>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

const STAGES = ['Pregunta', 'Predicción', 'Simulación', 'Conclusión'];

function ExperimentRunner({ exp, initialSeed }: { exp: ExperimentMeta; initialSeed?: string }) {
  const [stage, setStage] = useState(0);
  const [pred, setPred] = useState<number | null>(null);
  const [seed, setSeed] = useState(initialSeed ?? randomSeed());
  const [results, setResults] = useState<string>('');
  const save = () => {
    setState((s) => ({ experiments: [...s.experiments, { id: uid(), experiment: exp.id, title: exp.title, seed, params: {}, prediction: pred !== null ? exp.predictions[pred] : '—', conclusion: results || exp.conclusion, ts: Date.now() }] }));
    toast('Experimento guardado con su semilla');
  };
  return (
    <>
      <div className="row" style={{ marginBottom: 6 }}><a className="faint" href={href('/laboratorio')}>Laboratorio</a><span className="faint">›</span><span className="faint">Experimento {exp.n}</span></div>
      <PageHeader title={exp.title} lead={exp.question} />
      <ol className="row no-print" style={{ listStyle: 'none', padding: 0, gap: 6, marginBottom: 16 }} aria-label="Etapas">
        {STAGES.map((s, i) => <li key={s}><button className={'btn small' + (i === stage ? ' primary' : '')} onClick={() => (i <= 1 || pred !== null) && setStage(i)} disabled={i > 1 && pred === null} aria-current={i === stage ? 'step' : undefined}>{i + 1}. {s}</button></li>)}
      </ol>
      {stage === 0 && (
        <div className="card stack">
          <h3>Pregunta de investigación</h3>
          <p style={{ fontSize: '1.15rem', margin: 0 }}>{exp.question}</p>
          <p className="muted">Antes de simular, piensa qué esperas que ocurra. Hacer una predicción explícita y contrastarla con los resultados es una de las formas más eficaces de aprender.</p>
          <div><button className="btn primary" onClick={() => setStage(1)}>Hacer mi predicción <Icon name="chevronR" size={16} /></button></div>
        </div>
      )}
      {stage === 1 && (
        <div className="card stack">
          <h3>Tu predicción</h3>
          <div className="options" role="radiogroup">
            {exp.predictions.map((p, i) => <button key={p} className="option" role="radio" aria-checked={pred === i} onClick={() => setPred(i)}><span className="letter">{String.fromCharCode(65 + i)}</span>{p}</button>)}
          </div>
          <div><button className="btn primary" disabled={pred === null} onClick={() => setStage(2)}>Ir a la simulación <Icon name="chevronR" size={16} /></button></div>
        </div>
      )}
      {stage === 2 && (
        <div className="stack">
          <div className="row">
            <label className="field" style={{ maxWidth: 220 }}><span>Semilla aleatoria</span><input className="input small" value={seed} onChange={(e) => setSeed(e.target.value || 'semilla')} /></label>
            <button className="btn small" style={{ alignSelf: 'flex-end' }} onClick={() => setSeed(randomSeed())}>Nueva semilla</button>
            <span className="faint" style={{ alignSelf: 'flex-end' }}>La misma semilla genera exactamente los mismos datos.</span>
          </div>
          <ExperimentSim id={exp.id} seed={seed} onResults={setResults} />
          <div><button className="btn primary" onClick={() => { setStage(3); markExperimentDone(exp.id); }}>Ver la conclusión <Icon name="chevronR" size={16} /></button></div>
        </div>
      )}
      {stage === 3 && (
        <div className="card stack">
          <h3>Conclusión matemática</h3>
          {pred !== null && <Note kind={pred === exp.correct ? 'tip' : 'warning'}>{pred === exp.correct ? `Tu predicción era correcta: «${exp.predictions[pred]}».` : `Tu predicción fue «${exp.predictions[pred]}». Lo que muestran la simulación y la matemática es: «${exp.predictions[exp.correct]}».`}</Note>}
          {results && <p className="muted" style={{ margin: 0 }}><b>Tus resultados:</b> {results}</p>}
          <p style={{ margin: 0 }}>{exp.conclusion}</p>
          {exp.formula && <div className="formula-box"><Tex tex={exp.formula} display /></div>}
          <div className="row">
            <button className="btn primary" onClick={save}><Icon name="download" size={16} /> Guardar experimento</button>
            <button className="btn" onClick={() => { setStage(2); setSeed(randomSeed()); }}>Repetir con otra semilla</button>
            <a className="btn ghost" href={href(`/academia/${exp.lesson}`)}>Lección relacionada</a>
            {(() => { const nx = EXPERIMENTS.find((e) => e.n === exp.n + 1); return nx ? <a className="btn ghost" href={href(`/laboratorio/${nx.id}`)}>Siguiente experimento</a> : null; })()}
          </div>
        </div>
      )}
    </>
  );
}

function ExperimentSim({ id, seed, onResults }: { id: string; seed: string; onResults: (s: string) => void }): ReactNode {
  switch (id) {
    case 'media-extremo': return <ExtremeMean seed={seed} onResults={onResults} />;
    case 'mediana-resistente': return <ResistantMedian seed={seed} onResults={onResults} />;
    case 'misma-media': return <SameMeanWidget />;
    case 'tamano-muestral': return <div className="card sunken"><SampleSizeEffect /></div>;
    case 'sumar-constante': return <TransformWidget />;
    case 'multiplicar-constante': return <TransformWidget />;
    case 'varianza-escala': return <VarianceScale seed={seed} onResults={onResults} />;
    case 'frecuencia-probabilidad': return <ConvergenceWidget />;
    case 'sesgo-seleccion': return <SamplingSimulator bias />;
    case 'intervalos-histograma': return <HistogramIntervals />;
  }
  return null;
}

function seededData(seed: string, n = 12, mu = 50, s = 8) {
  const r = createRng(seed);
  return Array.from({ length: n }, () => Math.round(r.normal(mu, s)));
}

function ExtremeMean({ seed, onResults }: { seed: string; onResults: (s: string) => void }) {
  const base = useMemo(() => seededData(seed), [seed]);
  const [x0, setX0] = useState(120);
  const all = [...base, x0];
  const m0 = M.unwrap(M.mean(base)), m1 = M.unwrap(M.mean(all));
  const me0 = M.unwrap(M.median(base)), me1 = M.unwrap(M.median(all));
  const method = useStore((s) => s.settings.quantileMethod);
  const res = `Con el valor extremo ${x0}, la media pasó de ${fmt(m0, 2)} a ${fmt(m1, 2)} (cambio ${fmt(m1 - m0, 2)}), mientras la mediana pasó de ${fmt(me0, 2)} a ${fmt(me1, 2)}.`;
  useEffect(() => onResults(res), [res]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="card sunken stack">
      <Slider label="Valor extremo añadido x₀" value={x0} min={0} max={400} onChange={setX0} />
      <DotPlot title="Datos originales + valor extremo" values={all} highlight={(v) => v === x0} domain={[0, Math.max(120, x0 + 10)]} overlays={statOverlays(all, method).lines} />
      <div className="stat-grid">
        <div><div className="s-l">Media sin x₀</div><div className="s-v">{fmt(m0, 3)}</div></div>
        <div><div className="s-l">Media con x₀</div><div className="s-v">{fmt(m1, 3)}</div></div>
        <div><div className="s-l">Predicción (x₀ − x̄)/(n + 1)</div><div className="s-v">{fmt((x0 - m0) / (base.length + 1), 3)}</div></div>
        <div><div className="s-l">Mediana sin / con x₀</div><div className="s-v">{fmt(me0, 2)} / {fmt(me1, 2)}</div></div>
      </div>
      <Note kind="info">{res}</Note>
    </div>
  );
}

function ResistantMedian({ seed, onResults }: { seed: string; onResults: (s: string) => void }) {
  const base = useMemo(() => seededData(seed, 9), [seed]);
  const vals = Array.from({ length: 21 }, (_, i) => Math.max(...base) + i * 25);
  const means = vals.map((v) => M.unwrap(M.mean([...base.slice(0, -1), v])));
  const meds = vals.map((v) => M.unwrap(M.median([...base.slice(0, -1), v])));
  const res = `Al aumentar el último dato de ${vals[0]} a ${vals[vals.length - 1]}, la media subió ${fmt(means[means.length - 1] - means[0], 2)} unidades y la mediana ${fmt(meds[meds.length - 1] - meds[0], 2)}.`;
  useEffect(() => onResults(res), [res]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="card sunken stack">
      <p className="muted" style={{ margin: 0 }}>Se reemplaza un dato por un valor cada vez mayor y se observan la media y la mediana.</p>
      <LineChart title="Media y mediana frente al valor atípico" x={vals} series={[{ label: 'Media', values: means }, { label: 'Mediana', values: meds, dash: '6 3' }]} xLabel="Valor del dato atípico" yLabel="Medida" />
      <Note kind="info">{res}</Note>
    </div>
  );
}

function VarianceScale({ seed, onResults }: { seed: string; onResults: (s: string) => void }) {
  const xs = useMemo(() => seededData(seed, 10, 1.7, 0.08).map((x) => x), [seed]);
  const meters = useMemo(() => { const r = createRng(seed); return Array.from({ length: 10 }, () => Math.round(r.normal(1.7, 0.08) * 100) / 100); }, [seed]);
  void xs;
  const [b, setB] = useState(100);
  const ys = meters.map((x) => x * b);
  const v0 = M.unwrap(M.variance(meters, 'muestral'));
  const bs = Array.from({ length: 21 }, (_, i) => i * 10);
  const res = `Con b = ${b}, la varianza pasó de ${fmt(v0, 6)} m² a ${fmt(v0 * b * b, 4)} (unidades²): exactamente b² = ${fmt(b * b, 0)} veces mayor.`;
  useEffect(() => onResults(res), [res]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="card sunken stack">
      <Slider label="Factor de escala b (100 = de metros a centímetros)" value={b} min={1} max={200} onChange={setB} />
      <div className="stat-grid">
        <div><div className="s-l">s (m)</div><div className="s-v">{fmt(Math.sqrt(v0), 5)}</div></div>
        <div><div className="s-l">s escalada</div><div className="s-v">{fmt(M.unwrap(M.sd(ys, 'muestral')), 4)}</div></div>
        <div><div className="s-l">s² (m²)</div><div className="s-v">{fmt(v0, 6)}</div></div>
        <div><div className="s-l">s² escalada</div><div className="s-v">{fmt(M.unwrap(M.variance(ys, 'muestral')), 4)}</div></div>
      </div>
      <LineChart title="Varianza en función del factor de escala" x={bs} series={[{ label: 'Varianza de b·X', values: bs.map((k) => v0 * k * k) }, { label: 'Desv. estándar de b·X (×100 para verla)', values: bs.map((k) => Math.sqrt(v0) * k * 100), dash: '6 3' }]} xLabel="b" yLabel="Valor" />
      <Note kind="info">{res}</Note>
    </div>
  );
}

/** Laboratorio libre: crear, editar, generar, comparar distribuciones y guardar. */
function FreeLab() {
  const method = useStore((s) => s.settings.quantileMethod);
  const [sets, setSets] = useState<{ name: string; text: string; xs: number[] }[]>([{ name: 'Conjunto A', text: '12, 15, 15, 18, 20, 21, 22, 25, 30', xs: [12, 15, 15, 18, 20, 21, 22, 25, 30] }]);
  const [dist, setDist] = useState<'normal' | 'uniforme' | 'exponencial'>('normal');
  const [n, setN] = useState(30);
  const [mu, setMu] = useState(50);
  const [sd, setSd] = useState(10);
  const [seed, setSeed] = useState('libre');
  const gen = () => {
    const r = createRng(seed);
    const xs = Array.from({ length: n }, () => Math.round((dist === 'normal' ? r.normal(mu, sd) : dist === 'uniforme' ? mu - sd * Math.sqrt(3) + r.next() * 2 * sd * Math.sqrt(3) : mu - sd + -Math.log(1 - r.next()) * sd) * 10) / 10);
    const name = `Conjunto ${String.fromCharCode(65 + sets.length)}`;
    setSets([...sets, { name, text: xs.join(', '), xs }]);
  };
  const groups = sets.filter((s) => s.xs.length > 0).map((s) => ({ label: s.name, values: s.xs, five: M.unwrap(M.fiveNumber(s.xs, method)), mean: M.unwrap(M.mean(s.xs)) }));
  return (
    <>
      <div className="row" style={{ marginBottom: 6 }}><a className="faint" href={href('/laboratorio')}>Laboratorio</a><span className="faint">›</span><span className="faint">Laboratorio libre</span></div>
      <PageHeader title="Laboratorio libre" lead="Crea conjuntos de datos, modifícalos, genera datos aleatorios con semilla reproducible y compara distribuciones. Todos los cálculos se actualizan en tiempo real." />
      <div className="split">
        <div className="stack sticky">
          <div className="card stack">
            <h3 style={{ margin: 0 }}>Generar datos</h3>
            <div className="seg" role="group" aria-label="Distribución">{(['normal', 'uniforme', 'exponencial'] as const).map((d) => <button key={d} aria-pressed={dist === d} onClick={() => setDist(d)}>{d === 'exponencial' ? 'Asimétrica' : d[0].toUpperCase() + d.slice(1)}</button>)}</div>
            <Slider label="Tamaño n" value={n} min={2} max={500} onChange={setN} />
            <Slider label="Media" value={mu} min={0} max={100} onChange={setMu} />
            <Slider label="Desviación estándar" value={sd} min={0} max={30} step={0.5} onChange={setSd} />
            <label className="field"><span>Semilla</span><input className="input small" value={seed} onChange={(e) => setSeed(e.target.value)} /></label>
            <div className="row"><button className="btn primary" onClick={gen} disabled={sets.length >= 6}>Añadir conjunto</button><button className="btn" onClick={() => setSeed(randomSeed())}>Nueva semilla</button></div>
          </div>
        </div>
        <div className="stack">
          {groups.length > 0 && <BoxPlot title="Comparación de distribuciones" groups={groups} methodLabel={method} />}
          {sets.map((s, i) => (
            <div key={i} className="card stack">
              <div className="row"><input className="input small" style={{ maxWidth: 200, fontWeight: 600 }} value={s.name} onChange={(e) => setSets(sets.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} aria-label="Nombre del conjunto" /><span className="grow" style={{ flex: 1 }} /><button className="btn ghost small danger" onClick={() => setSets(sets.filter((_, k) => k !== i))}><Icon name="trash" size={15} /> Eliminar</button></div>
              <DataInput value={s.text} onChange={(t, p) => setSets(sets.map((x, k) => (k === i ? { ...x, text: t, xs: p.values } : x)))} rows={2} allowRandom={false} />
              {s.xs.length > 0 && s.xs.length <= 60 && <DotPlot title={`${s.name}: arrastra los puntos`} values={s.xs} onChange={(j, v) => setSets(sets.map((x, k) => (k === i ? { ...x, xs: x.xs.map((y, q) => (q === j ? v : y)), text: x.xs.map((y, q) => (q === j ? v : y)).join(', ') } : x)))} overlays={statOverlays(s.xs, method, { mean: true, median: true }).lines} height={180} />}
              {s.xs.length > 0 && <StatsSummary xs={s.xs} compact />}
            </div>
          ))}
          {sets.length === 0 && <div className="empty card">No hay conjuntos. Genera uno o <button className="btn small" onClick={() => setSets([{ name: 'Conjunto A', text: '', xs: [] }])}>crea uno vacío</button>.</div>}
        </div>
      </div>
    </>
  );
}
