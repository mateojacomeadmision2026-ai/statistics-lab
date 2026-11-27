/** Widgets de probabilidad: convergencia, espacio de dos dados, Venn, árboles y explorador de distribuciones. */
import { ReactElement, useMemo, useState } from 'react';
import * as M from '../core/math';
import { fmt, pct } from '../core/math/format';
import { randomSeed } from '../core/math/rng';
import { Note, Seg, Slider, NumField } from '../ui/controls';
import { LineChart, DistChart, BarChart, HistogramChart } from '../charts/charts';
import { simulate } from '../core/sim/client';
import { Tex } from '../ui/Tex';
import { Icon } from '../ui/Icon';
import { uid } from '../storage/store';

const F = (x: number, d = 4) => fmt(x, d);

// ═══════════ Convergencia de la frecuencia relativa ═══════════
export function ConvergenceWidget({ initial = 'moneda' }: { initial?: 'moneda' | 'dado' }) {
  const [kind, setKind] = useState(initial);
  const [reps, setReps] = useState(1000);
  const [p, setP] = useState(0.5);
  const [seed, setSeed] = useState('conv');
  const [res, setRes] = useState<{ trace: M.Res<never> | null; n: number[]; f: number[]; theo: number; hits: number; reps: number } | null>(null);
  const run = async (s = seed) => {
    if (kind === 'moneda') {
      const { result } = await simulate({ kind: 'monedas', reps, coins: 1, pHeads: p, target: 1, seed: s });
      if (result.kind === 'monedas') setRes({ trace: null, n: result.trace.n, f: result.trace.freq, theo: p, hits: result.hits, reps });
    } else {
      const { result } = await simulate({ kind: 'dados', reps, dice: 1, faces: 6, weights: null, targetSum: 6, seed: s });
      if (result.kind === 'dados') setRes({ trace: null, n: result.trace.n, f: result.trace.freq, theo: 1 / 6, hits: result.hits, reps });
    }
  };
  return (
    <div className="card sunken stack">
      <div className="row">
        <Seg label="Experimento" value={kind} onChange={(v) => { setKind(v); setRes(null); }} options={[{ value: 'moneda', label: 'Moneda (cara)' }, { value: 'dado', label: 'Dado (sacar 6)' }]} />
      </div>
      <div className="grid two">
        <Slider label="Repeticiones" value={reps} min={10} max={100000} step={10} onChange={setReps} format={(v) => fmt(v, 0)} />
        {kind === 'moneda' && <Slider label="P(cara)" value={p} min={0} max={1} step={0.05} onChange={setP} format={(v) => fmt(v, 2)} />}
      </div>
      <div className="row">
        <button className="btn primary" onClick={() => run()}><Icon name="play" size={15} /> Simular</button>
        <button className="btn" onClick={() => { const s = randomSeed(); setSeed(s); run(s); }}>Nueva semilla</button>
        <span className="faint">Semilla: <code>{seed}</code> (la misma semilla reproduce exactamente el experimento)</span>
      </div>
      {res && (
        <>
          <LineChart title="Frecuencia relativa acumulada" x={res.n} series={[{ label: 'Frecuencia relativa', values: res.f }]} refLines={[{ label: `Probabilidad teórica ${F(res.theo, 4)}`, y: res.theo }]} yDomain={[0, 1]} xLabel="Número de repeticiones (escala log.)" yLabel="Frecuencia relativa" logX />
          <div className="stat-grid">
            <div><div className="s-l">Éxitos</div><div className="s-v">{res.hits} de {res.reps}</div></div>
            <div><div className="s-l">Frecuencia relativa final</div><div className="s-v">{F(res.hits / res.reps)}</div></div>
            <div><div className="s-l">Probabilidad teórica</div><div className="s-v">{F(res.theo)}</div></div>
            <div><div className="s-l">Diferencia</div><div className="s-v">{F(res.hits / res.reps - res.theo)}</div></div>
          </div>
          <Note kind="info">Ley de los grandes números: con pocas repeticiones la frecuencia relativa oscila mucho; al crecer n se estabiliza cerca de la probabilidad teórica. La diferencia típica es del orden de √(p(1−p)/n) = {F(Math.sqrt((res.theo * (1 - res.theo)) / res.reps))}.</Note>
        </>
      )}
    </div>
  );
}

// ═══════════ Espacio muestral de dos dados ═══════════
const DICE_EVENTS: { id: string; label: string; f: (a: number, b: number) => boolean }[] = [
  { id: 's7', label: 'La suma es 7', f: (a, b) => a + b === 7 },
  { id: 'doble', label: 'Sale un doble', f: (a, b) => a === b },
  { id: 'algun6', label: 'Al menos un 6', f: (a, b) => a === 6 || b === 6 },
  { id: 'smay9', label: 'La suma es mayor que 9', f: (a, b) => a + b > 9 },
  { id: 'par', label: 'Ambos son pares', f: (a, b) => a % 2 === 0 && b % 2 === 0 },
  { id: 'dif1', label: 'Difieren en 1', f: (a, b) => Math.abs(a - b) === 1 },
];
export function DiceSpaceWidget() {
  const [ev, setEv] = useState('s7');
  const [ev2, setEv2] = useState<string>('');
  const A = DICE_EVENTS.find((e) => e.id === ev)!;
  const B = DICE_EVENTS.find((e) => e.id === ev2);
  const cells: { a: number; b: number; inA: boolean; inB: boolean }[] = [];
  let fa = 0, fb = 0, fab = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) {
    const inA = A.f(a, b), inB = B ? B.f(a, b) : false;
    if (inA) fa++;
    if (inB) fb++;
    if (inA && inB) fab++;
    cells.push({ a, b, inA, inB });
  }
  const sums = Array.from({ length: 11 }, (_, i) => M.laplace(M.enumerateProduct(6, 2), (o) => o[0] + o[1] === i + 2).favorable);
  return (
    <div className="card sunken stack">
      <div className="grid two">
        <label className="field"><span>Suceso A</span><select className="input" value={ev} onChange={(e) => setEv(e.target.value)}>{DICE_EVENTS.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}</select></label>
        <label className="field"><span>Suceso B (opcional)</span><select className="input" value={ev2} onChange={(e) => setEv2(e.target.value)}><option value="">— ninguno —</option>{DICE_EVENTS.filter((e) => e.id !== ev).map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}</select></label>
      </div>
      <div className="row" style={{ alignItems: 'flex-start', gap: 20 }}>
        <table className="data" style={{ width: 'auto' }} aria-label="Espacio muestral de dos dados: 36 resultados equiprobables">
          <thead><tr><th>1.º \ 2.º</th>{[1, 2, 3, 4, 5, 6].map((b) => <th key={b} style={{ textAlign: 'center' }}>{b}</th>)}</tr></thead>
          <tbody>
            {[1, 2, 3, 4, 5, 6].map((a) => (
              <tr key={a}><th>{a}</th>
                {cells.filter((c) => c.a === a).map((c) => (
                  <td key={c.b} style={{ textAlign: 'center', background: c.inA && c.inB ? 'color-mix(in srgb, var(--c5) 45%, transparent)' : c.inA ? 'color-mix(in srgb, var(--c1) 30%, transparent)' : c.inB ? 'color-mix(in srgb, var(--c2) 30%, transparent)' : undefined, fontWeight: c.inA || c.inB ? 700 : 400 }}>
                    {c.a + c.b}{c.inA && c.inB ? '●' : c.inA ? '•' : c.inB ? '◦' : ''}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="stack" style={{ minWidth: 220, flex: 1 }}>
          <div className="formula-box"><Tex display tex={`P(A) = \\frac{${fa}}{36} = ${M.Fraction.of(fa, 36).toLatex()} \\approx ${F(fa / 36).replace(',', '{,}')}`} /></div>
          {B && (
            <div className="formula-box">
              <Tex display tex={`P(B) = \\tfrac{${fb}}{36},\\quad P(A\\cap B) = \\tfrac{${fab}}{36}`} />
              <Tex display tex={`P(A\\cup B) = \\tfrac{${fa}+${fb}-${fab}}{36} = ${M.Fraction.of(fa + fb - fab, 36).toLatex()}`} />
              <Tex display tex={fb ? `P(A\\mid B) = \\tfrac{${fab}}{${fb}} = ${M.Fraction.of(fab, fb).toLatex()}` : 'P(A\\mid B)\\ \\text{no definida}'} />
            </div>
          )}
          {B && <Note kind="info">{fab === 0 ? 'A y B son mutuamente excluyentes (no comparten resultados), por lo que son DEPENDIENTES.' : M.areIndependent(fa / 36, fb / 36, fab / 36, 1e-12) ? 'A y B son independientes: P(A∩B) = P(A)·P(B).' : `A y B son dependientes: P(A∩B) = ${M.Fraction.of(fab, 36)} ≠ P(A)·P(B) = ${M.Fraction.of(fa * fb, 1296)}.`}</Note>}
          <p className="faint" style={{ margin: 0 }}>• = en A · ◦ = en B · ● = en ambos. Cada celda es un resultado equiprobable (1/36).</p>
        </div>
      </div>
      <BarChart title="Distribución de la suma de dos dados (casos favorables de 36)" labels={sums.map((_, i) => String(i + 2))} series={[{ label: 'Casos', values: sums }]} horizontalLabels height={220} />
      <Note kind="warning">Las 11 sumas posibles NO son equiprobables: por eso no se puede aplicar Laplace sobre ellas (P(suma 7) = 6/36, no 1/11).</Note>
    </div>
  );
}

// ═══════════ Diagrama de Venn (2 y 3 conjuntos) ═══════════
type Op = 'A' | 'B' | 'C' | 'AuB' | 'AnB' | 'Ac' | 'A-B' | 'AuBuC' | 'AnBnC' | 'AnB|C' | 'none';
export function VennWidget() {
  const [three, setThree] = useState(false);
  const [r2, setR2] = useState({ onlyA: 0.25, onlyB: 0.2, both: 0.15, neither: 0.4 });
  const [r3, setR3] = useState([0.2, 0.1, 0.1, 0.05, 0.15, 0.1, 0.05, 0.25]); // máscaras 0..7
  const [op, setOp] = useState<Op>('AuB');
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const regions = three ? r3 : [r2.neither, r2.onlyA, r2.onlyB, r2.both];
  const total = regions.reduce((a, b) => a + b, 0);
  const coherent = regions.every((v) => v >= 0 && v <= 1) && Math.abs(total - 1) < 1e-6;
  const preds: Record<string, (m: number) => boolean> = {
    A: (m) => !!(m & 1), B: (m) => !!(m & 2), C: (m) => !!(m & 4), AuB: (m) => !!(m & 3), AnB: (m) => (m & 3) === 3,
    Ac: (m) => !(m & 1), 'A-B': (m) => !!(m & 1) && !(m & 2), AuBuC: (m) => m > 0, AnBnC: (m) => m === 7, none: () => false,
  };
  const active = picked.size ? (m: number) => picked.has(m) : preds[op] ?? preds.none;
  const pSel = regions.reduce((a, v, m) => a + (active(m) ? v : 0), 0);
  const W = 420, H = 280;
  const circles = three ? [{ cx: 165, cy: 120, r: 85 }, { cx: 255, cy: 120, r: 85 }, { cx: 210, cy: 190, r: 85 }] : [{ cx: 160, cy: 140, r: 100 }, { cx: 260, cy: 140, r: 100 }];
  const inside = (x: number, y: number) => circles.reduce((m, c, i) => m | ((x - c.cx) ** 2 + (y - c.cy) ** 2 <= c.r * c.r ? 1 << i : 0), 0);
  // Rasterizado fino para colorear regiones exactamente (sin aproximaciones visuales engañosas).
  const cellsPx = useMemo(() => {
    const out: { x: number; y: number; m: number }[] = [];
    for (let y = 2; y < H; y += 4) for (let x = 2; x < W; x += 4) out.push({ x, y, m: inside(x, y) });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [three]);
  const labelPos = three
    ? [[40, 30], [120, 90], [300, 90], [210, 95], [210, 250], [160, 170], [262, 170], [210, 145]]
    : [[30, 30], [110, 140], [310, 140], [210, 140]];
  const ops: { id: Op; tex: string }[] = three
    ? [{ id: 'A', tex: 'A' }, { id: 'AuBuC', tex: 'A\\cup B\\cup C' }, { id: 'AnBnC', tex: 'A\\cap B\\cap C' }, { id: 'AnB', tex: 'A\\cap B' }, { id: 'Ac', tex: 'A^c' }, { id: 'A-B', tex: 'A - B' }]
    : [{ id: 'A', tex: 'A' }, { id: 'B', tex: 'B' }, { id: 'AuB', tex: 'A\\cup B' }, { id: 'AnB', tex: 'A\\cap B' }, { id: 'Ac', tex: 'A^c' }, { id: 'A-B', tex: 'A - B' }];
  const regionName = (m: number) => (m === 0 ? 'ninguno' : ['A', 'B', 'C'].filter((_, i) => m & (1 << i)).join('∩') + (three ? '' : '') + ' (solo)');
  return (
    <div className="card sunken stack">
      <div className="row">
        <Seg label="Conjuntos" value={three ? 3 : 2} onChange={(v) => { setThree(v === 3); setPicked(new Set()); setOp(v === 3 ? 'AuBuC' : 'AuB'); }} options={[{ value: 2, label: 'Dos conjuntos' }, { value: 3, label: 'Tres conjuntos' }]} />
        <div className="seg" role="group" aria-label="Operación">
          {ops.map((o) => <button key={o.id} aria-pressed={!picked.size && op === o.id} onClick={() => { setOp(o.id); setPicked(new Set()); }}><Tex tex={o.tex} /></button>)}
        </div>
      </div>
      <div className="row" style={{ alignItems: 'flex-start', gap: 18 }}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxWidth: 460, background: 'var(--bg-elev)', borderRadius: 12, border: '1px solid var(--line)' }} role="img" aria-label={`Diagrama de Venn. Región seleccionada con probabilidad ${F(pSel)}.`}
          onClick={(e) => { const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect(); const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H; const m = inside(x, y); setPicked((s) => { const n = new Set(s); if (n.has(m)) n.delete(m); else n.add(m); return n; }); }}>
          {cellsPx.filter((c) => active(c.m)).map((c, i) => <rect key={i} x={c.x - 2} y={c.y - 2} width={4.2} height={4.2} fill="var(--accent)" opacity={0.32} />)}
          {circles.map((c, i) => <circle key={i} cx={c.cx} cy={c.cy} r={c.r} fill="none" stroke={`var(--c${i + 1})`} strokeWidth={2.5} strokeDasharray={['', '7 4', '2 3'][i]} />)}
          {circles.map((c, i) => <text key={'l' + i} x={c.cx + (i === 0 ? -c.r * 0.7 : i === 1 ? c.r * 0.6 : 0)} y={i === 2 ? c.cy + c.r - 8 : c.cy - c.r * 0.72} style={{ fontSize: 16, fontWeight: 700, fill: `var(--c${i + 1})` }}>{'ABC'[i]}</text>)}
          {labelPos.map(([x, y], m) => <text key={m} x={x} y={y} textAnchor="middle" style={{ fontSize: 12, fontWeight: 600, fill: 'var(--text)' }}>{F(regions[m], 3)}</text>)}
          <text x={W - 8} y={H - 8} textAnchor="end" style={{ fontSize: 12, fill: 'var(--text-3)' }}>Ω</text>
        </svg>
        <div className="stack" style={{ flex: 1, minWidth: 220 }}>
          <h4 style={{ margin: 0 }}>Probabilidades de cada región</h4>
          {three ? (
            <div className="grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 8 }}>
              {r3.map((v, m) => <NumField key={m} label={m === 0 ? 'Ninguno' : 'Solo ' + ['A', 'B', 'C'].filter((_, i) => m & (1 << i)).join('∩')} value={v} min={0} max={1} onChange={(x) => setR3(r3.map((y, k) => (k === m ? x : y)))} />)}
            </div>
          ) : (
            <div className="grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 8 }}>
              <NumField label="Solo A" value={r2.onlyA} min={0} max={1} onChange={(v) => setR2({ ...r2, onlyA: v })} />
              <NumField label="Solo B" value={r2.onlyB} min={0} max={1} onChange={(v) => setR2({ ...r2, onlyB: v })} />
              <NumField label="A ∩ B" value={r2.both} min={0} max={1} onChange={(v) => setR2({ ...r2, both: v })} />
              <NumField label="Ninguno" value={r2.neither} min={0} max={1} onChange={(v) => setR2({ ...r2, neither: v })} />
            </div>
          )}
          {!coherent ? <Note kind="error">Incoherente: las regiones deben estar entre 0 y 1 y sumar exactamente 1 (ahora suman {F(total, 6)}).</Note> : (
            <div className="formula-box">
              <div className="f-label">{picked.size ? 'Regiones seleccionadas: ' + [...picked].map(regionName).join(', ') : 'Operación'}</div>
              <div style={{ fontSize: '1.3rem', fontWeight: 650 }}>P = {F(pSel)}</div>
              {!three && op === 'AuB' && !picked.size && <Tex display tex={`P(A\\cup B) = ${F(r2.onlyA + r2.both).replace(',', '{,}')} + ${F(r2.onlyB + r2.both).replace(',', '{,}')} - ${F(r2.both).replace(',', '{,}')} = ${F(pSel).replace(',', '{,}')}`} />}
            </div>
          )}
          {!three && coherent && <p className="faint" style={{ margin: 0 }}>P(A) = {F(r2.onlyA + r2.both)}, P(B) = {F(r2.onlyB + r2.both)}. {Math.abs(r2.both) < 1e-12 ? 'A y B son excluyentes.' : M.areIndependent(r2.onlyA + r2.both, r2.onlyB + r2.both, r2.both, 1e-9) ? 'A y B son independientes.' : `No son independientes: P(A)·P(B) = ${F((r2.onlyA + r2.both) * (r2.onlyB + r2.both))} ≠ P(A∩B).`}</p>}
          <p className="faint" style={{ margin: 0 }}>Pulsa regiones del diagrama para seleccionarlas libremente.</p>
        </div>
      </div>
    </div>
  );
}

// ═══════════ Árbol de probabilidad interactivo ═══════════
function defaultTree(): M.TreeNode {
  return {
    id: 'root', label: 'Inicio', p: 1, children: [
      { id: uid(), label: 'Enfermo', p: 0.1, children: [{ id: uid(), label: 'Positivo', p: 0.9, children: [] }, { id: uid(), label: 'Negativo', p: 0.1, children: [] }] },
      { id: uid(), label: 'Sano', p: 0.9, children: [{ id: uid(), label: 'Positivo', p: 0.05, children: [] }, { id: uid(), label: 'Negativo', p: 0.95, children: [] }] },
    ],
  };
}
export function TreeWidget() {
  const [tree, setTree] = useState<M.TreeNode>(defaultTree);
  const [hl, setHl] = useState<string | null>(null);
  const [query, setQuery] = useState('Positivo');
  const errors = M.treeValidate(tree);
  const paths = M.treePaths(tree);
  const update = (id: string, f: (n: M.TreeNode) => M.TreeNode | null): void => {
    const walk = (n: M.TreeNode): M.TreeNode | null => {
      if (n.id === id) return f(n);
      return { ...n, children: n.children.map(walk).filter(Boolean) as M.TreeNode[] };
    };
    setTree(walk(tree)!);
  };
  // Disposición: hojas en columnas verticales, niveles en columnas horizontales.
  const depth = (n: M.TreeNode): number => (n.children.length ? 1 + Math.max(...n.children.map(depth)) : 0);
  const D = depth(tree);
  const leaves = paths.length;
  const W = 120 + D * 190, H = Math.max(120, leaves * 46 + 20);
  const pos = new Map<string, { x: number; y: number }>();
  let leafIdx = 0;
  const layout = (n: M.TreeNode, d: number): number => {
    let y: number;
    if (!n.children.length) y = 30 + leafIdx++ * 46;
    else { const ys = n.children.map((c) => layout(c, d + 1)); y = (ys[0] + ys[ys.length - 1]) / 2; }
    pos.set(n.id, { x: 40 + d * 190, y });
    return y;
  };
  layout(tree, 0);
  const hlPath = paths.find((p) => p.ids[p.ids.length - 1] === hl);
  const hlSet = new Set(hlPath ? hlPath.ids : []);
  const matching = paths.filter((p) => p.labels[p.labels.length - 1].toLowerCase() === query.toLowerCase());
  const pEvent = matching.reduce((a, p) => a + p.joint, 0);
  const edges: ReactElement[] = [];
  const nodes: ReactElement[] = [];
  const draw = (n: M.TreeNode) => {
    const a = pos.get(n.id)!;
    for (const c of n.children) {
      const b = pos.get(c.id)!;
      const on = hlSet.has(c.id);
      edges.push(<g key={c.id}><path d={`M ${a.x + 6} ${a.y} C ${a.x + 90} ${a.y}, ${b.x - 90} ${b.y}, ${b.x - 6} ${b.y}`} fill="none" stroke={on ? 'var(--accent)' : 'var(--line-strong)'} strokeWidth={on ? 3.5 : 2} /><text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 6} textAnchor="middle" style={{ fontSize: 12, fontWeight: 650, fill: on ? 'var(--accent)' : 'var(--text-2)' }}>{F(c.p, 3)}</text></g>);
      draw(c);
    }
    nodes.push(<g key={n.id}><circle cx={a.x} cy={a.y} r={6} fill={hlSet.has(n.id) || n.id === 'root' ? 'var(--accent)' : 'var(--bg-elev)'} stroke="var(--accent)" strokeWidth={2} /><text x={a.x + 10} y={a.y + 4} style={{ fontSize: 12.5, fill: 'var(--text)', fontWeight: 600 }}>{n.id === 'root' ? '' : n.label}</text></g>);
  };
  draw(tree);
  const editor = (n: M.TreeNode, level: number): ReactElement => (
    <div key={n.id} style={{ marginLeft: level * 14, borderLeft: level ? '2px solid var(--line)' : undefined, paddingLeft: level ? 10 : 0 }}>
      {n.id !== 'root' && (
        <div className="row" style={{ gap: 6, margin: '4px 0' }}>
          <input className="input small" style={{ width: 120 }} value={n.label} aria-label="Nombre de la rama" onChange={(e) => update(n.id, (x) => ({ ...x, label: e.target.value }))} />
          <input className="input small" style={{ width: 80 }} inputMode="decimal" defaultValue={String(n.p).replace('.', ',')} aria-label={`Probabilidad de ${n.label}`} onBlur={(e) => { const v = Number(e.target.value.replace(',', '.')); if (Number.isFinite(v)) update(n.id, (x) => ({ ...x, p: v })); }} />
          <button className="btn ghost icon small" title="Añadir subrama" aria-label={`Añadir subrama a ${n.label}`} onClick={() => update(n.id, (x) => ({ ...x, children: [...x.children, { id: uid(), label: 'Nuevo', p: 0, children: [] }] }))}><Icon name="plus" size={15} /></button>
          <button className="btn ghost icon small danger" title="Eliminar rama" aria-label={`Eliminar ${n.label}`} onClick={() => update(n.id, () => null)}><Icon name="trash" size={15} /></button>
        </div>
      )}
      {n.children.map((c) => editor(c, level + 1))}
      {n.id === 'root' && <button className="btn small" onClick={() => update('root', (x) => ({ ...x, children: [...x.children, { id: uid(), label: 'Nuevo', p: 0, children: [] }] }))}><Icon name="plus" size={15} /> Rama inicial</button>}
    </div>
  );
  return (
    <div className="card sunken stack">
      <div style={{ overflowX: 'auto', background: 'var(--bg-elev)', borderRadius: 12, border: '1px solid var(--line)' }}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: Math.max(W, 300), maxWidth: '100%', display: 'block' }} role="img" aria-label={`Árbol de probabilidad con ${leaves} caminos.`}>{edges}{nodes}</svg>
      </div>
      {errors.length > 0 && <Note kind="error">{errors.join(' ')}</Note>}
      <div className="grid two">
        <div>
          <h4>Editar ramas</h4>
          {editor(tree, 0)}
          <div className="row" style={{ marginTop: 8 }}><button className="btn ghost small" onClick={() => setTree(defaultTree())}>Restablecer ejemplo</button></div>
        </div>
        <div>
          <h4>Caminos (pulsa para resaltar)</h4>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Camino</th><th>Producto</th><th>P conjunta</th></tr></thead>
              <tbody>{paths.map((p) => <tr key={p.ids.join()} className={hl === p.ids[p.ids.length - 1] ? 'hl' : ''} style={{ cursor: 'pointer' }} onClick={() => setHl(p.ids[p.ids.length - 1])}><td>{p.labels.join(' → ')}</td><td>{p.probs.map((x) => F(x, 3)).join(' · ')}</td><td><b>{F(p.joint)}</b></td></tr>)}</tbody>
              <tfoot><tr><td>Total</td><td /><td>{F(paths.reduce((a, p) => a + p.joint, 0))}</td></tr></tfoot>
            </table>
          </div>
          <label className="field" style={{ marginTop: 10 }}><span>Suceso final (nombre de la hoja)</span><input className="input small" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
          {matching.length > 0 && !errors.length && (
            <div className="formula-box">
              <Tex display tex={`P(\\text{${query.replace(/[{}\\]/g, '')}}) = ${matching.map((p) => F(p.joint).replace(',', '{,}')).join(' + ')} = ${F(pEvent).replace(',', '{,}')}`} />
              {matching.length > 1 && tree.children.length > 1 && <p className="faint" style={{ margin: 0 }}>Teorema de Bayes: P({tree.children[0].label} | {query}) = {F(matching[0].joint)} / {F(pEvent)} = <b>{pEvent > 0 ? F(matching[0].joint / pEvent) : 'no definida'}</b></p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ═══════════ Explorador de una distribución ═══════════
export const DIST_INFO: Record<M.DistId, { name: string; def: string; params: string; domain: string; cond: string; fTex: string; FTex: string; mean: string; variance: string; examples: string[] }> = {
  bernoulli: { name: 'Bernoulli', def: 'Un único ensayo con dos resultados: éxito (1) o fracaso (0).', params: 'p ∈ [0, 1]: probabilidad de éxito', domain: 'x ∈ {0, 1}', cond: 'Un solo ensayo con dos resultados posibles.', fTex: 'P(X=x) = p^x(1-p)^{1-x}', FTex: 'F(x) = \\begin{cases}0 & x<0\\\\1-p & 0\\le x<1\\\\1 & x\\ge 1\\end{cases}', mean: 'p', variance: 'p(1-p)', examples: ['Un paciente responde o no a un tratamiento.', 'Una moneda sale cara o no.'] },
  binomial: { name: 'Binomial', def: 'Número de éxitos en n ensayos de Bernoulli independientes con la misma probabilidad p.', params: 'n ∈ {1, 2, …}, p ∈ [0, 1]', domain: 'x ∈ {0, 1, …, n}', cond: 'n fijo, ensayos independientes, p constante, dos resultados por ensayo.', fTex: 'P(X=k) = \\binom{n}{k}p^k(1-p)^{n-k}', FTex: 'F(x) = \\sum_{k \\le x} \\binom{n}{k}p^k(1-p)^{n-k}', mean: 'np', variance: 'np(1-p)', examples: ['Número de pacientes que mejoran de 20 tratados.', 'Número de caras en 10 lanzamientos.'] },
  'uniforme-discreta': { name: 'Uniforme discreta', def: 'Todos los valores enteros entre a y b tienen la misma probabilidad.', params: 'a ≤ b enteros', domain: 'x ∈ {a, …, b}', cond: 'Resultados equiprobables (aquí sí vale Laplace).', fTex: 'P(X=x) = \\dfrac{1}{b-a+1}', FTex: 'F(x) = \\dfrac{\\lfloor x\\rfloor - a + 1}{b-a+1}', mean: '\\dfrac{a+b}{2}', variance: '\\dfrac{(b-a+1)^2-1}{12}', examples: ['Lanzar un dado equilibrado (a = 1, b = 6).'] },
  'uniforme-continua': { name: 'Uniforme continua', def: 'Densidad constante en [a, b]: intervalos de igual longitud tienen igual probabilidad.', params: 'a < b', domain: 'x ∈ [a, b]', cond: 'Variable continua sin valores preferidos en el intervalo.', fTex: 'f(x) = \\dfrac{1}{b-a},\\ a\\le x\\le b', FTex: 'F(x) = \\dfrac{x-a}{b-a}', mean: '\\dfrac{a+b}{2}', variance: '\\dfrac{(b-a)^2}{12}', examples: ['Tiempo de espera de un autobús que pasa cada 10 minutos, si se llega al azar.'] },
  normal: { name: 'Normal', def: 'Distribución continua simétrica en forma de campana.', params: 'μ ∈ ℝ (media), σ > 0 (desviación estándar)', domain: 'x ∈ ℝ', cond: 'Modelo para muchas mediciones biológicas y para promedios (TCL).', fTex: 'f(x) = \\dfrac{1}{\\sigma\\sqrt{2\\pi}}e^{-\\frac{(x-\\mu)^2}{2\\sigma^2}}', FTex: 'F(x) = \\Phi\\!\\left(\\dfrac{x-\\mu}{\\sigma}\\right)', mean: '\\mu', variance: '\\sigma^2', examples: ['Estatura de adultos de una población.', 'Errores de medición.'] },
  poisson: { name: 'Poisson', def: 'Número de sucesos en un intervalo cuando ocurren de forma independiente a una tasa media constante λ.', params: 'λ > 0', domain: 'x ∈ {0, 1, 2, …}', cond: 'Sucesos independientes, raros, a tasa constante.', fTex: 'P(X=k) = \\dfrac{e^{-\\lambda}\\lambda^k}{k!}', FTex: 'F(x) = \\sum_{k\\le x}\\dfrac{e^{-\\lambda}\\lambda^k}{k!}', mean: '\\lambda', variance: '\\lambda', examples: ['Pacientes que llegan a urgencias en una hora.', 'Mutaciones en un tramo de ADN.'] },
};

export function DistributionExplorer({ initial = 'normal', compact }: { initial?: M.DistId; compact?: boolean }) {
  const [id, setId] = useState<M.DistId>(initial);
  const [P, setP] = useState<M.DistParams>({ p: 0.3, n: 10, a: 1, b: 6, mu: 0, sigma: 1, lambda: 3 });
  const [mode, setMode] = useState<'f' | 'F'>('f');
  const [lo, setLo] = useState(-1);
  const [hi, setHi] = useState(1);
  const [simN, setSimN] = useState(500);
  const [sim, setSim] = useState<number[] | null>(null);
  const params = id === 'uniforme-continua' ? { a: P.a ?? 0, b: (P.b ?? 1) } : P;
  const d = M.makeDistribution(id, params);
  const info = DIST_INFO[id];
  const pInt = d.valid ? M.intervalProbability(d, lo, hi) : NaN;
  const setDist = (v: M.DistId) => {
    setId(v);
    setSim(null);
    if (v === 'normal') { setLo(-1); setHi(1); }
    if (v === 'binomial' || v === 'poisson') { setLo(2); setHi(4); }
    if (v === 'uniforme-discreta') { setP({ ...P, a: 1, b: 6 }); setLo(2); setHi(4); }
    if (v === 'uniforme-continua') { setP({ ...P, a: 0, b: 10 }); setLo(2); setHi(5); }
    if (v === 'bernoulli') { setLo(1); setHi(1); }
  };
  const simulateSample = () => {
    if (!d.valid) return;
    const r = M.createRng(randomSeed());
    const xs = Array.from({ length: simN }, () => {
      switch (id) {
        case 'bernoulli': return r.next() < (P.p ?? 0.5) ? 1 : 0;
        case 'binomial': return r.binomial(P.n ?? 10, P.p ?? 0.5);
        case 'uniforme-discreta': return r.int(P.a ?? 1, P.b ?? 6);
        case 'uniforme-continua': return (P.a ?? 0) + r.next() * ((P.b ?? 1) - (P.a ?? 0));
        case 'normal': return r.normal(P.mu ?? 0, P.sigma ?? 1);
        case 'poisson': return r.poisson(P.lambda ?? 3);
      }
    });
    setSim(xs);
  };
  const z = id === 'normal' && d.valid ? [(lo - (P.mu ?? 0)) / (P.sigma ?? 1), (hi - (P.mu ?? 0)) / (P.sigma ?? 1)] : null;
  return (
    <div className={compact ? 'card sunken stack' : 'stack'}>
      <div className="pill-row" role="group" aria-label="Distribución">
        {(Object.keys(DIST_INFO) as M.DistId[]).map((k) => <button key={k} className={'btn small' + (k === id ? ' primary' : '')} onClick={() => setDist(k)}>{DIST_INFO[k].name}</button>)}
      </div>
      <div className={compact ? 'stack' : 'split'}>
        <div className={compact ? 'stack' : 'stack sticky'}>
          <div className="card flat stack" style={{ gap: 10 }}>
            <h3 style={{ margin: 0 }}>Parámetros</h3>
            {(id === 'bernoulli' || id === 'binomial') && <Slider label="p (probabilidad de éxito)" value={P.p!} min={0} max={1} step={0.01} onChange={(v) => setP({ ...P, p: v })} format={(v) => fmt(v, 2)} />}
            {id === 'binomial' && <Slider label="n (ensayos)" value={P.n!} min={1} max={100} onChange={(v) => setP({ ...P, n: v })} />}
            {id === 'uniforme-discreta' && <><Slider label="a" value={P.a!} min={-10} max={P.b!} onChange={(v) => setP({ ...P, a: v })} /><Slider label="b" value={P.b!} min={P.a!} max={30} onChange={(v) => setP({ ...P, b: v })} /></>}
            {id === 'uniforme-continua' && <><Slider label="a" value={P.a!} min={-10} max={P.b! - 0.5} step={0.5} onChange={(v) => setP({ ...P, a: v })} /><Slider label="b" value={P.b!} min={P.a! + 0.5} max={30} step={0.5} onChange={(v) => setP({ ...P, b: v })} /></>}
            {id === 'normal' && <><Slider label="μ (media)" value={P.mu!} min={-10} max={10} step={0.1} onChange={(v) => setP({ ...P, mu: v })} /><Slider label="σ (desviación estándar)" value={P.sigma!} min={0.2} max={5} step={0.1} onChange={(v) => setP({ ...P, sigma: v })} /></>}
            {id === 'poisson' && <Slider label="λ (tasa media)" value={P.lambda!} min={0.1} max={30} step={0.1} onChange={(v) => setP({ ...P, lambda: v })} />}
            <Seg label="Función" value={mode} onChange={setMode} options={[{ value: 'f', label: d.valid && d.discrete ? 'Masa P(X = x)' : 'Densidad f(x)' }, { value: 'F', label: 'Acumulada F(x)' }]} />
            <h3 style={{ margin: '6px 0 0' }}>Probabilidad de un intervalo</h3>
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <NumField label="Desde a" value={lo} onChange={setLo} />
              <NumField label="Hasta b" value={hi} onChange={setHi} />
            </div>
            {d.valid && (
              <div className="formula-box" style={{ margin: 0 }}>
                <Tex display tex={`P(${F(lo, 3).replace(',', '{,}')} \\le X \\le ${F(hi, 3).replace(',', '{,}')}) = ${F(pInt, 6).replace(',', '{,}')}`} />
                {d.discrete ? <p className="faint" style={{ margin: 0 }}>Variable discreta: se suman las probabilidades de los enteros {Math.ceil(lo)}…{Math.floor(hi)} (incluye los extremos).</p> : <p className="faint" style={{ margin: 0 }}>Variable continua: P(X = x) = 0, así que da igual usar ≤ o &lt;. La probabilidad es el área sombreada.</p>}
                {z && <Tex display tex={`z_a = ${F(z[0], 4).replace(',', '{,}')},\\ z_b = ${F(z[1], 4).replace(',', '{,}')};\\ \\Phi(z_b) - \\Phi(z_a) = ${F(pInt, 6).replace(',', '{,}')}`} />}
              </div>
            )}
          </div>
        </div>
        <div className="stack">
          {!d.valid ? <Note kind="error">{d.reason}</Note> : (
            <>
              <DistChart title={`${info.name}: ${mode === 'F' ? 'función de distribución acumulada' : d.discrete ? 'función de masa de probabilidad' : 'función de densidad'}`} discrete={d.discrete} f={d.f} cdf={d.cdf} range={d.plotRange} shade={mode === 'f' ? [lo, hi] : null} mode={mode} mean={d.mean} sd={Math.sqrt(d.variance)} />
              <div className="stat-grid">
                <div><div className="s-l">Media E(X)</div><div className="s-v">{F(d.mean)}</div></div>
                <div><div className="s-l">Varianza Var(X)</div><div className="s-v">{F(d.variance)}</div></div>
                <div><div className="s-l">Desv. estándar</div><div className="s-v">{F(Math.sqrt(d.variance))}</div></div>
                <div><div className="s-l">P(a ≤ X ≤ b)</div><div className="s-v">{pct(pInt, 3)}</div></div>
              </div>
            </>
          )}
          {!compact && (
            <div className="card flat">
              <h3>{info.name}</h3>
              <p>{info.def}</p>
              <div className="table-wrap"><table className="data"><tbody>
                <tr><td>Parámetros</td><td className="left">{info.params}</td></tr>
                <tr><td>Dominio</td><td className="left">{info.domain}</td></tr>
                <tr><td>Condiciones</td><td className="left">{info.cond}</td></tr>
                <tr><td>{d.valid && d.discrete ? 'Función de masa' : 'Función de densidad'}</td><td className="left"><Tex tex={info.fTex} /></td></tr>
                <tr><td>Acumulada</td><td className="left"><Tex tex={info.FTex} /></td></tr>
                <tr><td>Media</td><td className="left"><Tex tex={info.mean} /></td></tr>
                <tr><td>Varianza</td><td className="left"><Tex tex={info.variance} /></td></tr>
                <tr><td>Ejemplos</td><td className="left">{info.examples.join(' ')}</td></tr>
              </tbody></table></div>
              <Note kind="info">{d.valid && d.discrete ? 'Masa de probabilidad: cada barra ES una probabilidad (P(X = x) ∈ [0, 1]) y todas suman 1.' : 'Densidad: f(x) NO es una probabilidad (puede ser mayor que 1). Las probabilidades son ÁREAS bajo la curva; el área total es 1.'} La acumulada F(x) = P(X ≤ x) siempre crece de 0 a 1.</Note>
            </div>
          )}
          <div className="card flat stack">
            <h3 style={{ margin: 0 }}>Simular datos de esta distribución</h3>
            <div className="row"><div style={{ width: 220 }}><Slider label="Tamaño de la simulación" value={simN} min={20} max={10000} step={20} onChange={setSimN} /></div><button className="btn primary" onClick={simulateSample}>Simular</button></div>
            {sim && d.valid && (d.discrete ? (() => {
              const t = M.discreteTable(sim);
              return <BarChart title={`Frecuencias relativas observadas (n = ${simN}) frente a teóricas`} labels={t.map((r) => String(r.value))} series={[{ label: 'Observada', values: t.map((r) => r.hi) }, { label: 'Teórica', values: t.map((r) => d.f(r.value)) }]} mode="agrupadas" yLabel="Probabilidad" horizontalLabels height={240} />;
            })() : (() => {
              const g = M.groupedTable(sim, { rule: 'manual', k: 25 });
              return g.ok ? <DistOverlayHist rows={g.value.rows} d={d} n={simN} /> : null;
            })())}
            {sim && <p className="faint" style={{ margin: 0 }}>Media simulada {F(M.unwrap(M.mean(sim)))} (teórica {d.valid ? F(d.mean) : '—'}); varianza simulada {sim.length > 1 ? F(M.unwrap(M.variance(sim, 'muestral'))) : '—'} (teórica {d.valid ? F(d.variance) : '—'}).</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

function DistOverlayHist({ rows, d, n }: { rows: M.GroupedRow[]; d: M.Distribution; n: number }) {
  return <HistogramChart rows={rows} title={`Histograma (densidad) de ${n} valores simulados`} density relative height={240} curve={d.f} overlays={[{ id: 'mu', label: `μ = ${F(d.mean, 3)}`, value: d.mean, color: 'var(--c4)' }]} />;
}
