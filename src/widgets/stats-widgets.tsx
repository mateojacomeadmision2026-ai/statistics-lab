/** Visualizaciones interactivas de los módulos 3, 4 y 5. */
import { useMemo, useState } from 'react';
import * as M from '../core/math';
import { fmt } from '../core/math/format';
import { DataInput } from '../ui/DataInput';
import { HistogramChart, DotPlot, BarChart, PieChart, BoxPlot, ParetoChart, LineChart, ScatterChart, StemLeafView, Overlay, Band } from '../charts/charts';
import { Note, Seg, Slider, NumField } from '../ui/controls';
import { StatsSummary } from './StatsSummary';
import { useStore } from '../storage/store';
import { QUANTILE_METHODS, QuantileMethod } from '../core/math/quantiles';
import { createRng } from '../core/math/rng';
import { Tex } from '../ui/Tex';

const F = (x: number, d = 4) => fmt(x, d);

export function statOverlays(xs: number[], method: QuantileMethod, opts: { mean?: boolean; median?: boolean; mode?: boolean; quartiles?: boolean; sd?: boolean } = { mean: true, median: true }) {
  const lines: Overlay[] = [];
  const bands: Band[] = [];
  const m = M.mean(xs);
  const med = M.median(xs);
  if (opts.mean && m.ok) lines.push({ id: 'media', label: `Media ${F(m.value, 2)}`, value: m.value, color: 'var(--c4)' });
  if (opts.median && med.ok) lines.push({ id: 'mediana', label: `Mediana ${F(med.value, 2)}`, value: med.value, color: 'var(--c3)', dash: '6 3' });
  if (opts.mode) {
    const mo = M.mode(xs);
    if (mo.ok && mo.value.kind !== 'sin-moda') mo.value.modes.slice(0, 3).forEach((v, i) => lines.push({ id: 'moda' + i, label: `Moda ${F(v, 2)}`, value: v, color: 'var(--c5)', dash: '2 3' }));
  }
  if (opts.quartiles) {
    const q1 = M.quantile(xs, 0.25, method), q3 = M.quantile(xs, 0.75, method);
    if (q1.ok) lines.push({ id: 'q1', label: `Q₁ ${F(q1.value, 2)}`, value: q1.value, color: 'var(--c6)', dash: '1 3' });
    if (q3.ok) lines.push({ id: 'q3', label: `Q₃ ${F(q3.value, 2)}`, value: q3.value, color: 'var(--c6)', dash: '1 3' });
  }
  if (opts.sd && m.ok) {
    const s = M.sd(xs, 'muestral');
    if (s.ok) {
      bands.push({ id: 'sd1', label: 'x̄ ± 1s', from: m.value - s.value, to: m.value + s.value, color: 'var(--c4)' });
      bands.push({ id: 'sd2', label: 'x̄ ± 2s', from: m.value - 2 * s.value, to: m.value + 2 * s.value, color: 'var(--c4)' });
    }
  }
  return { lines, bands };
}

// ═══════════ Generador de tablas de frecuencia ═══════════
export function TableGenerator({ grouped: initialGrouped = false, showStats }: { grouped?: boolean; showStats?: boolean }) {
  const [text, setText] = useState('162 158 171 165 170 168 175 160 166 172 169 163 178 167 161 174 159 170 164 168 173 166 171 157 180 165 169 162 176 167');
  const [xs, setXs] = useState<number[]>(() => M.parseNumbers(text).values);
  const [grouped, setGrouped] = useState(initialGrouped);
  const [rule, setRule] = useState<M.KRule>('sturges');
  const [k, setK] = useState(6);
  const table = useMemo(() => (grouped ? M.groupedTable(xs, { rule, k }) : null), [xs, grouped, rule, k]);
  const discrete = useMemo(() => M.discreteTable(xs), [xs]);
  const gstats = table && table.ok ? M.groupedStats(table.value.rows) : null;
  return (
    <div className="card sunken stack">
      <DataInput value={text} onChange={(t, p) => { setText(t); setXs(p.values); }} rows={3} />
      <div className="row">
        <Seg label="Tipo de tabla" value={grouped ? 'g' : 'd'} onChange={(v) => setGrouped(v === 'g')} options={[{ value: 'd', label: 'Por valores' }, { value: 'g', label: 'Agrupada en intervalos' }]} />
        {grouped && <Seg label="Número de intervalos" value={rule} onChange={setRule} options={[{ value: 'sturges', label: 'Sturges' }, { value: 'raiz', label: '√n' }, { value: 'manual', label: 'Manual' }]} />}
        {grouped && rule === 'manual' && <div style={{ width: 160 }}><Slider label="k" value={k} min={2} max={15} onChange={setK} /></div>}
      </div>
      {xs.length === 0 && <Note kind="warning">Introduce al menos un dato numérico.</Note>}
      {grouped && table && !table.ok && <Note kind="warning">{table.reason}</Note>}
      {grouped && table && table.ok && (
        <>
          <details open>
            <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Procedimiento paso a paso</summary>
            <ol style={{ margin: '8px 0', paddingLeft: 20 }}>{table.value.steps.map((s, i) => <li key={i} style={{ marginBottom: 4 }}>{s.replace(/^\d+\.\s*/, '')}</li>)}</ol>
          </details>
          <FreqTableView rows={table.value.rows} grouped n={table.value.n} />
          <div className="grid two">
            <HistogramChart rows={table.value.rows} title="Histograma" variant="histograma+poligono" height={260} {...statOverlays(xs, 'tipo7', { mean: true, median: true })} overlays={gstats && gstats.ok ? [{ id: 'mg', label: `x̄ agrupada ${F(gstats.value.mean, 2)}`, value: gstats.value.mean, color: 'var(--c4)' }, { id: 'meg', label: `Me agrupada ${F(gstats.value.median, 2)}`, value: gstats.value.median, color: 'var(--c3)', dash: '6 3' }] : []} />
            <HistogramChart rows={table.value.rows} title="Ojiva" variant="ojiva" height={260} relative />
          </div>
          {(showStats ?? true) && gstats && gstats.ok && (
            <div className="stat-grid">
              <div><div className="s-l">Media agrupada (aprox.)</div><div className="s-v">{F(gstats.value.mean)}</div></div>
              <div><div className="s-l">Mediana agrupada (aprox.)</div><div className="s-v">{F(gstats.value.median)}</div></div>
              <div><div className="s-l">Moda (Czuber, aprox.)</div><div className="s-v">{gstats.value.modes.length ? gstats.value.modes.map((x) => F(x, 3)).join('; ') : 'Sin moda'}</div></div>
              <div><div className="s-l">s agrupada (aprox.)</div><div className="s-v">{gstats.value.sdSample !== null ? F(gstats.value.sdSample) : '—'}</div></div>
              <div><div className="s-l">Media exacta (datos)</div><div className="s-v">{F(M.unwrap(M.mean(xs)))}</div></div>
              <div><div className="s-l">Mediana exacta (datos)</div><div className="s-v">{F(M.unwrap(M.median(xs)))}</div></div>
            </div>
          )}
          <p className="faint" style={{ margin: 0 }}>Las medidas agrupadas son aproximaciones: compáralas con las exactas calculadas con los datos originales.</p>
        </>
      )}
      {!grouped && xs.length > 0 && (
        <>
          <FreqTableView rows={discrete.map((r) => ({ ...r, value: F(r.value) }))} n={xs.length} />
          <BarChart title="Diagrama de barras (frecuencias por valor)" labels={discrete.map((r) => F(r.value))} series={[{ label: 'Frecuencia', values: discrete.map((r) => r.fi) }]} height={240} horizontalLabels={discrete.length < 14} />
        </>
      )}
    </div>
  );
}

export function FreqTableView({ rows, grouped, n }: { rows: (M.FreqRow<string> & { mark?: number; width?: number; density?: number })[]; grouped?: boolean; n: number }) {
  return (
    <div className="table-wrap">
      <table className="data">
        <caption className="sr-only">Tabla de distribución de frecuencias</caption>
        <thead>
          <tr>
            <th>{grouped ? 'Intervalo' : 'Valor'}</th>
            {grouped && <th>Marca xᵢ</th>}
            <th>fᵢ</th><th>Fᵢ</th><th>hᵢ</th><th>Hᵢ</th><th>%</th><th>% acum.</th>
            {grouped && <th>fᵢ/Aᵢ</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.value}>
              <td>{r.value}</td>
              {grouped && <td>{F(r.mark!)}</td>}
              <td>{r.fi}</td><td>{r.Fi}</td><td>{F(r.hi)}</td><td>{F(r.Hi)}</td><td>{fmt(r.pi, 2)}</td><td>{fmt(r.Pi, 2)}</td>
              {grouped && <td>{F(r.density!)}</td>}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><td>Total</td>{grouped && <td />}<td>{n}</td><td /><td>{F(rows.reduce((a, r) => a + r.hi, 0))}</td><td /><td>{fmt(rows.reduce((a, r) => a + r.pi, 0), 2)}</td><td />{grouped && <td />}</tr>
        </tfoot>
      </table>
    </div>
  );
}

// ═══════════ Medidas arrastrables ═══════════
export function DraggableMeasures({ outlier }: { outlier?: boolean }) {
  const method = useStore((s) => s.settings.quantileMethod);
  const [xs, setXs] = useState([3, 5, 5, 6, 7, 8, 9]);
  const [show, setShow] = useState({ mean: true, median: true, mode: true, quartiles: false, sd: false });
  const ov = statOverlays(xs, method, show);
  const lo = Math.min(0, ...xs), hi = Math.max(outlier ? 40 : 15, ...xs);
  return (
    <div className="card sunken stack">
      <p className="muted" style={{ margin: 0 }}>Arrastra los puntos (o selecciónalos con Tab y usa las flechas) y observa cómo cambian las medidas en tiempo real.</p>
      <DotPlot title="Datos arrastrables" values={xs} onChange={(i, v) => setXs((a) => a.map((x, k) => (k === i ? v : x)))} domain={[lo, hi]} {...ov} overlays={ov.lines} height={200} />
      <div className="row">
        {(['mean', 'median', 'mode', 'quartiles', 'sd'] as const).map((k) => (
          <label key={k} className="check"><input type="checkbox" checked={show[k]} onChange={(e) => setShow({ ...show, [k]: e.target.checked })} />{{ mean: 'Media', median: 'Mediana', mode: 'Moda', quartiles: 'Cuartiles', sd: 'Bandas ±s' }[k]}</label>
        ))}
      </div>
      <div className="row">
        <button className="btn small" onClick={() => setXs([...xs, Math.round(((xs.reduce((a, b) => a + b, 0) / xs.length) || 5) * 10) / 10])}>Añadir punto</button>
        <button className="btn small" disabled={xs.length <= 1} onClick={() => setXs(xs.slice(0, -1))}>Quitar punto</button>
        {outlier && <button className="btn small" onClick={() => setXs([...xs, 38])}>Añadir valor extremo (38)</button>}
        <button className="btn small ghost" onClick={() => setXs([3, 5, 5, 6, 7, 8, 9])}>Reiniciar</button>
      </div>
      <StatsSummary xs={xs} compact />
      <MeasuresExplanation xs={xs} />
    </div>
  );
}

/** Explicación dinámica basada en reglas matemáticas. */
export function MeasuresExplanation({ xs }: { xs: number[] }) {
  const m = M.mean(xs), med = M.median(xs);
  if (!m.ok || !med.ok) return null;
  const d = m.value - med.value;
  const s = M.sd(xs, 'muestral');
  const rel = s.ok && s.value > 0 ? d / s.value : 0;
  let msg: string;
  if (Math.abs(rel) < 0.1) msg = `La media (${F(m.value, 2)}) y la mediana (${F(med.value, 2)}) casi coinciden: la distribución es aproximadamente simétrica.`;
  else if (d > 0) msg = `La media (${F(m.value, 2)}) es mayor que la mediana (${F(med.value, 2)}): algunos valores grandes «tiran» de la media hacia la derecha (asimetría positiva). La mediana solo depende del orden y no se ve arrastrada.`;
  else msg = `La media (${F(m.value, 2)}) es menor que la mediana (${F(med.value, 2)}): hay valores pequeños que arrastran la media hacia la izquierda (asimetría negativa).`;
  return <Note kind="info">{msg}</Note>;
}

// ═══════════ Comparación de métodos de cuantiles ═══════════
export function QuantileMethodsWidget() {
  const [text, setText] = useState('1, 2, 3, 4, 5, 6, 7, 8, 9, 10');
  const [xs, setXs] = useState<number[]>(() => M.parseNumbers(text).values);
  const [p, setP] = useState(0.25);
  return (
    <div className="card sunken stack">
      <DataInput value={text} onChange={(t, pr) => { setText(t); setXs(pr.values); }} rows={2} allowRandom={false} />
      <Slider label="Orden del cuantil p" value={p} min={0.01} max={0.99} step={0.01} onChange={setP} format={(v) => `${fmt(v, 2)} (P${Math.round(v * 100)})`} />
      {xs.length > 0 && (
        <div className="table-wrap">
          <table className="data">
            <thead><tr><th>Convención</th><th className="left">Usada por</th><th>Resultado</th></tr></thead>
            <tbody>
              {QUANTILE_METHODS.map((qm) => {
                const r = M.quantileDetail(xs, p, qm.id);
                return (
                  <tr key={qm.id}>
                    <td title={r.ok ? r.value.explanation : ''}>{qm.name} <span className="faint">({qm.id.replace('tipo', 'tipo ')})</span></td>
                    <td className="left faint">{qm.usedBy}</td>
                    <td><b>{r.ok ? F(r.value.value) : '—'}</b></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="faint" style={{ margin: 0 }}>Pasa el cursor sobre cada fila para ver el procedimiento. Las diferencias se reducen al aumentar n.</p>
    </div>
  );
}

// ═══════════ Tabla de cálculo de la varianza ═══════════
export function VarianceTable({ frequencies: initFreq }: { frequencies?: boolean }) {
  const [text, setText] = useState('2, 4, 4, 6, 8');
  const [freqText, setFreqText] = useState('1, 3, 4, 2');
  const [valsText, setValsText] = useState('1, 2, 3, 4');
  const [useFreq, setUseFreq] = useState(!!initFreq);
  const [kind, setKind] = useState<M.VarKind>('muestral');
  const [xs, setXs] = useState<number[]>(() => M.parseNumbers(text).values);
  const vals = M.parseNumbers(valsText).values;
  const fr = M.parseNumbers(freqText).values;
  const rows = useFreq ? vals.map((v, i) => ({ x: v, f: fr[i] ?? NaN })) : M.discreteTable(xs).map((r) => ({ x: r.value, f: r.fi }));
  const badF = rows.some((r) => !Number.isInteger(r.f) || r.f < 0) || (useFreq && vals.length !== fr.length);
  const n = rows.reduce((a, r) => a + (Number.isFinite(r.f) ? r.f : 0), 0);
  const mean = n ? M.sum(rows.map((r) => r.x * r.f)) / n : NaN;
  const ss = M.sum(rows.map((r) => r.f * (r.x - mean) ** 2));
  const sad = M.sum(rows.map((r) => r.f * Math.abs(r.x - mean)));
  const denom = kind === 'muestral' ? n - 1 : n;
  return (
    <div className="card sunken stack">
      <div className="row">
        <Seg label="Entrada" value={useFreq ? 'f' : 'd'} onChange={(v) => setUseFreq(v === 'f')} options={[{ value: 'd', label: 'Datos individuales' }, { value: 'f', label: 'Valores y frecuencias' }]} />
        <Seg label="Tipo" value={kind} onChange={setKind} options={[{ value: 'muestral', label: 'Muestra (n − 1)' }, { value: 'poblacional', label: 'Población (N)' }]} />
      </div>
      {useFreq ? (
        <div className="grid two">
          <label className="field"><span>Valores xᵢ</span><input className="input" value={valsText} onChange={(e) => setValsText(e.target.value)} /></label>
          <label className="field"><span>Frecuencias fᵢ</span><input className="input" value={freqText} onChange={(e) => setFreqText(e.target.value)} /></label>
        </div>
      ) : (
        <DataInput value={text} onChange={(t, p) => { setText(t); setXs(p.values); }} rows={2} allowRandom={false} />
      )}
      {badF ? <Note kind="warning">Las frecuencias deben ser enteros no negativos y debe haber una por cada valor.</Note> : n === 0 ? <Note kind="warning">No hay datos.</Note> : (
        <>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>xᵢ</th><th>fᵢ</th><th>fᵢ·xᵢ</th><th>xᵢ − x̄</th><th>|xᵢ − x̄|</th><th>(xᵢ − x̄)²</th><th>fᵢ·(xᵢ − x̄)²</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.x}><td>{F(r.x)}</td><td>{r.f}</td><td>{F(r.f * r.x)}</td><td>{F(r.x - mean)}</td><td>{F(Math.abs(r.x - mean))}</td><td>{F((r.x - mean) ** 2)}</td><td>{F(r.f * (r.x - mean) ** 2)}</td></tr>
                ))}
              </tbody>
              <tfoot><tr><td>Σ</td><td>{n}</td><td>{F(M.sum(rows.map((r) => r.f * r.x)))}</td><td>{F(M.sum(rows.map((r) => r.f * (r.x - mean))))}</td><td>{F(sad)}</td><td /><td>{F(ss)}</td></tr></tfoot>
            </table>
          </div>
          <div className="formula-box">
            <Tex display tex={`\\bar{x} = \\frac{${F(M.sum(rows.map((r) => r.f * r.x))).replace(',', '{,}')}}{${n}} = ${F(mean).replace(',', '{,}')}`} />
            {denom > 0 ? (
              <Tex display tex={`${kind === 'muestral' ? 's^2' : '\\sigma^2'} = \\frac{${F(ss).replace(',', '{,}')}}{${kind === 'muestral' ? `${n} - 1` : n}} = ${F(ss / denom).replace(',', '{,}')} \\qquad ${kind === 'muestral' ? 's' : '\\sigma'} = \\sqrt{${F(ss / denom).replace(',', '{,}')}} = ${F(Math.sqrt(ss / denom)).replace(',', '{,}')}`} />
            ) : (
              <p style={{ color: 'var(--warn)' }}>Con n = 1 la varianza muestral no está definida (división entre 0).</p>
            )}
          </div>
          <p className="faint" style={{ margin: 0 }}>Observa que Σfᵢ(xᵢ − x̄) = 0 (salvo redondeo): por eso hay que elevar al cuadrado o usar valores absolutos. DAM = {F(sad / n)}.</p>
        </>
      )}
    </div>
  );
}

// ═══════════ Misma media, distinta dispersión ═══════════
export function SameMeanWidget() {
  const [spreadA, setSpreadA] = useState(2);
  const [spreadB, setSpreadB] = useState(8);
  const base = [-1.5, -1, -0.5, -0.2, 0, 0.2, 0.5, 1, 1.5];
  const A = base.map((b) => Math.round((50 + b * spreadA) * 10) / 10);
  const B = base.map((b) => Math.round((50 + b * spreadB) * 10) / 10);
  const method = useStore((s) => s.settings.quantileMethod);
  const fiveA = M.unwrap(M.fiveNumber(A, method)), fiveB = M.unwrap(M.fiveNumber(B, method));
  return (
    <div className="card sunken stack">
      <div className="grid two">
        <Slider label="Dispersión del grupo A" value={spreadA} min={0} max={15} step={0.5} onChange={setSpreadA} />
        <Slider label="Dispersión del grupo B" value={spreadB} min={0} max={15} step={0.5} onChange={setSpreadB} />
      </div>
      <BoxPlot title="Dos grupos con la misma media (50)" groups={[{ label: 'Grupo A', values: A, five: fiveA, mean: M.unwrap(M.mean(A)) }, { label: 'Grupo B', values: B, five: fiveB, mean: M.unwrap(M.mean(B)) }]} methodLabel={QUANTILE_METHODS.find((m) => m.id === method)!.name} />
      <div className="grid two">
        <DotPlot title="Grupo A" values={A} domain={[20, 80]} height={150} {...statOverlays(A, method, { mean: true, sd: true })} overlays={statOverlays(A, method, { mean: true }).lines} />
        <DotPlot title="Grupo B" values={B} domain={[20, 80]} height={150} {...statOverlays(B, method, { mean: true, sd: true })} overlays={statOverlays(B, method, { mean: true }).lines} />
      </div>
      <div className="stat-grid">
        <div><div className="s-l">Media A / B</div><div className="s-v">{F(M.unwrap(M.mean(A)), 2)} / {F(M.unwrap(M.mean(B)), 2)}</div></div>
        <div><div className="s-l">s A / B</div><div className="s-v">{F(M.unwrap(M.sd(A, 'muestral')), 3)} / {F(M.unwrap(M.sd(B, 'muestral')), 3)}</div></div>
        <div><div className="s-l">Rango A / B</div><div className="s-v">{F(M.unwrap(M.range(A)), 2)} / {F(M.unwrap(M.range(B)), 2)}</div></div>
        <div><div className="s-l">RIC A / B</div><div className="s-v">{F(fiveA.iqr, 2)} / {F(fiveB.iqr, 2)}</div></div>
      </div>
      <Note kind="tip">{spreadA === spreadB ? 'Ambos grupos tienen la misma media y la misma dispersión.' : `Ambos grupos tienen media 50, pero el grupo ${spreadA > spreadB ? 'A' : 'B'} está ${F(Math.max(spreadA, spreadB) / Math.max(0.0001, Math.min(spreadA, spreadB)), 2)} veces más disperso. La media sola no describe una distribución.`}</Note>
    </div>
  );
}

// ═══════════ Transformaciones lineales ═══════════
export function TransformWidget() {
  const [a, setA] = useState(0);
  const [b, setB] = useState(1);
  const xs = [36.2, 36.5, 36.8, 37.0, 37.1, 37.4, 37.9];
  const ys = M.linearTransform(xs, a, b);
  const st = (v: number[]) => ({ m: M.unwrap(M.mean(v)), s: M.unwrap(M.sd(v, 'muestral')), v: M.unwrap(M.variance(v, 'muestral')), me: M.unwrap(M.median(v)) });
  const sx = st(xs), sy = st(ys);
  return (
    <div className="card sunken stack">
      <div className="grid two">
        <Slider label="Sumar a" value={a} min={-20} max={40} step={0.5} onChange={setA} />
        <Slider label="Multiplicar por b" value={b} min={-3} max={3} step={0.1} onChange={setB} />
      </div>
      <div className="row"><button className="btn small" onClick={() => { setA(32); setB(1.8); }}>°C → °F (a = 32, b = 1,8)</button><button className="btn small ghost" onClick={() => { setA(0); setB(1); }}>Reiniciar</button></div>
      <div className="formula-box"><Tex display tex={`y = ${F(a, 2).replace(',', '{,}')} + ${F(b, 2).replace(',', '{,}')}\\,x`} /></div>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Medida</th><th>x (original)</th><th>y = a + b·x</th><th className="left">Regla</th></tr></thead>
          <tbody>
            <tr><td>Media</td><td>{F(sx.m)}</td><td>{F(sy.m)}</td><td className="left">a + b·x̄ = {F(a + b * sx.m)}</td></tr>
            <tr><td>Mediana</td><td>{F(sx.me)}</td><td>{F(sy.me)}</td><td className="left">a + b·Me</td></tr>
            <tr><td>Desv. estándar</td><td>{F(sx.s)}</td><td>{F(sy.s)}</td><td className="left">|b|·s = {F(Math.abs(b) * sx.s)}</td></tr>
            <tr><td>Varianza</td><td>{F(sx.v)}</td><td>{F(sy.v)}</td><td className="left">b²·s² = {F(b * b * sx.v)}</td></tr>
          </tbody>
        </table>
      </div>
      <Note kind="info">{b === 1 && a !== 0 ? 'Solo se ha sumado una constante: los datos se desplazan, pero su dispersión no cambia.' : b === 0 ? 'Con b = 0 todos los datos se vuelven iguales a a: la dispersión es 0.' : `Multiplicar por ${F(b, 2)} multiplica la desviación estándar por |b| = ${F(Math.abs(b), 2)} y la varianza por b² = ${F(b * b, 3)}.`}</Note>
    </div>
  );
}

// ═══════════ Histogramas e intervalos ═══════════
export function HistogramIntervals({ unequal: initialUnequal }: { unequal?: boolean }) {
  const data = useMemo(() => {
    const r = createRng('histo');
    return Array.from({ length: 120 }, () => Math.round((r.next() < 0.7 ? r.normal(60, 9) : r.normal(85, 5)) * 10) / 10);
  }, []);
  const [k, setK] = useState(8);
  const [start, setStart] = useState(Math.floor(Math.min(...data)));
  const [unequal, setUnequal] = useState(!!initialUnequal);
  const [useDens, setUseDens] = useState(true);
  const mn = Math.min(...data), mx = Math.max(...data);
  const t = unequal ? M.groupedTableFromBreaks(data, [Math.floor(mn), 50, 55, 60, 65, 70, 90, Math.ceil(mx) + 1].filter((v, i, a) => i === 0 || v > a[i - 1])) : M.groupedTable(data, { rule: 'manual', k, start: Math.min(start, mn) });
  return (
    <div className="card sunken stack">
      <div className="row">
        <Seg label="Amplitudes" value={unequal ? 'u' : 'e'} onChange={(v) => setUnequal(v === 'u')} options={[{ value: 'e', label: 'Iguales' }, { value: 'u', label: 'Desiguales' }]} />
        {unequal && <Seg label="Altura" value={useDens ? 'd' : 'f'} onChange={(v) => setUseDens(v === 'd')} options={[{ value: 'd', label: 'Densidad (correcto)' }, { value: 'f', label: 'Frecuencia (engañoso)' }]} />}
      </div>
      {!unequal && (
        <div className="grid two">
          <Slider label="Número de intervalos k" value={k} min={2} max={30} onChange={setK} />
          <Slider label="Inicio del primer intervalo" value={start} min={Math.floor(mn) - 10} max={Math.floor(mn)} onChange={setStart} />
        </div>
      )}
      {t.ok && <HistogramChart rows={t.value.rows} title={unequal ? (useDens ? 'Histograma con densidad (áreas fieles)' : 'Histograma INCORRECTO: altura = frecuencia') : `Histograma con k = ${t.value.k}`} density={unequal ? useDens : false} height={260} />}
      <Note kind={unequal && !useDens ? 'warning' : 'info'}>
        {unequal
          ? useDens
            ? 'Con densidades, el área de cada barra es proporcional a su frecuencia: la clase ancha [70; 90) no parece artificialmente grande.'
            : 'Con la frecuencia como altura, la clase ancha [70; 90) parece enorme solo porque abarca más valores. Esta gráfica engaña.'
          : `Con pocos intervalos se pierde detalle (la segunda «joroba» desaparece); con demasiados, el histograma se vuelve irregular. Sturges sugiere k ≈ ${Math.round(M.sturges(data.length))} para n = ${data.length}.`}
      </Note>
    </div>
  );
}

// ═══════════ Galería de gráficas ═══════════
const GALLERY_INFO: Record<string, { when: string; mislead: string }> = {
  barras: { when: 'Comparar frecuencias de categorías (cualitativas o discretas).', mislead: 'Si el eje vertical no empieza en 0 se exageran las diferencias. Esta aplicación siempre empieza en 0.' },
  agrupadas: { when: 'Comparar categorías entre varios grupos.', mislead: 'Con demasiados grupos la lectura se complica.' },
  apiladas: { when: 'Ver la composición de cada grupo y su total.', mislead: 'Solo la serie inferior comparte línea base: las demás son difíciles de comparar.' },
  circular: { when: 'Partes de un todo con pocas categorías.', mislead: 'Los ángulos se comparan peor que las longitudes; evita 3D y más de 6 sectores.' },
  pareto: { when: 'Priorizar causas: pocas categorías explican la mayoría.', mislead: 'Requiere categorías exhaustivas; el orden es por frecuencia.' },
  histograma: { when: 'Forma de una variable continua agrupada.', mislead: 'El número de intervalos cambia la forma aparente; con amplitudes desiguales debe usarse densidad.' },
  poligono: { when: 'Forma de la distribución, comparar varias.', mislead: 'Une marcas de clase; no inventa datos entre ellas.' },
  ojiva: { when: 'Frecuencias acumuladas y lectura aproximada de cuantiles.', mislead: 'Supone distribución uniforme dentro de cada clase.' },
  densidad: { when: 'Forma suavizada de la distribución (ampliación).', mislead: 'El ancho de banda cambia la forma; puede extenderse fuera del rango posible.' },
  puntos: { when: 'Ver cada dato con pocos datos.', mislead: 'Con muchos datos se satura.' },
  caja: { when: 'Resumen de cinco números, atípicos, comparar grupos.', mislead: 'Oculta la forma (p. ej., una distribución bimodal).' },
  tallo: { when: 'Forma conservando los valores (pocos datos).', mislead: 'Requiere elegir bien la unidad de hoja.' },
  lineas: { when: 'Evolución en el tiempo.', mislead: 'No unir con líneas categorías sin orden.' },
  dispersion: { when: 'Relación entre dos variables cuantitativas.', mislead: 'Correlación no implica causalidad.' },
};
export function ChartGallery() {
  const [kind, setKind] = useState('barras');
  const [trunc, setTrunc] = useState(false);
  const method = useStore((s) => s.settings.quantileMethod);
  const data = useMemo(() => {
    const r = createRng('galeria');
    return Array.from({ length: 60 }, () => Math.round(r.normal(70, 10)));
  }, []);
  const cats = ['A', 'O', 'B', 'AB'];
  const f = [38, 45, 12, 5];
  const grouped = M.unwrap(M.groupedTable(data));
  const info = GALLERY_INFO[kind];
  const chart = (() => {
    switch (kind) {
      case 'barras': return trunc ? <TruncatedBars /> : <BarChart title="Grupo sanguíneo (n = 100)" labels={cats} series={[{ label: 'Donantes', values: f }]} horizontalLabels />;
      case 'agrupadas': return <BarChart title="Grupo sanguíneo por sexo" labels={cats} series={[{ label: 'Mujeres', values: [20, 22, 7, 2] }, { label: 'Hombres', values: [18, 23, 5, 3] }]} mode="agrupadas" horizontalLabels />;
      case 'apiladas': return <BarChart title="Grupo sanguíneo por sexo (apiladas)" labels={cats} series={[{ label: 'Mujeres', values: [20, 22, 7, 2] }, { label: 'Hombres', values: [18, 23, 5, 3] }]} mode="apiladas" horizontalLabels />;
      case 'circular': return <PieChart title="Grupo sanguíneo" labels={cats} values={f} />;
      case 'pareto': return <ParetoChart title="Motivos de consulta" labels={['Cefalea', 'Fiebre', 'Tos', 'Dolor abdominal', 'Mareo', 'Otros']} values={[42, 31, 18, 9, 6, 4]} />;
      case 'histograma': return <HistogramChart rows={grouped.rows} title="Notas de 60 estudiantes" {...statOverlays(data, method)} overlays={statOverlays(data, method).lines} />;
      case 'poligono': return <HistogramChart rows={grouped.rows} title="Polígono de frecuencias" variant="poligono" />;
      case 'ojiva': return <HistogramChart rows={grouped.rows} title="Ojiva" variant="ojiva" relative />;
      case 'densidad': return <HistogramChart rows={grouped.rows} title="Histograma con densidad estimada (núcleo gaussiano)" density kdeData={data} />;
      case 'puntos': return <DotPlot title="Diagrama de puntos" values={data.slice(0, 30)} />;
      case 'caja': return <BoxPlot title="Diagrama de caja" groups={[{ label: 'Notas', values: data, five: M.unwrap(M.fiveNumber(data, method)), mean: M.unwrap(M.mean(data)) }]} methodLabel={QUANTILE_METHODS.find((m) => m.id === method)!.name} />;
      case 'tallo': { const s = M.unwrap(M.stemAndLeaf(data.slice(0, 30))); return <StemLeafView stems={s.stems} note={s.note} />; }
      case 'lineas': return <LineChart title="Casos de gripe por mes" x={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]} series={[{ label: 'Casos', values: [120, 135, 90, 60, 40, 35, 30, 32, 50, 80, 110, 140] }]} xLabel="Mes" yLabel="Casos" />;
      case 'dispersion': { const r = createRng('disp'); const h = Array.from({ length: 40 }, () => r.normal(168, 9)); return <ScatterChart title="Estatura y peso" xs={h.map((x) => Math.round(x))} ys={h.map((x) => Math.round(0.9 * x - 85 + r.normal(0, 6)))} xLabel="Estatura (cm)" yLabel="Peso (kg)" />; }
    }
    return null;
  })();
  return (
    <div className="card sunken stack">
      <div className="pill-row" role="group" aria-label="Tipo de gráfica">
        {Object.keys(GALLERY_INFO).map((k) => <button key={k} className={'btn small' + (k === kind ? ' primary' : '')} onClick={() => setKind(k)}>{{ barras: 'Barras', agrupadas: 'Agrupadas', apiladas: 'Apiladas', circular: 'Circular', pareto: 'Pareto', histograma: 'Histograma', poligono: 'Polígono', ojiva: 'Ojiva', densidad: 'Densidad', puntos: 'Puntos', caja: 'Caja', tallo: 'Tallo y hojas', lineas: 'Líneas', dispersion: 'Dispersión' }[k]}</button>)}
      </div>
      {chart}
      <div className="grid two">
        <Note kind="tip"><b>Cuándo usarla:</b> {info.when}</Note>
        <Note kind="warning"><b>Cuándo puede engañar:</b> {info.mislead}</Note>
      </div>
      {kind === 'barras' && <label className="check"><input type="checkbox" checked={trunc} onChange={(e) => setTrunc(e.target.checked)} /> Mostrar un ejemplo engañoso con el eje truncado</label>}
    </div>
  );
}

/** Ejemplo deliberadamente engañoso (eje que no empieza en 0), señalado como tal. */
function TruncatedBars() {
  const vals = [52, 55];
  return (
    <figure className="chart-frame" style={{ margin: 0 }}>
      <div className="chart-toolbar"><span className="title" style={{ color: 'var(--bad)' }}>Ejemplo ENGAÑOSO: eje vertical desde 50</span></div>
      <svg viewBox="0 0 400 200" role="img" aria-label="Dos barras con eje truncado que hacen parecer que 55 es mucho mayor que 52">
        {vals.map((v, i) => <rect key={i} x={90 + i * 150} y={180 - (v - 50) * 30} width={80} height={(v - 50) * 30} fill="var(--c4)" rx={3} />)}
        {[50, 52, 54, 56].map((t) => <text key={t} x={40} y={180 - (t - 50) * 30} className="axis" style={{ fontSize: 11, fill: 'var(--chart-axis)' }}>{t} %</text>)}
        <text x={130} y={196} textAnchor="middle" style={{ fontSize: 12, fill: 'var(--text)' }}>Hospital A</text>
        <text x={280} y={196} textAnchor="middle" style={{ fontSize: 12, fill: 'var(--text)' }}>Hospital B</text>
      </svg>
      <figcaption className="chart-desc">52 % frente a 55 % parece una diferencia enorme porque el eje empieza en 50 %. La barra B parece 2,5 veces más alta, pero el valor solo es un 6 % mayor.</figcaption>
    </figure>
  );
}

export { NumField };
