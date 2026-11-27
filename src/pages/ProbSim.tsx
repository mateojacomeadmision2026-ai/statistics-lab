import { useMemo, useState } from 'react';
import * as M from '../core/math';
import { fmt } from '../core/math/format';
import { createRng, randomSeed } from '../core/math/rng';
import { PageHeader, Tabs, Slider, Note, Seg, NumField } from '../ui/controls';
import { LineChart, BarChart } from '../charts/charts';
import { simulate, MAX_REPS } from '../core/sim/client';
import type { SimResult } from '../core/sim/engine';
import { DECK } from '../core/sim/engine';
import { VennWidget, TreeWidget } from '../widgets/prob-widgets';
import { Icon } from '../ui/Icon';
import { useRoute } from '../ui/router';

const F = (x: number, d = 4) => fmt(x, d);
type Tab = 'monedas' | 'dados' | 'cartas' | 'urnas' | 'ruleta' | 'venn' | 'arboles' | 'monty' | 'cumpleanos';

export default function ProbSim() {
  const route = useRoute();
  const [tab, setTab] = useState<Tab>((route.query.get('tab') as Tab) ?? 'monedas');
  return (
    <>
      <PageHeader title="Simulador de probabilidad" lead="Compara probabilidades teóricas y experimentales. Las simulaciones masivas (hasta 100 000 repeticiones) se ejecutan en un hilo en segundo plano (Web Worker) sin bloquear la interfaz, con semilla reproducible." />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'monedas', label: 'Monedas' }, { id: 'dados', label: 'Dados' }, { id: 'cartas', label: 'Cartas' }, { id: 'urnas', label: 'Urnas' }, { id: 'ruleta', label: 'Ruleta' }, { id: 'venn', label: 'Venn' }, { id: 'arboles', label: 'Árboles' }, { id: 'monty', label: 'Monty Hall ⁺' }, { id: 'cumpleanos', label: 'Cumpleaños ⁺' }]} />
      {tab === 'monedas' && <Coins />}
      {tab === 'dados' && <Dice />}
      {tab === 'cartas' && <Cards />}
      {tab === 'urnas' && <Urn />}
      {tab === 'ruleta' && <Roulette />}
      {tab === 'venn' && <VennWidget />}
      {tab === 'arboles' && <TreeWidget />}
      {tab === 'monty' && <Monty />}
      {tab === 'cumpleanos' && <Birthday />}
    </>
  );
}

function useSim() {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ r: SimResult; ms: number; worker: boolean } | null>(null);
  const [seed, setSeed] = useState(randomSeed());
  const run = async (req: Parameters<typeof simulate>[0]) => {
    setBusy(true);
    const out = await simulate(req);
    setRes({ r: out.result, ms: out.ms, worker: out.inWorker });
    setBusy(false);
  };
  return { busy, res, run, seed, setSeed, clear: () => setRes(null) };
}

function SimControls({ reps, setReps, seed, setSeed, onRun, busy, onSingle }: { reps: number; setReps: (n: number) => void; seed: string; setSeed: (s: string) => void; onRun: () => void; busy: boolean; onSingle?: () => void }) {
  return (
    <div className="stack" style={{ gap: 8 }}>
      <Slider label="Repeticiones" value={reps} min={10} max={MAX_REPS} step={10} onChange={setReps} format={(v) => fmt(v, 0)} />
      <div className="row">{[100, 1000, 10000, 100000].map((n) => <button key={n} className="btn small" onClick={() => setReps(n)}>{fmt(n, 0)}</button>)}</div>
      <label className="field"><span>Semilla</span><div className="row" style={{ flexWrap: 'nowrap' }}><input className="input small" value={seed} onChange={(e) => setSeed(e.target.value)} /><button className="btn small" onClick={() => setSeed(randomSeed())} aria-label="Nueva semilla"><Icon name="shuffle" size={15} /></button></div></label>
      <div className="row">
        {onSingle && <button className="btn" onClick={onSingle}>Una vez</button>}
        <button className="btn primary" onClick={onRun} disabled={busy}>{busy ? <><Icon name="reset" size={15} className="spin" /> Simulando…</> : <><Icon name="play" size={15} /> Simular {fmt(reps, 0)}</>}</button>
      </div>
    </div>
  );
}

function Compare({ theo, hits, reps, ms, worker, theoLabel }: { theo: number; hits: number; reps: number; ms: number; worker: boolean; theoLabel?: string }) {
  const f = hits / reps;
  return (
    <div className="stat-grid">
      <div><div className="s-l">Probabilidad teórica</div><div className="s-v">{theoLabel ?? F(theo, 6)}</div></div>
      <div><div className="s-l">Frecuencia relativa</div><div className="s-v">{F(f, 6)}</div></div>
      <div><div className="s-l">Diferencia</div><div className="s-v">{F(f - theo, 6)}</div></div>
      <div><div className="s-l">Error típico esperado</div><div className="s-v">{F(Math.sqrt((theo * (1 - theo)) / reps), 6)}</div></div>
      <div><div className="s-l">Éxitos / repeticiones</div><div className="s-v">{fmt(hits, 0)} / {fmt(reps, 0)}</div></div>
      <div><div className="s-l">Tiempo</div><div className="s-v">{fmt(ms, 0)} ms {worker ? '(Worker)' : ''}</div></div>
    </div>
  );
}

function Coins() {
  const s = useSim();
  const [coins, setCoins] = useState(2);
  const [p, setP] = useState(0.5);
  const [target, setTarget] = useState(1);
  const [reps, setReps] = useState(1000);
  const [single, setSingle] = useState<number[] | null>(null);
  const bin = M.makeDistribution('binomial', { n: coins, p }) as M.Distribution;
  const theo = bin.f(target);
  const space = coins <= 4 && p === 0.5 ? M.laplace(M.enumerateProduct(2, coins), (o) => o.filter((x) => x === 1).length === target) : null;
  const r = s.res?.r.kind === 'monedas' ? s.res.r : null;
  return (
    <div className="split">
      <div className="card stack sticky">
        <Slider label="Número de monedas" value={coins} min={1} max={10} onChange={(v) => { setCoins(v); setTarget(Math.min(target, v)); s.clear(); }} />
        <Slider label="P(cara) — 0,5 = equilibrada" value={p} min={0} max={1} step={0.01} onChange={(v) => { setP(v); s.clear(); }} format={(v) => fmt(v, 2)} />
        <Slider label="Suceso: número de caras" value={target} min={0} max={coins} onChange={(v) => { setTarget(v); s.clear(); }} />
        <SimControls reps={reps} setReps={setReps} seed={s.seed} setSeed={s.setSeed} busy={s.busy} onRun={() => s.run({ kind: 'monedas', reps, coins, pHeads: p, target, seed: s.seed })} onSingle={() => { const rr = createRng(randomSeed()); setSingle(Array.from({ length: coins }, () => (rr.next() < p ? 1 : 0))); }} />
      </div>
      <div className="stack">
        {single && <div className="card"><h3>Lanzamiento</h3>{single.map((c, i) => <span key={i} className="coin" aria-label={c ? 'cara' : 'cruz'}>{c ? 'C' : 'X'}</span>)}<p className="faint">Caras: {single.reduce((a, b) => a + b, 0)}</p></div>}
        <div className="card">
          <h3>Probabilidad teórica</h3>
          <p>X = número de caras ~ Binomial(n = {coins}, p = {fmt(p, 2)}). P(X = {target}) = C({coins},{target})·{fmt(p, 2)}^{target}·{fmt(1 - p, 2)}^{coins - target} = <b>{F(theo, 6)}</b>{space && <> = <b>{space.p.toString()}</b> ({space.favorable} de {space.total} secuencias equiprobables)</>}.</p>
          {p !== 0.5 && <Note kind="warning">Moneda sesgada: los {2 ** coins} resultados ya no son equiprobables, por lo que no se puede usar la regla de Laplace sobre ellos.</Note>}
        </div>
        {r && s.res && (
          <>
            <Compare theo={theo} hits={r.hits} reps={reps} ms={s.res.ms} worker={s.res.worker} />
            <BarChart title="Número de caras: observado frente a teórico" labels={r.counts.map((_, i) => String(i))} series={[{ label: 'Frecuencia relativa observada', values: r.counts.map((c) => c / reps) }, { label: 'Probabilidad teórica', values: r.counts.map((_, i) => bin.f(i)) }]} mode="agrupadas" yLabel="Probabilidad" horizontalLabels height={260} />
            <LineChart title={`Convergencia de la frecuencia relativa de «${target} caras»`} x={r.trace.n} series={[{ label: 'Frecuencia relativa', values: r.trace.freq }]} refLines={[{ label: 'Teórica', y: theo }]} xLabel="Repeticiones (log.)" yLabel="Frecuencia relativa" logX yDomain={[0, Math.min(1, Math.max(theo * 2.2, 0.1))]} />
          </>
        )}
      </div>
    </div>
  );
}

function sumDistribution(faces: number, dice: number, w: number[] | null): number[] {
  const base = Array.from({ length: faces }, (_, i) => (w ? w[i] / w.reduce((a, b) => a + b, 0) : 1 / faces));
  let dist = [1]; // índice = suma
  for (let d = 0; d < dice; d++) {
    const next = Array(dist.length + faces).fill(0);
    dist.forEach((pv, s) => base.forEach((pf, f) => (next[s + f + 1] += pv * pf)));
    dist = next;
  }
  return dist;
}

function Dice() {
  const s = useSim();
  const [dice, setDice] = useState(2);
  const [faces, setFaces] = useState(6);
  const [biased, setBiased] = useState(false);
  const [w, setW] = useState([1, 1, 1, 1, 1, 3]);
  const [target, setTarget] = useState(7);
  const [reps, setReps] = useState(5000);
  const [single, setSingle] = useState<number[] | null>(null);
  const weights = biased && faces === 6 ? w : null;
  const dist = useMemo(() => sumDistribution(faces, dice, weights), [faces, dice, weights]);
  const theo = dist[target] ?? 0;
  const r = s.res?.r.kind === 'dados' ? s.res.r : null;
  const sums = Array.from({ length: dice * faces - dice + 1 }, (_, i) => i + dice);
  return (
    <div className="split">
      <div className="card stack sticky">
        <Slider label="Número de dados" value={dice} min={1} max={5} onChange={(v) => { setDice(v); setTarget(Math.round((v * (faces + 1)) / 2)); s.clear(); }} />
        <Seg label="Caras" value={faces} onChange={(v) => { setFaces(v); setTarget(Math.round((dice * (v + 1)) / 2)); s.clear(); }} options={[4, 6, 8, 10, 12, 20].map((f) => ({ value: f, label: 'd' + f }))} />
        {faces === 6 && <label className="check"><input type="checkbox" checked={biased} onChange={(e) => { setBiased(e.target.checked); s.clear(); }} /> Dado no equilibrado (pesos)</label>}
        {biased && faces === 6 && <div className="row" style={{ gap: 4 }}>{w.map((x, i) => <NumField key={i} label={`Peso ${i + 1}`} value={x} min={0} onChange={(v) => setW(w.map((y, k) => (k === i ? v : y)))} width={64} />)}</div>}
        <Slider label="Suceso: la suma es" value={target} min={dice} max={dice * faces} onChange={(v) => { setTarget(v); s.clear(); }} />
        <SimControls reps={reps} setReps={setReps} seed={s.seed} setSeed={s.setSeed} busy={s.busy} onRun={() => s.run({ kind: 'dados', reps, dice, faces, weights, targetSum: target, seed: s.seed })} onSingle={() => { const rr = createRng(randomSeed()); setSingle(Array.from({ length: dice }, () => (weights ? rr.categorical(weights) + 1 : rr.int(1, faces)))); }} />
      </div>
      <div className="stack">
        {single && <div className="card"><h3>Lanzamiento</h3>{single.map((c, i) => <span key={i} className="die">{c}</span>)}<p className="faint">Suma: {single.reduce((a, b) => a + b, 0)}</p></div>}
        <div className="card">
          <h3>Probabilidad teórica</h3>
          <p>P(suma = {target}) = <b>{F(theo, 6)}</b>{!weights && dice <= 3 && <> = {M.Fraction.of(Math.round(theo * faces ** dice), faces ** dice).toString()} (casos favorables entre {faces ** dice} resultados equiprobables)</>}. Calculada exactamente por convolución de las distribuciones de cada dado.</p>
          {weights && <Note kind="warning">Dado cargado: las caras no son equiprobables (P(cara i) = peso/Σpesos). La regla de Laplace NO se aplica.</Note>}
        </div>
        <BarChart title="Distribución teórica de la suma" labels={sums.map(String)} series={[{ label: 'P(suma)', values: sums.map((x) => dist[x]) }, ...(r ? [{ label: 'Frecuencia relativa observada', values: sums.map((x) => (r.counts[x] ?? 0) / reps) }] : [])]} mode={r ? 'agrupadas' : 'simple'} yLabel="Probabilidad" horizontalLabels={sums.length < 16} height={260} />
        {r && s.res && (
          <>
            <Compare theo={theo} hits={r.hits} reps={reps} ms={s.res.ms} worker={s.res.worker} />
            <LineChart title={`Convergencia: P(suma = ${target})`} x={r.trace.n} series={[{ label: 'Frecuencia relativa', values: r.trace.freq }]} refLines={[{ label: 'Teórica', y: theo }]} xLabel="Repeticiones (log.)" yLabel="Frecuencia" logX yDomain={[0, Math.min(1, Math.max(theo * 2.5, 0.05))]} />
          </>
        )}
      </div>
    </div>
  );
}

const CARD_EVENTS = { corazon: 'Todas son corazones', as: 'Al menos un as', figura: 'Todas son figuras (J, Q, K)', 'mismo-palo': 'Todas del mismo palo', par: 'Al menos dos del mismo valor' } as const;
function cardTheory(ev: keyof typeof CARD_EVENTS, k: number, rep: boolean): { p: number; expl: string } {
  const C = (n: number, r: number) => Number(M.unwrap(M.combinations(n, r)));
  switch (ev) {
    case 'corazon': return rep ? { p: (1 / 4) ** k, expl: `(13/52)^${k}` } : { p: C(13, k) / C(52, k), expl: `C(13,${k})/C(52,${k})` };
    case 'as': return rep ? { p: 1 - (48 / 52) ** k, expl: `1 − (48/52)^${k}` } : { p: 1 - C(48, k) / C(52, k), expl: `1 − C(48,${k})/C(52,${k})` };
    case 'figura': return rep ? { p: (12 / 52) ** k, expl: `(12/52)^${k}` } : { p: C(12, k) / C(52, k), expl: `C(12,${k})/C(52,${k})` };
    case 'mismo-palo': return rep ? { p: (1 / 4) ** (k - 1), expl: `4·(1/4)^${k}` } : { p: (4 * C(13, k)) / C(52, k), expl: `4·C(13,${k})/C(52,${k})` };
    case 'par': {
      if (rep) { let q = 1; for (let i = 0; i < k; i++) q *= (13 - i) / 13; return { p: 1 - q, expl: `1 − (13·12·…)/13^${k}` }; }
      return { p: k > 13 ? 1 : 1 - (C(13, k) * 4 ** k) / C(52, k), expl: `1 − C(13,${k})·4^${k}/C(52,${k})` };
    }
  }
}
function Cards() {
  const s = useSim();
  const [k, setK] = useState(2);
  const [rep, setRep] = useState(false);
  const [ev, setEv] = useState<keyof typeof CARD_EVENTS>('corazon');
  const [reps, setReps] = useState(10000);
  const [hand, setHand] = useState<number[] | null>(null);
  const th = cardTheory(ev, k, rep);
  const r = s.res?.r.kind === 'cartas' ? s.res.r : null;
  return (
    <div className="split">
      <div className="card stack sticky">
        <Slider label="Cartas extraídas" value={k} min={1} max={5} onChange={(v) => { setK(v); s.clear(); }} />
        <Seg label="Reemplazo" value={rep ? 'con' : 'sin'} onChange={(v) => { setRep(v === 'con'); s.clear(); }} options={[{ value: 'sin', label: 'Sin reemplazo' }, { value: 'con', label: 'Con reemplazo' }]} />
        <label className="field"><span>Suceso</span><select className="input" value={ev} onChange={(e) => { setEv(e.target.value as keyof typeof CARD_EVENTS); s.clear(); }}>{Object.entries(CARD_EVENTS).map(([kk, l]) => <option key={kk} value={kk}>{l}</option>)}</select></label>
        <SimControls reps={reps} setReps={setReps} seed={s.seed} setSeed={s.setSeed} busy={s.busy} onRun={() => s.run({ kind: 'cartas', reps, draws: k, replace: rep, event: ev, seed: s.seed })} onSingle={() => { const rr = createRng(randomSeed()); const idx = rr.shuffle(DECK.map((_, i) => i)); setHand(rep ? Array.from({ length: k }, () => rr.int(0, 51)) : idx.slice(0, k)); }} />
      </div>
      <div className="stack">
        {hand && <div className="card"><h3>Extracción</h3>{hand.map((h, i) => <span key={i} className={'playing-card' + (['♥', '♦'].includes(DECK[h].suit) ? ' red' : '')}><span>{DECK[h].rank}</span><span>{DECK[h].suit}</span></span>)}</div>}
        <div className="card">
          <h3>Probabilidad teórica (baraja francesa de 52 cartas)</h3>
          <p>P({CARD_EVENTS[ev].toLowerCase()}) = {th.expl} = <b>{F(th.p, 6)}</b></p>
          <Note kind="info">{rep ? 'Con reemplazo, cada extracción se hace sobre las 52 cartas: las extracciones son INDEPENDIENTES y se multiplican probabilidades iguales.' : 'Sin reemplazo, la composición de la baraja cambia tras cada extracción: las extracciones son DEPENDIENTES (P(2.º corazón | 1.º corazón) = 12/51 ≠ 13/52).'}</Note>
        </div>
        {r && s.res && (
          <>
            <Compare theo={th.p} hits={r.hits} reps={reps} ms={s.res.ms} worker={s.res.worker} />
            <LineChart title="Convergencia de la frecuencia relativa" x={r.trace.n} series={[{ label: 'Frecuencia relativa', values: r.trace.freq }]} refLines={[{ label: 'Teórica', y: th.p }]} xLabel="Repeticiones (log.)" yLabel="Frecuencia" logX yDomain={[0, Math.min(1, Math.max(th.p * 2.5, 0.05))]} />
          </>
        )}
      </div>
    </div>
  );
}

const BALL_COLORS = ['var(--c4)', 'var(--c1)', 'var(--c3)', 'var(--c2)', 'var(--c5)'];
function Urn() {
  const s = useSim();
  const [colors, setColors] = useState([{ name: 'Rojas', count: 5 }, { name: 'Azules', count: 3 }, { name: 'Verdes', count: 2 }]);
  const [draws, setDraws] = useState(2);
  const [rep, setRep] = useState(false);
  const [tc, setTc] = useState(0);
  const [tk, setTk] = useState(2);
  const [reps, setReps] = useState(10000);
  const [single, setSingle] = useState<number[] | null>(null);
  const N = colors.reduce((a, c) => a + c.count, 0);
  const K = colors[tc]?.count ?? 0;
  const C = (n: number, r: number) => (r < 0 || r > n ? 0 : Number(M.unwrap(M.combinations(n, r))));
  const valid = N > 0 && (rep || draws <= N);
  const theo = !valid ? NaN : rep ? (M.makeDistribution('binomial', { n: draws, p: K / N }) as M.Distribution).f(tk) : (C(K, tk) * C(N - K, draws - tk)) / C(N, draws);
  const r = s.res?.r.kind === 'urna' ? s.res.r : null;
  return (
    <div className="split">
      <div className="card stack sticky">
        {colors.map((c, i) => (
          <div key={i} className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
            <span className="ball" style={{ background: BALL_COLORS[i] }} />
            <input className="input small" value={c.name} onChange={(e) => setColors(colors.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} aria-label="Color" />
            <NumField label="Bolas" value={c.count} min={0} max={50} integer onChange={(v) => { setColors(colors.map((x, k) => (k === i ? { ...x, count: v } : x))); s.clear(); }} width={90} />
          </div>
        ))}
        <div className="row"><button className="btn small" disabled={colors.length >= 5} onClick={() => setColors([...colors, { name: 'Nuevo', count: 1 }])}><Icon name="plus" size={14} /> Color</button>{colors.length > 1 && <button className="btn small ghost" onClick={() => { setColors(colors.slice(0, -1)); setTc(0); }}>Quitar</button>}</div>
        <Slider label="Extracciones" value={draws} min={1} max={rep ? 10 : Math.max(1, Math.min(10, N))} onChange={(v) => { setDraws(v); setTk(Math.min(tk, v)); s.clear(); }} />
        <Seg label="Reemplazo" value={rep ? 'con' : 'sin'} onChange={(v) => { setRep(v === 'con'); s.clear(); }} options={[{ value: 'sin', label: 'Sin reemplazo' }, { value: 'con', label: 'Con reemplazo' }]} />
        <label className="field"><span>Suceso: obtener exactamente</span><div className="row" style={{ flexWrap: 'nowrap' }}><input className="input small" style={{ width: 70 }} type="number" min={0} max={draws} value={tk} onChange={(e) => { setTk(Math.max(0, Math.min(draws, Number(e.target.value)))); s.clear(); }} /><select className="input small" value={tc} onChange={(e) => { setTc(Number(e.target.value)); s.clear(); }}>{colors.map((c, i) => <option key={i} value={i}>{c.name.toLowerCase()}</option>)}</select></div></label>
        <SimControls reps={reps} setReps={setReps} seed={s.seed} setSeed={s.setSeed} busy={s.busy} onRun={() => valid && s.run({ kind: 'urna', reps, colors, draws, replace: rep, targetColor: tc, targetCount: tk, seed: s.seed })} onSingle={() => { const rr = createRng(randomSeed()); const cnt = colors.map((c) => c.count); const out: number[] = []; for (let d = 0; d < draws && cnt.some((x) => x > 0); d++) { const c = rr.categorical(cnt); out.push(c); if (!rep) cnt[c]--; } setSingle(out); }} />
      </div>
      <div className="stack">
        <div className="card">
          <h3>Urna ({N} bolas)</h3>
          <div>{colors.flatMap((c, i) => Array.from({ length: c.count }, (_, k) => <span key={i + '-' + k} className="ball" style={{ background: BALL_COLORS[i] }} title={c.name} />))}</div>
          {single && <p>Extracción: {single.map((c, i) => <span key={i} className="ball" style={{ background: BALL_COLORS[c], width: 28, height: 28 }} title={colors[c].name} />)}</p>}
        </div>
        {!valid ? <Note kind="error">Sin reemplazo no se pueden extraer más bolas de las que hay en la urna.</Note> : (
          <div className="card">
            <h3>Probabilidad teórica</h3>
            <p>{rep ? <>Con reemplazo: X ~ Binomial({draws}; {K}/{N}). P(X = {tk}) = C({draws},{tk})·({K}/{N})^{tk}·({N - K}/{N})^{draws - tk}</> : <>Sin reemplazo (hipergeométrica): P(X = {tk}) = C({K},{tk})·C({N - K},{draws - tk}) / C({N},{draws})</>} = <b>{F(theo, 6)}</b></p>
            {draws >= 2 && !rep && <p className="muted">Probabilidad condicional en acción: P(2.ª {colors[tc].name.toLowerCase().replace(/s$/, '')} | 1.ª {colors[tc].name.toLowerCase().replace(/s$/, '')}) = {Math.max(0, K - 1)}/{N - 1} = {F(Math.max(0, K - 1) / (N - 1))}, distinta de P(1.ª) = {K}/{N} = {F(K / N)}.</p>}
          </div>
        )}
        {r && s.res && valid && (
          <>
            <Compare theo={theo} hits={r.hits} reps={reps} ms={s.res.ms} worker={s.res.worker} />
            <LineChart title="Convergencia" x={r.trace.n} series={[{ label: 'Frecuencia relativa', values: r.trace.freq }]} refLines={[{ label: 'Teórica', y: theo }]} xLabel="Repeticiones (log.)" yLabel="Frecuencia" logX yDomain={[0, Math.min(1, Math.max(theo * 2.5, 0.05))]} />
          </>
        )}
      </div>
    </div>
  );
}

function Roulette() {
  const s = useSim();
  const [sectors, setSectors] = useState([{ name: 'A', w: 180 }, { name: 'B', w: 90 }, { name: 'C', w: 90 }]);
  const [target, setTarget] = useState(0);
  const [reps, setReps] = useState(5000);
  const [angle, setAngle] = useState(0);
  const total = sectors.reduce((a, x) => a + x.w, 0);
  const theo = total > 0 ? sectors[target].w / total : NaN;
  const r = s.res?.r.kind === 'ruleta' ? s.res.r : null;
  let a0 = 0;
  const R = 110;
  return (
    <div className="split">
      <div className="card stack sticky">
        {sectors.map((x, i) => (
          <div key={i} className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
            <input className="input small" style={{ width: 80 }} value={x.name} onChange={(e) => setSectors(sectors.map((y, k) => (k === i ? { ...y, name: e.target.value } : y)))} aria-label="Nombre del sector" />
            <NumField label="Ángulo / peso" value={x.w} min={0} onChange={(v) => { setSectors(sectors.map((y, k) => (k === i ? { ...y, w: v } : y))); s.clear(); }} width={120} />
          </div>
        ))}
        <div className="row"><button className="btn small" disabled={sectors.length >= 8} onClick={() => setSectors([...sectors, { name: String.fromCharCode(65 + sectors.length), w: 45 }])}><Icon name="plus" size={14} /> Sector</button><button className="btn small" onClick={() => setSectors(sectors.map((x) => ({ ...x, w: 1 })))}>Igualar</button>{sectors.length > 2 && <button className="btn small ghost" onClick={() => { setSectors(sectors.slice(0, -1)); setTarget(0); }}>Quitar</button>}</div>
        <label className="field"><span>Suceso: cae en</span><select className="input" value={target} onChange={(e) => { setTarget(Number(e.target.value)); s.clear(); }}>{sectors.map((x, i) => <option key={i} value={i}>{x.name}</option>)}</select></label>
        <SimControls reps={reps} setReps={setReps} seed={s.seed} setSeed={s.setSeed} busy={s.busy} onRun={() => total > 0 && s.run({ kind: 'ruleta', reps, weights: sectors.map((x) => x.w), target, seed: s.seed })} onSingle={() => { const rr = createRng(randomSeed()); setAngle(angle + 720 + rr.next() * 360); }} />
      </div>
      <div className="stack">
        <div className="card" style={{ display: 'grid', placeItems: 'center' }}>
          <svg viewBox="-130 -130 260 260" style={{ width: 260 }} role="img" aria-label="Ruleta">
            <g style={{ transform: `rotate(${angle}deg)`, transition: 'transform 1.6s cubic-bezier(.2,.8,.2,1)' }}>
              {total > 0 && sectors.map((x, i) => {
                const a1 = a0 + (x.w / total) * Math.PI * 2;
                const p0 = [R * Math.cos(a0), R * Math.sin(a0)], p1 = [R * Math.cos(a1), R * Math.sin(a1)];
                const mid = (a0 + a1) / 2;
                const d = x.w === total ? `M ${-R} 0 a ${R} ${R} 0 1 0 ${2 * R} 0 a ${R} ${R} 0 1 0 ${-2 * R} 0` : `M 0 0 L ${p0[0]} ${p0[1]} A ${R} ${R} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p1[0]} ${p1[1]} Z`;
                a0 = a1;
                return <g key={i}><path d={d} fill={`var(--c${(i % 8) + 1})`} stroke="var(--bg-elev)" strokeWidth={2} /><text x={R * 0.6 * Math.cos(mid)} y={R * 0.6 * Math.sin(mid)} textAnchor="middle" dy="0.35em" style={{ fill: '#fff', fontWeight: 700 }}>{x.name}</text></g>;
              })}
            </g>
            <path d="M 0 -122 l -8 -12 l 16 0 z" transform="rotate(90)" fill="var(--text)" />
          </svg>
        </div>
        <div className="card"><h3>Probabilidad teórica</h3><p>P({sectors[target].name}) = {fmt(sectors[target].w)} / {fmt(total)} = <b>{F(theo, 6)}</b>. {sectors.every((x) => x.w === sectors[0].w) ? 'Los sectores son iguales: los resultados son equiprobables y vale Laplace.' : 'Los sectores son distintos: NO son equiprobables; la probabilidad es proporcional al ángulo.'}</p></div>
        {r && s.res && (
          <>
            <Compare theo={theo} hits={r.counts[target]} reps={reps} ms={s.res.ms} worker={s.res.worker} />
            <BarChart title="Frecuencias relativas por sector" labels={sectors.map((x) => x.name)} series={[{ label: 'Observada', values: r.counts.map((c) => c / reps) }, { label: 'Teórica', values: sectors.map((x) => x.w / total) }]} mode="agrupadas" horizontalLabels height={240} yLabel="Probabilidad" />
          </>
        )}
      </div>
    </div>
  );
}

function Monty() {
  const s = useSim();
  const [doors, setDoors] = useState(3);
  const [reps, setReps] = useState(10000);
  const [game, setGame] = useState<{ car: number; pick: number | null; open: number[]; final?: number } | null>(null);
  const r = s.res?.r.kind === 'monty' ? s.res.r : null;
  const start = () => setGame({ car: createRng(randomSeed()).int(0, doors - 1), pick: null, open: [] });
  const pick = (i: number) => {
    if (!game || game.pick !== null) return;
    const rr = createRng(randomSeed());
    const keep = i === game.car ? (() => { let o; do o = rr.int(0, doors - 1); while (o === i); return o; })() : game.car;
    setGame({ ...game, pick: i, open: Array.from({ length: doors }, (_, k) => k).filter((k) => k !== i && k !== keep) });
  };
  return (
    <div className="split">
      <div className="card stack sticky">
        <Note kind="extension">Ampliación: el problema de Monty Hall.</Note>
        <Slider label="Número de puertas" value={doors} min={3} max={10} onChange={(v) => { setDoors(v); setGame(null); s.clear(); }} />
        <SimControls reps={reps} setReps={setReps} seed={s.seed} setSeed={s.setSeed} busy={s.busy} onRun={() => s.run({ kind: 'monty', reps, doors, seed: s.seed })} />
      </div>
      <div className="stack">
        <div className="card stack">
          <h3>Juega</h3>
          <p className="muted" style={{ margin: 0 }}>Detrás de una puerta hay un premio. Eliges una; el presentador, que sabe dónde está el premio, abre {doors - 2} puerta{doors > 3 ? 's' : ''} sin premio. ¿Te quedas o cambias?</p>
          {!game ? <div><button className="btn primary" onClick={start}>Empezar</button></div> : (
            <>
              <div className="row">{Array.from({ length: doors }, (_, i) => {
                const opened = game.open.includes(i) || game.final !== undefined;
                return <button key={i} className="btn" style={{ width: 64, height: 84, fontSize: '1.4rem', borderColor: game.pick === i ? 'var(--accent)' : undefined, borderWidth: game.pick === i ? 3 : 1 }} onClick={() => (game.pick === null ? pick(i) : game.final === undefined && !game.open.includes(i) ? setGame({ ...game, final: i }) : undefined)} aria-label={`Puerta ${i + 1}${opened ? (i === game.car ? ', premio' : ', vacía') : ''}`}>{opened ? (i === game.car ? '🏆' : '·') : i + 1}</button>;
              })}</div>
              {game.pick === null && <p>Elige una puerta.</p>}
              {game.pick !== null && game.final === undefined && <p>El presentador abrió puertas vacías. Pulsa tu puerta ({game.pick + 1}) para quedarte o la otra cerrada para cambiar.</p>}
              {game.final !== undefined && <Note kind={game.final === game.car ? 'tip' : 'warning'}>{game.final === game.pick ? 'Te quedaste' : 'Cambiaste'} y {game.final === game.car ? '¡ganaste!' : 'perdiste.'} <button className="btn small" onClick={start}>Jugar otra vez</button></Note>}
            </>
          )}
        </div>
        <div className="card">
          <h3>Análisis</h3>
          <p>Si te quedas, ganas solo si acertaste al principio: P = 1/{doors} = {F(1 / doors)}. Si cambias, ganas siempre que tu elección inicial fuera incorrecta: P = {doors - 1}/{doors} = {F((doors - 1) / doors)}. El presentador NO elige al azar: su información hace que cambiar sea mejor.</p>
        </div>
        {r && s.res && (
          <>
            <div className="stat-grid">
              <div><div className="s-l">Ganar quedándose (simulado)</div><div className="s-v">{F(r.stayWins / reps)}</div></div>
              <div><div className="s-l">Teórico</div><div className="s-v">{F(1 / doors)}</div></div>
              <div><div className="s-l">Ganar cambiando (simulado)</div><div className="s-v">{F(r.switchWins / reps)}</div></div>
              <div><div className="s-l">Teórico</div><div className="s-v">{F((doors - 1) / doors)}</div></div>
            </div>
            <LineChart title="Convergencia de ambas estrategias" x={r.traceStay.n} series={[{ label: 'Quedarse', values: r.traceStay.freq }, { label: 'Cambiar', values: r.traceSwitch.freq }]} refLines={[{ label: `1/${doors}`, y: 1 / doors }, { label: `${doors - 1}/${doors}`, y: (doors - 1) / doors, color: 'var(--good)' }]} yDomain={[0, 1]} xLabel="Partidas (log.)" yLabel="Proporción de victorias" logX />
          </>
        )}
      </div>
    </div>
  );
}

function Birthday() {
  const s = useSim();
  const [people, setPeople] = useState(23);
  const [reps, setReps] = useState(10000);
  const r = s.res?.r.kind === 'cumpleanos' ? s.res.r : null;
  const theo = M.birthdayProbability(people);
  const ns = Array.from({ length: 70 }, (_, i) => i + 1);
  return (
    <div className="split">
      <div className="card stack sticky">
        <Note kind="extension">Ampliación: la paradoja del cumpleaños.</Note>
        <Slider label="Personas en el grupo" value={people} min={2} max={100} onChange={(v) => { setPeople(v); s.clear(); }} />
        <SimControls reps={reps} setReps={setReps} seed={s.seed} setSeed={s.setSeed} busy={s.busy} onRun={() => s.run({ kind: 'cumpleanos', reps, people, seed: s.seed })} />
      </div>
      <div className="stack">
        <div className="card"><h3>Probabilidad teórica</h3><p>P(al menos dos comparten cumpleaños) = 1 − (365·364·…·{366 - people})/365^{people} = <b>{F(theo, 6)}</b>. Con {people} personas hay {(people * (people - 1)) / 2} parejas posibles. Supuestos: 365 días equiprobables, sin bisiestos ni gemelos.</p></div>
        <LineChart title="Probabilidad de coincidencia según el tamaño del grupo" x={ns} series={[{ label: 'P(al menos una coincidencia)', values: ns.map((n) => M.birthdayProbability(n)) }]} refLines={[{ label: '0,5', y: 0.5 }]} yDomain={[0, 1]} xLabel="Personas" yLabel="Probabilidad" />
        {r && s.res && <Compare theo={theo} hits={r.hits} reps={reps} ms={s.res.ms} worker={s.res.worker} />}
      </div>
    </div>
  );
}
