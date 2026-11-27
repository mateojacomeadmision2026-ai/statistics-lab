import { useMemo, useState } from 'react';
import * as M from '../core/math';
import { PageHeader, Note, Seg, Slider } from '../ui/controls';
import { DataInput } from '../ui/DataInput';
import { BarChart, PieChart, HistogramChart, LineChart, DotPlot, BoxPlot, ParetoChart, ScatterChart, StemLeafView } from '../charts/charts';
import { statOverlays } from '../widgets/stats-widgets';
import { useStore } from '../storage/store';
import { QUANTILE_METHODS } from '../core/math/quantiles';
import { StatsSummary } from '../widgets/StatsSummary';

type Kind = 'barras' | 'agrupadas' | 'apiladas' | 'histograma' | 'poligono' | 'ojiva' | 'circular' | 'lineas' | 'puntos' | 'tallo' | 'caja' | 'pareto' | 'dispersion' | 'densidad';
const KINDS: { id: Kind; label: string; data: 'num' | 'cat' | 'cat2' | 'xy' }[] = [
  { id: 'histograma', label: 'Histograma', data: 'num' }, { id: 'poligono', label: 'Polígono de frecuencias', data: 'num' }, { id: 'ojiva', label: 'Ojiva', data: 'num' },
  { id: 'puntos', label: 'Diagrama de puntos', data: 'num' }, { id: 'tallo', label: 'Tallo y hojas', data: 'num' }, { id: 'caja', label: 'Caja y bigotes', data: 'num' }, { id: 'densidad', label: 'Densidad (ampliación)', data: 'num' },
  { id: 'barras', label: 'Diagrama de barras', data: 'cat' }, { id: 'circular', label: 'Gráfico circular', data: 'cat' }, { id: 'pareto', label: 'Diagrama de Pareto', data: 'cat' },
  { id: 'agrupadas', label: 'Barras agrupadas', data: 'cat2' }, { id: 'apiladas', label: 'Barras apiladas', data: 'cat2' },
  { id: 'lineas', label: 'Gráfico de líneas', data: 'xy' }, { id: 'dispersion', label: 'Diagrama de dispersión', data: 'xy' },
];

export default function Grapher() {
  const method = useStore((s) => s.settings.quantileMethod);
  const [kind, setKind] = useState<Kind>('histograma');
  const [numText, setNumText] = useState('162 158 171 165 170 168 175 160 166 172 169 163 178 167 161 174 159 170 164 168 173 166 171 157 180 165 169 162 176 167 190');
  const [xs, setXs] = useState<number[]>(() => M.parseNumbers(numText).values);
  const [catText, setCatText] = useState('O, A, O, B, A, O, AB, A, O, O, B, A, O, A, O, B, O, A, AB, O');
  const [cat2, setCat2] = useState('Categoría;Mujeres;Hombres\nA;20;18\nO;22;23\nB;7;5\nAB;2;3');
  const [xyText, setXyText] = useState('150;48\n155;52\n160;55\n165;61\n170;64\n175;70\n180;74\n185;80');
  const [rule, setRule] = useState<'sturges' | 'manual'>('sturges');
  const [k, setK] = useState(7);
  const [ov, setOv] = useState({ mean: true, median: true, mode: false, quartiles: false, sd: false });
  const [relative, setRelative] = useState(false);
  const meta = KINDS.find((x) => x.id === kind)!;
  const grouped = useMemo(() => (xs.length >= 2 ? M.groupedTable(xs, { rule, k }) : null), [xs, rule, k]);
  const cats = M.parseCategories(catText);
  const ctab = M.categoricalTable(cats, 'frecuencia');
  const rows2 = M.parseCSV(cat2);
  const xy = M.parseCSV(xyText).map((r) => [M.parseNumberToken(r[0] ?? '', 'coma') ?? M.parseNumberToken(r[0] ?? '', 'punto'), M.parseNumberToken(r[1] ?? '', 'coma') ?? M.parseNumberToken(r[1] ?? '', 'punto')]).filter((p) => p[0] !== null && p[1] !== null) as [number, number][];
  const o = statOverlays(xs, method, ov);
  let chart: React.ReactNode = null;
  if (meta.data === 'num') {
    if (!xs.length) chart = <Note kind="warning">Introduce datos numéricos.</Note>;
    else if (kind === 'histograma' || kind === 'poligono' || kind === 'ojiva' || kind === 'densidad') {
      chart = grouped && grouped.ok ? <HistogramChart rows={grouped.value.rows} title={KINDS.find((q) => q.id === kind)!.label} variant={kind === 'densidad' ? 'histograma' : kind} density={kind === 'densidad' ? true : undefined} relative={relative} kdeData={kind === 'densidad' ? xs : undefined} overlays={kind !== 'ojiva' ? o.lines : []} bands={kind !== 'ojiva' ? o.bands : []} height={340} /> : <Note kind="warning">{grouped && !grouped.ok ? grouped.reason : 'Se necesitan al menos 2 datos.'}</Note>;
    } else if (kind === 'puntos') chart = <DotPlot title="Diagrama de puntos" values={xs} overlays={o.lines} bands={o.bands} height={260} onChange={xs.length <= 80 ? (i, v) => { const n = xs.map((x, j) => (j === i ? v : x)); setXs(n); setNumText(n.join(' ')); } : undefined} />;
    else if (kind === 'tallo') { const s = M.stemAndLeaf(xs); chart = s.ok ? <StemLeafView stems={s.value.stems} note={s.value.note} /> : <Note kind="warning">{s.reason}</Note>; }
    else if (kind === 'caja') chart = <BoxPlot title="Diagrama de caja y bigotes" groups={[{ label: 'Datos', values: xs, five: M.unwrap(M.fiveNumber(xs, method)), mean: M.unwrap(M.mean(xs)) }]} methodLabel={QUANTILE_METHODS.find((q) => q.id === method)!.name} />;
  } else if (meta.data === 'cat') {
    if (!cats.length) chart = <Note kind="warning">Introduce categorías.</Note>;
    else if (kind === 'barras') chart = <BarChart title="Diagrama de barras" labels={ctab.map((r) => r.value)} series={[{ label: relative ? 'Porcentaje' : 'Frecuencia', values: ctab.map((r) => (relative ? r.pi : r.fi)) }]} percent={relative} yLabel={relative ? 'Porcentaje' : 'Frecuencia'} height={320} />;
    else if (kind === 'circular') chart = <PieChart title="Gráfico circular" labels={ctab.map((r) => r.value)} values={ctab.map((r) => r.fi)} />;
    else chart = <ParetoChart title="Diagrama de Pareto" labels={ctab.map((r) => r.value)} values={ctab.map((r) => r.fi)} />;
  } else if (meta.data === 'cat2') {
    const header = rows2[0] ?? [];
    const body = rows2.slice(1).filter((r) => r.length > 1);
    const series = header.slice(1).map((h, j) => ({ label: h, values: body.map((r) => Number((r[j + 1] ?? '').replace(',', '.')) || 0) }));
    chart = body.length && series.length ? <BarChart title={kind === 'agrupadas' ? 'Barras agrupadas' : 'Barras apiladas'} labels={body.map((r) => r[0])} series={series} mode={kind === "agrupadas" ? "agrupadas" : "apiladas"} height={320} horizontalLabels /> : <Note kind="warning">Formato: primera fila con encabezados; primera columna con categorías.</Note>;
  } else {
    chart = xy.length >= 2 ? (kind === 'lineas' ? <LineChart title="Gráfico de líneas" x={xy.map((p) => p[0])} series={[{ label: 'y', values: xy.map((p) => p[1]) }]} xLabel="x" yLabel="y" /> : <ScatterChart title="Diagrama de dispersión" xs={xy.map((p) => p[0])} ys={xy.map((p) => p[1])} xLabel="x" yLabel="y" />) : <Note kind="warning">Introduce al menos dos pares x;y.</Note>;
  }
  return (
    <>
      <PageHeader title="Graficador" lead="Construye cualquiera de las 14 gráficas del temario. Zoom (botones, Ctrl + rueda o pellizco), información al pasar o tocar, leyendas interactivas, tabla alternativa y exportación PNG, SVG y CSV desde la barra de cada gráfica." />
      <div className="split">
        <div className="stack sticky">
          <div className="card stack">
            <label className="field"><span>Tipo de gráfica</span>
              <select className="input" value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
                <optgroup label="Datos cuantitativos">{KINDS.filter((x) => x.data === 'num').map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>
                <optgroup label="Datos cualitativos">{KINDS.filter((x) => x.data === 'cat' || x.data === 'cat2').map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>
                <optgroup label="Dos variables">{KINDS.filter((x) => x.data === 'xy').map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>
              </select>
            </label>
            {meta.data === 'num' && <DataInput value={numText} onChange={(t, p) => { setNumText(t); setXs(p.values); }} />}
            {meta.data === 'cat' && <label className="field"><span>Categorías (separadas por comas o líneas)</span><textarea className="input" value={catText} onChange={(e) => setCatText(e.target.value)} /></label>}
            {meta.data === 'cat2' && <label className="field"><span>Tabla (CSV con ; o tabulaciones; pega desde una hoja de cálculo)</span><textarea className="input" rows={6} value={cat2} onChange={(e) => setCat2(e.target.value)} /></label>}
            {meta.data === 'xy' && <label className="field"><span>Pares x;y (uno por línea)</span><textarea className="input" rows={6} value={xyText} onChange={(e) => setXyText(e.target.value)} /></label>}
            {['histograma', 'poligono', 'ojiva', 'densidad'].includes(kind) && (
              <>
                <Seg label="Intervalos" value={rule} onChange={setRule} options={[{ value: 'sturges', label: 'Sturges' }, { value: 'manual', label: 'Manual' }]} />
                {rule === 'manual' && <Slider label="Número de intervalos" value={k} min={2} max={40} onChange={setK} />}
              </>
            )}
            {(['histograma', 'poligono', 'ojiva', 'barras'] as Kind[]).includes(kind) && <label className="check"><input type="checkbox" checked={relative} onChange={(e) => setRelative(e.target.checked)} /> Frecuencias relativas / porcentajes</label>}
            {meta.data === 'num' && !['tallo', 'caja', 'ojiva'].includes(kind) && (
              <div className="stack" style={{ gap: 2 }}>
                <span className="faint" style={{ fontWeight: 600 }}>Superposiciones estadísticas</span>
                {(['mean', 'median', 'mode', 'quartiles', 'sd'] as const).map((key) => <label key={key} className="check"><input type="checkbox" checked={ov[key]} onChange={(e) => setOv({ ...ov, [key]: e.target.checked })} />{{ mean: 'Media', median: 'Mediana', mode: 'Moda', quartiles: 'Cuartiles', sd: 'Bandas x̄ ± s y ± 2s' }[key]}</label>)}
              </div>
            )}
          </div>
        </div>
        <div className="stack">
          {chart}
          {meta.data === 'num' && xs.length > 0 && <div className="card"><h3>Resumen (se actualiza con los datos)</h3><StatsSummary xs={xs} /></div>}
          {meta.data === 'cat' && cats.length > 0 && (
            <div className="table-wrap"><table className="data"><thead><tr><th>Categoría</th><th>fᵢ</th><th>hᵢ</th><th>%</th></tr></thead><tbody>{ctab.map((r) => <tr key={r.value}><td>{r.value}</td><td>{r.fi}</td><td>{M.fmt(r.hi)}</td><td>{M.fmt(r.pi, 2)}</td></tr>)}</tbody></table></div>
          )}
        </div>
      </div>
    </>
  );
}
