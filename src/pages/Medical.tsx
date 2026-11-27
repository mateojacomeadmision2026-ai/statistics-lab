/** Estadística médica: casos EDUCATIVOS. No es una herramienta clínica ni de diagnóstico. */
import { useState } from 'react';
import * as M from '../core/math';
import { fmt, pct } from '../core/math/format';
import { PageHeader, Note, Slider, Tabs, NumField } from '../ui/controls';
import { LineChart, HistogramChart, BoxPlot } from '../charts/charts';
import { Tex } from '../ui/Tex';
import { builtinDatasets } from '../content/datasets';
import { useStore } from '../storage/store';
import { href } from '../ui/router';

export default function Medical() {
  const [tab, setTab] = useState<'pruebas' | 'tabla' | 'epidemio' | 'variables'>('pruebas');
  return (
    <>
      <PageHeader title="Estadística médica" lead="Aplicaciones de la estadística y la probabilidad a las ciencias de la salud: pruebas diagnósticas, teorema de Bayes, prevalencia e incidencia, riesgo y variables clínicas." />
      <Note kind="warning"><b>Contenido exclusivamente educativo.</b> Los datos y casos son simulados o ilustrativos. Esta sección no es una herramienta clínica, no sirve para diagnosticar y no sustituye el juicio de un profesional de la salud.</Note>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'pruebas', label: 'Pruebas diagnósticas' }, { id: 'tabla', label: 'Tabla 2×2' }, { id: 'epidemio', label: 'Incidencia, prevalencia y riesgo' }, { id: 'variables', label: 'Variables clínicas' }]} />
      {tab === 'pruebas' && <Diagnostic />}
      {tab === 'tabla' && <Table2x2 />}
      {tab === 'epidemio' && <Epidemiology />}
      {tab === 'variables' && <ClinicalVars />}
    </>
  );
}

function Diagnostic() {
  const [prev, setPrev] = useState(0.01);
  const [sens, setSens] = useState(0.9);
  const [spec, setSpec] = useState(0.91);
  const N = 10000;
  const nf = M.naturalFrequencies(N, prev, sens, spec);
  const pv = M.unwrap(M.predictiveValues(prev, sens, spec));
  const prevs = Array.from({ length: 50 }, (_, i) => 0.001 * Math.pow(500, i / 49));
  const curves = prevs.map((p) => M.unwrap(M.predictiveValues(p, sens, spec)));
  const cells = 400;
  const sick = Math.round(prev * cells), tp = Math.round(sens * sick), fp = Math.round((1 - spec) * (cells - sick));
  return (
    <div className="split">
      <div className="card stack sticky">
        <Slider label="Prevalencia P(E)" value={prev} min={0.001} max={0.5} step={0.001} onChange={setPrev} format={(v) => pct(v, 1)} />
        <Slider label="Sensibilidad P(+ | E)" value={sens} min={0.5} max={1} step={0.005} onChange={setSens} format={(v) => pct(v, 1)} />
        <Slider label="Especificidad P(− | Eᶜ)" value={spec} min={0.5} max={1} step={0.005} onChange={setSpec} format={(v) => pct(v, 1)} />
        <div className="stat-grid">
          <div><div className="s-l">VPP = P(E | +)</div><div className="s-v">{pv.ppv === null ? 'No definido' : pct(pv.ppv, 2)}</div></div>
          <div><div className="s-l">VPN = P(Eᶜ | −)</div><div className="s-v">{pv.npv === null ? 'No definido' : pct(pv.npv, 2)}</div></div>
          <div><div className="s-l">P(+)</div><div className="s-v">{pct(pv.pPos, 2)}</div></div>
          <div><div className="s-l">LR+</div><div className="s-v">{spec < 1 ? fmt(sens / (1 - spec), 2) : '∞'}</div></div>
        </div>
      </div>
      <div className="stack">
        <div className="card">
          <h3>Frecuencias naturales: {fmt(N, 0)} personas hipotéticas</h3>
          <div className="table-wrap"><table className="data">
            <thead><tr><th /><th>Enfermos</th><th>Sanos</th><th>Total</th></tr></thead>
            <tbody>
              <tr><td>Prueba +</td><td>{fmt(nf.tp, 1)} <span className="faint">(VP)</span></td><td>{fmt(nf.fp, 1)} <span className="faint">(FP)</span></td><td>{fmt(nf.tp + nf.fp, 1)}</td></tr>
              <tr><td>Prueba −</td><td>{fmt(nf.fn, 1)} <span className="faint">(FN)</span></td><td>{fmt(nf.tn, 1)} <span className="faint">(VN)</span></td><td>{fmt(nf.fn + nf.tn, 1)}</td></tr>
              <tr><td>Total</td><td>{fmt(nf.tp + nf.fn, 1)}</td><td>{fmt(nf.fp + nf.tn, 1)}</td><td>{fmt(N, 0)}</td></tr>
            </tbody>
          </table></div>
          <p>De los {fmt(nf.tp + nf.fp, 0)} positivos, solo {fmt(nf.tp, 0)} están enfermos: VPP = {fmt(nf.tp, 1)}/{fmt(nf.tp + nf.fp, 1)} = <b>{pv.ppv === null ? '—' : pct(pv.ppv, 2)}</b>.</p>
          <div className="formula-box"><Tex display tex={`VPP = \\frac{${fmt(sens, 3).replace(',', '{,}')}\\cdot ${fmt(prev, 3).replace(',', '{,}')}}{${fmt(sens, 3).replace(',', '{,}')}\\cdot ${fmt(prev, 3).replace(',', '{,}')} + ${fmt(1 - spec, 3).replace(',', '{,}')}\\cdot ${fmt(1 - prev, 3).replace(',', '{,}')}} = ${pv.ppv === null ? '\\text{no definido}' : fmt(pv.ppv, 4).replace(',', '{,}')}`} /></div>
        </div>
        <div className="card">
          <h3>Matriz de 400 personas</h3>
          <svg viewBox="0 0 400 210" style={{ width: '100%', maxWidth: 560 }} role="img" aria-label={`De 400 personas, ${sick} enfermas; ${tp} verdaderos positivos y ${fp} falsos positivos.`}>
            {Array.from({ length: cells }, (_, i) => {
              const isSick = i < sick, pos = isSick ? i < tp : i - sick < fp;
              const x = (i % 40) * 10 + 5, y = Math.floor(i / 40) * 21 + 10;
              return isSick ? <rect key={i} x={x - 4} y={y - 4} width={8} height={8} rx={1.5} fill={pos ? 'var(--c4)' : 'none'} stroke="var(--c4)" strokeWidth={1.4} /> : <circle key={i} cx={x} cy={y} r={3.8} fill={pos ? 'var(--c2)' : 'none'} stroke={pos ? 'var(--c2)' : 'var(--line-strong)'} strokeWidth={1.4} />;
            })}
          </svg>
          <p className="faint">■ enfermo · ● sano · relleno = prueba positiva. Rojo relleno: verdaderos positivos; naranja relleno: falsos positivos.</p>
        </div>
        <LineChart title="Valores predictivos según la prevalencia (sensibilidad y especificidad fijas)" x={prevs.map((p) => p * 100)} series={[{ label: 'VPP', values: curves.map((c) => c.ppv ?? NaN) }, { label: 'VPN', values: curves.map((c) => c.npv ?? NaN), dash: '6 3' }]} yDomain={[0, 1]} xLabel="Prevalencia (%), escala log." yLabel="Probabilidad" logX />
        <Note kind="info">Con prevalencia baja, incluso una prueba con buena sensibilidad y especificidad produce muchos falsos positivos: el VPP depende tanto de la prueba como de la prevalencia (teorema de Bayes). Por eso los cribados se interpretan en función de la población.</Note>
      </div>
    </div>
  );
}

function Table2x2() {
  const [t, setT] = useState({ tp: 90, fp: 45, fn: 10, tn: 855 });
  const d = M.diagnosticFromTable(t);
  const show = (r: M.Res) => (r.ok ? pct(r.value, 2) : 'No definido');
  return (
    <div className="grid two">
      <div className="card stack">
        <h3 style={{ margin: 0 }}>Introduce los conteos</h3>
        <div className="table-wrap"><table className="data"><thead><tr><th /><th>Enfermo (E)</th><th>Sano (Eᶜ)</th></tr></thead><tbody>
          <tr><td>Prueba +</td><td><NumField label="VP" value={t.tp} min={0} integer onChange={(v) => setT({ ...t, tp: v })} /></td><td><NumField label="FP" value={t.fp} min={0} integer onChange={(v) => setT({ ...t, fp: v })} /></td></tr>
          <tr><td>Prueba −</td><td><NumField label="FN" value={t.fn} min={0} integer onChange={(v) => setT({ ...t, fn: v })} /></td><td><NumField label="VN" value={t.tn} min={0} integer onChange={(v) => setT({ ...t, tn: v })} /></td></tr>
        </tbody></table></div>
      </div>
      <div className="card">
        {!d.ok ? <Note kind="error">{d.reason}</Note> : (
          <div className="table-wrap"><table className="data"><thead><tr><th>Medida</th><th>Fórmula</th><th>Valor</th></tr></thead><tbody>
            <tr><td>Sensibilidad</td><td><Tex tex="\tfrac{VP}{VP+FN}" /></td><td>{show(d.value.sensitivity)}</td></tr>
            <tr><td>Especificidad</td><td><Tex tex="\tfrac{VN}{VN+FP}" /></td><td>{show(d.value.specificity)}</td></tr>
            <tr><td>VPP</td><td><Tex tex="\tfrac{VP}{VP+FP}" /></td><td>{show(d.value.ppv)}</td></tr>
            <tr><td>VPN</td><td><Tex tex="\tfrac{VN}{VN+FN}" /></td><td>{show(d.value.npv)}</td></tr>
            <tr><td>Prevalencia (en la tabla)</td><td><Tex tex="\tfrac{VP+FN}{N}" /></td><td>{show(d.value.prevalence)}</td></tr>
            <tr><td>Exactitud</td><td><Tex tex="\tfrac{VP+VN}{N}" /></td><td>{show(d.value.accuracy)}</td></tr>
            <tr><td>Razón de verosimilitud +</td><td><Tex tex="\tfrac{Se}{1-Es}" /></td><td>{d.value.lrPositive.ok ? fmt(d.value.lrPositive.value, 3) : 'No definida'}</td></tr>
            <tr><td>Razón de verosimilitud −</td><td><Tex tex="\tfrac{1-Se}{Es}" /></td><td>{d.value.lrNegative.ok ? fmt(d.value.lrNegative.value, 3) : 'No definida'}</td></tr>
          </tbody></table></div>
        )}
        <p className="faint">Los valores predictivos calculados en una tabla solo son válidos para una población con la misma prevalencia que la del estudio.</p>
      </div>
    </div>
  );
}

function Epidemiology() {
  const [pop, setPop] = useState(20000);
  const [existing, setExisting] = useState(600);
  const [newCases, setNewCases] = useState(150);
  const [years, setYears] = useState(1);
  const [a, setA] = useState(30), [b, setB] = useState(970), [c, setC] = useState(10), [d, setD] = useState(990);
  const atRisk = pop - existing;
  const rE = a / (a + b), rN = c / (c + d);
  return (
    <div className="grid two">
      <div className="card stack">
        <h3 style={{ margin: 0 }}>Prevalencia e incidencia</h3>
        <NumField label="Población" value={pop} min={1} integer onChange={setPop} />
        <NumField label="Casos existentes en un momento (prevalentes)" value={existing} min={0} integer onChange={setExisting} />
        <NumField label="Casos nuevos durante el periodo" value={newCases} min={0} integer onChange={setNewCases} />
        <NumField label="Duración del periodo (años)" value={years} min={0.1} onChange={setYears} />
        {existing > pop || newCases > atRisk ? <Note kind="error">Los casos no pueden superar a la población (en riesgo).</Note> : (
          <div className="stat-grid">
            <div><div className="s-l">Prevalencia puntual</div><div className="s-v">{pct(existing / pop, 2)}</div></div>
            <div><div className="s-l">Incidencia acumulada</div><div className="s-v">{pct(newCases / atRisk, 2)}</div></div>
            <div><div className="s-l">Por 1000 en riesgo y año (aprox.)</div><div className="s-v">{fmt((newCases / atRisk / years) * 1000, 2)}</div></div>
          </div>
        )}
        <p className="faint" style={{ margin: 0 }}>La <b>prevalencia</b> es la proporción de personas que tienen la enfermedad en un momento (casos existentes). La <b>incidencia acumulada</b> es la proporción de personas en riesgo que la desarrollan durante un periodo (casos nuevos; el denominador excluye a quienes ya estaban enfermos).</p>
      </div>
      <div className="card stack">
        <h3 style={{ margin: 0 }}>Riesgo relativo y razón de probabilidades</h3>
        <div className="table-wrap"><table className="data"><thead><tr><th /><th>Enferma</th><th>No enferma</th></tr></thead><tbody>
          <tr><td>Expuestos</td><td><NumField label="a" value={a} min={0} integer onChange={setA} /></td><td><NumField label="b" value={b} min={0} integer onChange={setB} /></td></tr>
          <tr><td>No expuestos</td><td><NumField label="c" value={c} min={0} integer onChange={setC} /></td><td><NumField label="d" value={d} min={0} integer onChange={setD} /></td></tr>
        </tbody></table></div>
        <div className="stat-grid">
          <div><div className="s-l">Riesgo en expuestos</div><div className="s-v">{a + b ? pct(rE, 2) : '—'}</div></div>
          <div><div className="s-l">Riesgo en no expuestos</div><div className="s-v">{c + d ? pct(rN, 2) : '—'}</div></div>
          <div><div className="s-l">Riesgo relativo</div><div className="s-v">{rN > 0 && a + b > 0 ? fmt(rE / rN, 3) : 'No definido'}</div></div>
          <div><div className="s-l">Diferencia de riesgos</div><div className="s-v">{a + b && c + d ? pct(rE - rN, 2) : '—'}</div></div>
          <div><div className="s-l">Odds ratio</div><div className="s-v">{b > 0 && c > 0 ? fmt((a * d) / (b * c), 3) : 'No definida'}</div></div>
        </div>
        <Note kind="info">RR = 3 significa que el riesgo en expuestos es el triple. Un riesgo relativo alto con riesgos absolutos muy pequeños (0,3 % frente a 0,1 %) puede tener poca relevancia práctica: siempre conviene mirar también la diferencia absoluta. Asociación no implica causalidad.</Note>
      </div>
    </div>
  );
}

function ClinicalVars() {
  const ds = builtinDatasets()[0];
  const method = useStore((s) => s.settings.quantileMethod);
  const [col, setCol] = useState(6);
  const numCols = [1, 4, 5, 6, 7, 8];
  const vals = ds.rows.map((r) => r[col]).filter((v): v is string => v !== null).map(Number);
  const g = M.groupedTable(vals);
  const bySex = ['F', 'M'].map((s) => ({ label: s === 'F' ? 'Mujeres' : 'Hombres', values: ds.rows.filter((r) => r[2] === s && r[col] !== null).map((r) => Number(r[col])) }));
  const imc = ds.rows.map((r) => Number(r[5]) / (Number(r[4]) / 100) ** 2);
  return (
    <div className="stack">
      <div className="row">
        <label className="field"><span>Variable (conjunto simulado de pacientes)</span><select className="input" value={col} onChange={(e) => setCol(Number(e.target.value))}>{numCols.map((j) => <option key={j} value={j}>{ds.columns[j]}</option>)}</select></label>
        <a className="btn" style={{ alignSelf: 'flex-end' }} href={href('/datos')}>Abrir en el explorador de datos</a>
      </div>
      <div className="grid two">
        {g.ok && <HistogramChart rows={g.value.rows} title={`Distribución de ${ds.columns[col]}`} overlays={[{ id: 'm', label: `Media ${fmt(M.unwrap(M.mean(vals)), 1)}`, value: M.unwrap(M.mean(vals)), color: 'var(--c4)' }, { id: 'me', label: `Mediana ${fmt(M.unwrap(M.median(vals)), 1)}`, value: M.unwrap(M.median(vals)), color: 'var(--c3)', dash: '6 3' }]} />}
        <BoxPlot title={`${ds.columns[col]} por sexo`} groups={bySex.filter((x) => x.values.length > 1).map((x) => ({ ...x, five: M.unwrap(M.fiveNumber(x.values, method)), mean: M.unwrap(M.mean(x.values)) }))} methodLabel={method} />
      </div>
      <div className="card">
        <h3>Índice de masa corporal (variable derivada)</h3>
        <p className="muted">IMC = peso (kg) / estatura (m)². Media simulada: {fmt(M.unwrap(M.mean(imc)), 2)} kg/m²; desviación estándar: {fmt(M.unwrap(M.sd(imc, 'muestral')), 2)}. Grupos sanguíneos, sexo, tabaquismo y satisfacción son variables cualitativas (nominal, dicotómica, dicotómica y ordinal respectivamente).</p>
        <Note kind="warning">Observa que la glucosa tiene asimetría positiva y valores atípicos: la mediana y el RIC la describen mejor que la media y la desviación estándar. Los valores faltantes (NA) se excluyen de los cálculos, nunca se tratan como 0.</Note>
      </div>
    </div>
  );
}
