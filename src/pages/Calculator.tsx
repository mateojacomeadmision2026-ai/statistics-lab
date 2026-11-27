import { Fragment, useMemo, useState } from 'react';
import * as S from '../core/math/solver';
import * as M from '../core/math';
import { fmt } from '../core/math/format';
import { DataInput } from '../ui/DataInput';
import { Note, PageHeader, Seg, Tabs, NumField, copyText } from '../ui/controls';
import { Tex } from '../ui/Tex';
import { Icon } from '../ui/Icon';
import { useRoute } from '../ui/router';
import { useStore } from '../storage/store';
import { QUANTILE_METHODS, QuantileMethod } from '../core/math/quantiles';
import { HistogramChart, BoxPlot, DotPlot } from '../charts/charts';
import { statOverlays } from '../widgets/stats-widgets';
import { StatsSummary } from '../widgets/StatsSummary';

type Mode = 'datos' | 'frecuencias' | 'agrupados' | 'ponderada' | 'probabilidad' | 'bayes' | 'combinatoria' | 'comparar';
const MODES: { id: Mode; label: string }[] = [
  { id: 'datos', label: 'Datos individuales' }, { id: 'frecuencias', label: 'Tabla de frecuencias' }, { id: 'agrupados', label: 'Datos agrupados' },
  { id: 'ponderada', label: 'Media ponderada' }, { id: 'probabilidad', label: 'Probabilidad' }, { id: 'bayes', label: 'Bayes' }, { id: 'combinatoria', label: 'Combinatoria' }, { id: 'comparar', label: 'Comparar conjuntos' },
];

export default function Calculator() {
  const route = useRoute();
  const initial = (route.query.get('modo') as Mode) ?? 'datos';
  const [mode, setMode] = useState<Mode>(MODES.some((m) => m.id === initial) ? initial : 'datos');
  return (
    <>
      <PageHeader title="Calculadora estadística" lead="Resuelve cada problema paso a paso: datos, incógnita, método, fórmula, símbolos, sustitución, operaciones, resultado, interpretación y comprobación. La precisión interna es completa; el redondeo solo se aplica al mostrar." />
      <Tabs value={mode} onChange={setMode} tabs={MODES} />
      {mode === 'datos' && <IndividualCalc />}
      {mode === 'frecuencias' && <FreqCalc />}
      {mode === 'agrupados' && <GroupedCalc />}
      {mode === 'ponderada' && <WeightedCalc />}
      {mode === 'probabilidad' && <ProbCalc />}
      {mode === 'bayes' && <BayesCalc />}
      {mode === 'combinatoria' && <CombCalc />}
      {mode === 'comparar' && <CompareCalc />}
    </>
  );
}

type Measure = 'media' | 'mediana' | 'moda' | 'varianza' | 'desviacion' | 'rango' | 'cv' | 'cuantil' | 'ric' | 'dam' | 'z' | 'rango-percentil' | 'geometrica' | 'armonica' | 'recortada';
const MEASURES: { id: Measure; label: string; scope?: boolean; ext?: boolean }[] = [
  { id: 'media', label: 'Media', scope: true }, { id: 'mediana', label: 'Mediana' }, { id: 'moda', label: 'Moda' }, { id: 'varianza', label: 'Varianza', scope: true }, { id: 'desviacion', label: 'Desviación estándar', scope: true },
  { id: 'rango', label: 'Rango' }, { id: 'cv', label: 'Coef. de variación', scope: true }, { id: 'cuantil', label: 'Cuartil / percentil' }, { id: 'ric', label: 'RIC y atípicos' }, { id: 'dam', label: 'Desv. absoluta media' },
  { id: 'z', label: 'Puntuación Z', scope: true, ext: true }, { id: 'rango-percentil', label: 'Rango percentil' }, { id: 'geometrica', label: 'Media geométrica', ext: true }, { id: 'armonica', label: 'Media armónica', ext: true }, { id: 'recortada', label: 'Media recortada', ext: true },
];

function ScopePicker({ scope, setScope }: { scope: S.Scope | null; setScope: (s: S.Scope) => void }) {
  return (
    <div className="stack" style={{ gap: 6 }}>
      <Seg label="¿Los datos son una muestra o la población?" value={scope ?? ('' as S.Scope)} onChange={setScope} options={[{ value: 'muestra', label: 'Muestra (n − 1)' }, { value: 'poblacion', label: 'Población completa (N)' }]} />
      {!scope && <Note kind="warning">Indica si los datos son una muestra o la población completa: la fórmula cambia (n − 1 o N).</Note>}
    </div>
  );
}

function IndividualCalc() {
  const defMethod = useStore((s) => s.settings.quantileMethod);
  const [text, setText] = useState('2, 4, 4, 6, 8');
  const [xs, setXs] = useState<number[]>([2, 4, 4, 6, 8]);
  const [measure, setMeasure] = useState<Measure>('media');
  const [scope, setScope] = useState<S.Scope | null>(null);
  const [p, setP] = useState(0.25);
  const [method, setMethod] = useState<QuantileMethod>(defMethod);
  const [x, setX] = useState(6);
  const [trim, setTrim] = useState(0.1);
  const meta = MEASURES.find((m) => m.id === measure)!;
  const needsScope = meta.scope && !scope;
  const sol = useMemo<S.SolveResult | null>(() => {
    if (needsScope) return null;
    const sc = scope ?? 'muestra';
    switch (measure) {
      case 'media': return S.solveMean(xs, sc);
      case 'mediana': return S.solveMedian(xs);
      case 'moda': return S.solveMode(xs);
      case 'varianza': return S.solveVariance(xs, sc);
      case 'desviacion': return S.solveVariance(xs, sc, true);
      case 'rango': return S.solveRange(xs);
      case 'cv': return S.solveCV(xs, sc);
      case 'cuantil': return S.solveQuantile(xs, p, method);
      case 'ric': return S.solveIQR(xs, method);
      case 'dam': return S.solveMAD(xs);
      case 'z': return S.solveZ(x, xs, sc);
      case 'rango-percentil': return S.solvePercentileRank(x, xs);
      case 'geometrica': return S.solveOtherMeans(xs, 'geometrica');
      case 'armonica': return S.solveOtherMeans(xs, 'armonica');
      case 'recortada': return S.solveOtherMeans(xs, 'recortada', trim);
    }
  }, [xs, measure, scope, p, method, x, trim, needsScope]);
  return (
    <div className="split">
      <div className="stack sticky">
        <div className="card stack">
          <DataInput value={text} onChange={(t, pr) => { setText(t); setXs(pr.values); }} />
          <label className="field"><span>¿Qué quieres calcular?</span>
            <select className="input" value={measure} onChange={(e) => setMeasure(e.target.value as Measure)}>
              {MEASURES.map((m) => <option key={m.id} value={m.id}>{m.label}{m.ext ? ' (ampliación)' : ''}</option>)}
            </select>
          </label>
          {meta.scope && <ScopePicker scope={scope} setScope={setScope} />}
          {(measure === 'cuantil' || measure === 'ric') && (
            <label className="field"><span>Convención de cuantiles</span>
              <select className="input" value={method} onChange={(e) => setMethod(e.target.value as QuantileMethod)}>{QUANTILE_METHODS.map((q) => <option key={q.id} value={q.id}>{q.name} — {q.usedBy}</option>)}</select>
            </label>
          )}
          {measure === 'cuantil' && (
            <div className="row">
              <NumField label="Orden p (0–1)" value={p} min={0} max={1} onChange={setP} width={130} />
              <div className="seg">{[[0.25, 'Q₁'], [0.5, 'Q₂'], [0.75, 'Q₃'], [0.1, 'D₁'], [0.2, 'K₁'], [0.9, 'P₉₀']].map(([v, l]) => <button key={l} aria-pressed={p === v} onClick={() => setP(v as number)}>{l}</button>)}</div>
            </div>
          )}
          {(measure === 'z' || measure === 'rango-percentil') && <NumField label="Valor x" value={x} onChange={setX} />}
          {measure === 'recortada' && <NumField label="Proporción de recorte por extremo (0–0,49)" value={trim} min={0} max={0.49} onChange={setTrim} />}
        </div>
      </div>
      <div className="stack">
        {sol ? <SolutionView res={sol} /> : <div className="card empty">Completa las opciones para ver la solución.</div>}
        {xs.length > 0 && (
          <div className="card">
            <h3>Visualización (misma convención que el cálculo)</h3>
            {xs.length <= 80 ? <DotPlot title="Datos" values={xs} overlays={statOverlays(xs, method, { mean: true, median: true, quartiles: measure === 'cuantil' || measure === 'ric' }).lines} height={190} /> : (() => { const g = M.groupedTable(xs); return g.ok ? <HistogramChart rows={g.value.rows} title="Histograma" overlays={statOverlays(xs, method).lines} /> : null; })()}
            {xs.length >= 2 && <div style={{ marginTop: 10 }}><BoxPlot title="Diagrama de caja" groups={[{ label: 'Datos', values: xs, five: M.unwrap(M.fiveNumber(xs, method)), mean: M.unwrap(M.mean(xs)) }]} methodLabel={QUANTILE_METHODS.find((q) => q.id === method)!.name} /></div>}
          </div>
        )}
      </div>
    </div>
  );
}

function FreqCalc() {
  const [vals, setVals] = useState('0, 1, 2, 3, 4');
  const [freqs, setFreqs] = useState('5, 9, 7, 3, 1');
  const [scope, setScope] = useState<S.Scope | null>(null);
  const v = M.parseNumbers(vals).values;
  const f = M.parseNumbers(freqs).values;
  const sol = scope ? (v.length !== f.length ? { ok: false as const, reason: `Hay ${v.length} valores y ${f.length} frecuencias: deben coincidir.` } : S.solveFrequencyTable(v, f, scope)) : null;
  const t = v.length === f.length ? M.tableFromFrequencies(v, f) : null;
  return (
    <div className="split">
      <div className="card stack sticky">
        <label className="field"><span>Valores xᵢ</span><input className="input" value={vals} onChange={(e) => setVals(e.target.value)} /></label>
        <label className="field"><span>Frecuencias absolutas fᵢ (enteros ≥ 0)</span><input className="input" value={freqs} onChange={(e) => setFreqs(e.target.value)} /></label>
        <ScopePicker scope={scope} setScope={setScope} />
        {t && !t.ok && <Note kind="error">{t.reason}</Note>}
      </div>
      <div className="stack">
        {t && t.ok && (
          <div className="table-wrap">
            <table className="data"><thead><tr><th>xᵢ</th><th>fᵢ</th><th>Fᵢ</th><th>hᵢ</th><th>Hᵢ</th><th>%</th><th>fᵢ·xᵢ</th></tr></thead>
              <tbody>{t.value.map((r) => <tr key={r.value}><td>{fmt(r.value)}</td><td>{r.fi}</td><td>{r.Fi}</td><td>{fmt(r.hi)}</td><td>{fmt(r.Hi)}</td><td>{fmt(r.pi, 2)}</td><td>{fmt(r.fi * r.value)}</td></tr>)}</tbody>
              <tfoot><tr><td>Σ</td><td>{t.value[t.value.length - 1].Fi}</td><td /><td>{fmt(M.sum(t.value.map((r) => r.hi)))}</td><td /><td>{fmt(M.sum(t.value.map((r) => r.pi)), 2)}</td><td>{fmt(M.sum(t.value.map((r) => r.fi * r.value)))}</td></tr></tfoot>
            </table>
          </div>
        )}
        {sol ? <SolutionView res={sol} /> : <div className="card empty">Indica si los datos son una muestra o la población.</div>}
      </div>
    </div>
  );
}

function GroupedCalc() {
  const [rows, setRows] = useState([{ l: 10, u: 20, f: 5 }, { l: 20, u: 30, f: 12 }, { l: 30, u: 40, f: 8 }, { l: 40, u: 50, f: 5 }]);
  const [scope, setScope] = useState<S.Scope | null>(null);
  const [p, setP] = useState(0.9);
  const sol = scope ? S.solveGrouped(rows.map((r) => r.l), rows.map((r) => r.u), rows.map((r) => r.f), scope, p) : null;
  const g = M.groupedFromFrequencies(rows.map((r) => r.l), rows.map((r) => r.u), rows.map((r) => r.f));
  return (
    <div className="split">
      <div className="card stack sticky">
        <h3 style={{ margin: 0 }}>Intervalos</h3>
        {rows.map((r, i) => (
          <div key={i} className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
            <NumField label="Lᵢ" value={r.l} onChange={(v) => setRows(rows.map((x, k) => (k === i ? { ...x, l: v } : x)))} />
            <NumField label="Lₛ" value={r.u} onChange={(v) => setRows(rows.map((x, k) => (k === i ? { ...x, u: v } : x)))} />
            <NumField label="fᵢ" value={r.f} min={0} integer onChange={(v) => setRows(rows.map((x, k) => (k === i ? { ...x, f: v } : x)))} />
            <button className="btn ghost icon small" style={{ alignSelf: 'flex-end' }} aria-label="Eliminar intervalo" onClick={() => setRows(rows.filter((_, k) => k !== i))} disabled={rows.length <= 1}><Icon name="trash" size={15} /></button>
          </div>
        ))}
        <button className="btn small" onClick={() => { const last = rows[rows.length - 1]; setRows([...rows, { l: last.u, u: last.u + (last.u - last.l), f: 0 }]); }}><Icon name="plus" size={15} /> Añadir intervalo</button>
        <ScopePicker scope={scope} setScope={setScope} />
        <NumField label="Cuantil adicional p" value={p} min={0} max={1} onChange={setP} />
      </div>
      <div className="stack">
        {!g.ok && <Note kind="error">{g.reason}</Note>}
        {g.ok && <HistogramChart rows={g.value.rows} title="Histograma de la tabla" variant="histograma+poligono" height={240} />}
        {sol ? <SolutionView res={sol} /> : <div className="card empty">Indica si los datos son una muestra o la población.</div>}
      </div>
    </div>
  );
}

function WeightedCalc() {
  const [vals, setVals] = useState('16, 12, 14');
  const [ws, setWs] = useState('20, 30, 50');
  const v = M.parseNumbers(vals).values, w = M.parseNumbers(ws).values;
  return (
    <div className="split">
      <div className="card stack sticky">
        <label className="field"><span>Valores xᵢ</span><input className="input" value={vals} onChange={(e) => setVals(e.target.value)} /></label>
        <label className="field"><span>Pesos wᵢ (≥ 0; pueden ser porcentajes o frecuencias)</span><input className="input" value={ws} onChange={(e) => setWs(e.target.value)} /></label>
      </div>
      <SolutionView res={S.solveWeighted(v, w)} />
    </div>
  );
}

function ProbCalc() {
  const [op, setOp] = useState<'complemento' | 'union' | 'interseccion-indep' | 'interseccion-cond' | 'condicional'>('union');
  const [a, setA] = useState(0.5), [b, setB] = useState(0.4), [c, setC] = useState(0.2);
  const labels = { complemento: ['P(A)'], union: ['P(A)', 'P(B)', 'P(A∩B)'], 'interseccion-indep': ['P(A)', 'P(B)'], 'interseccion-cond': ['P(A)', 'P(B|A)'], condicional: ['P(A∩B)', 'P(B)'] }[op];
  return (
    <div className="split">
      <div className="card stack sticky">
        <label className="field"><span>Operación</span>
          <select className="input" value={op} onChange={(e) => setOp(e.target.value as typeof op)}>
            <option value="complemento">Complemento P(Aᶜ)</option><option value="union">Unión P(A∪B)</option><option value="interseccion-indep">Intersección (independientes)</option><option value="interseccion-cond">Intersección (regla general)</option><option value="condicional">Condicional P(A|B)</option>
          </select>
        </label>
        {labels.map((l, i) => <NumField key={l} label={l} value={[a, b, c][i]} min={0} max={1} onChange={[setA, setB, setC][i]} />)}
        {op === 'interseccion-indep' && <Note kind="warning">Aplica esta regla solo si A y B son independientes. Independiente no significa excluyente.</Note>}
      </div>
      <SolutionView res={S.solveProbability(op, a, b, c)} />
    </div>
  );
}

function BayesCalc() {
  const [names, setNames] = useState(['Enfermo', 'Sano']);
  const [pri, setPri] = useState([0.01, 0.99]);
  const [lik, setLik] = useState([0.9, 0.09]);
  return (
    <div className="split">
      <div className="card stack sticky">
        <p className="faint" style={{ margin: 0 }}>Partición A₁, A₂, … (deben sumar 1) y verosimilitudes P(B | Aᵢ).</p>
        {names.map((nm, i) => (
          <div key={i} className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
            <label className="field"><span>Suceso</span><input className="input small" value={nm} onChange={(e) => setNames(names.map((x, k) => (k === i ? e.target.value : x)))} /></label>
            <NumField label="P(Aᵢ)" value={pri[i]} min={0} max={1} onChange={(v) => setPri(pri.map((x, k) => (k === i ? v : x)))} />
            <NumField label="P(B|Aᵢ)" value={lik[i]} min={0} max={1} onChange={(v) => setLik(lik.map((x, k) => (k === i ? v : x)))} />
          </div>
        ))}
        <div className="row">
          <button className="btn small" onClick={() => { setNames([...names, `A${names.length + 1}`]); setPri([...pri, 0]); setLik([...lik, 0]); }}><Icon name="plus" size={15} /> Suceso</button>
          <button className="btn small ghost" disabled={names.length <= 2} onClick={() => { setNames(names.slice(0, -1)); setPri(pri.slice(0, -1)); setLik(lik.slice(0, -1)); }}>Quitar</button>
        </div>
      </div>
      <SolutionView res={S.solveBayes(pri, lik, names)} />
    </div>
  );
}

function CombCalc() {
  const [kind, setKind] = useState<'factorial' | 'variaciones' | 'combinaciones' | 'variaciones-rep' | 'combinaciones-rep'>('combinaciones');
  const [n, setN] = useState(10), [r, setR] = useState(3);
  return (
    <div className="split">
      <div className="card stack sticky">
        <Note kind="extension">Ampliación pedagógica (técnicas de conteo).</Note>
        <label className="field"><span>Tipo</span>
          <select className="input" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
            <option value="factorial">Factorial n!</option><option value="variaciones">Variaciones / permutaciones de n en r (orden importa)</option><option value="combinaciones">Combinaciones (orden no importa)</option><option value="variaciones-rep">Variaciones con repetición</option><option value="combinaciones-rep">Combinaciones con repetición</option>
          </select>
        </label>
        <NumField label="n" value={n} min={0} max={5000} integer onChange={setN} />
        {kind !== 'factorial' && <NumField label="r" value={r} min={0} max={5000} integer onChange={setR} />}
        <p className="faint" style={{ margin: 0 }}>¿Importa el orden? ¿Se puede repetir un elemento? Esas dos preguntas determinan la fórmula.</p>
      </div>
      <SolutionView res={S.solveCombinatorics(kind, n, r)} />
    </div>
  );
}

function CompareCalc() {
  const [sets, setSets] = useState([{ name: 'Grupo A', text: '72, 75, 78, 74, 76, 73, 77' }, { name: 'Grupo B', text: '60, 85, 70, 90, 65, 80, 75' }]);
  const method = useStore((s) => s.settings.quantileMethod);
  const parsed = sets.map((s) => ({ ...s, xs: M.parseNumbers(s.text).values }));
  const valid = parsed.filter((p) => p.xs.length > 0);
  return (
    <div className="stack">
      <div className="grid two">
        {sets.map((s, i) => (
          <div key={i} className="card stack">
            <div className="row"><input className="input small" style={{ maxWidth: 180, fontWeight: 600 }} value={s.name} onChange={(e) => setSets(sets.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} aria-label="Nombre" /><span style={{ flex: 1 }} />{sets.length > 2 && <button className="btn ghost small danger" onClick={() => setSets(sets.filter((_, k) => k !== i))}>Quitar</button>}</div>
            <DataInput value={s.text} onChange={(t) => setSets(sets.map((x, k) => (k === i ? { ...x, text: t } : x)))} rows={2} allowRandom={false} />
          </div>
        ))}
      </div>
      <div><button className="btn small" disabled={sets.length >= 6} onClick={() => setSets([...sets, { name: `Grupo ${String.fromCharCode(65 + sets.length)}`, text: '' }])}><Icon name="plus" size={15} /> Añadir conjunto</button></div>
      {valid.length > 0 && <BoxPlot title="Comparación" groups={valid.map((p) => ({ label: p.name, values: p.xs, five: M.unwrap(M.fiveNumber(p.xs, method)), mean: M.unwrap(M.mean(p.xs)) }))} methodLabel={QUANTILE_METHODS.find((q) => q.id === method)!.name} />}
      <div className="grid two">{valid.map((p) => <div key={p.name} className="card"><h3>{p.name}</h3><StatsSummary xs={p.xs} compact /></div>)}</div>
    </div>
  );
}

/** Presentación de la solución con las diez partes obligatorias. */
export function SolutionView({ res }: { res: S.SolveResult }) {
  if (!res.ok) return <div className="card"><Note kind="error"><b>No se puede calcular:</b> {res.reason}</Note></div>;
  const s = res.sol;
  const plain = [`${s.title}`, `1. Datos: ${s.given.join(' | ')}`, `2. Incógnita: ${s.unknown}`, `3. Método: ${s.method}`, `4. Fórmula: ${s.formula}`, `5. Símbolos: ${s.symbols.map(([a, b]) => `${a} = ${b}`).join('; ')}`, `6. Sustitución: ${s.substitution}`, `7. Operaciones: ${s.steps.map((x) => x.text ?? x.tex).join(' | ')}`, `8. Resultado: ${s.result.label} = ${s.result.display}`, `9. Interpretación: ${s.interpretation}`, `10. Comprobación: ${s.check}`].join('\n');
  return (
    <div className="card">
      <div className="card-head"><h3>{s.title}</h3><span className="grow" /><button className="btn ghost small" onClick={() => copyText(plain)}><Icon name="copy" size={15} /> Copiar</button></div>
      <div className="steps">
        <Step title="Datos proporcionados">{s.given.map((g, i) => <div key={i}>{g}</div>)}</Step>
        <Step title="Incógnita">{s.unknown}</Step>
        <Step title="Método">{s.method}</Step>
        <Step title="Fórmula general"><Tex tex={s.formula} display /></Step>
        <Step title="Significado de los símbolos">{s.symbols.length ? <div className="symbols">{s.symbols.map(([a, b]) => <Fragment key={a}><b>{a}</b><span>{b}</span></Fragment>)}</div> : '—'}</Step>
        <Step title="Sustitución numérica"><Tex tex={s.substitution} display /></Step>
        <Step title="Operaciones intermedias">{s.steps.length ? s.steps.map((st, i) => (st.tex ? <Tex key={i} tex={st.tex} display /> : <div key={i}>{st.text}</div>)) : '—'}</Step>
        <Step title="Resultado">
          <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{s.result.label} = {s.result.display}</div>
          {s.extra && <div className="stat-grid" style={{ marginTop: 8 }}>{s.extra.map((e) => <div key={e.label}><div className="s-l">{e.label}</div><div className="s-v">{typeof e.value === 'number' ? fmt(e.value) : e.value}</div></div>)}</div>}
        </Step>
        <Step title="Interpretación">{s.interpretation}</Step>
        <Step title="Comprobación">{s.check}</Step>
      </div>
      {s.warnings.map((w) => <Note key={w} kind="warning">{w}</Note>)}
    </div>
  );
}

function Step({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="step"><div className="step-body"><div className="step-title">{title}</div><div>{children}</div></div></div>;
}
