/**
 * Simulacros de preparación. La puntuación sobre 1000 es INTERNA y configurable:
 * no tiene equivalencia oficial con ningún proceso de admisión.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { getBank } from '../core/exercises/generators';
import { MODULE_NAMES, LEVEL_NAMES } from '../core/exercises/types';
import type { Exercise } from '../core/exercises/types';
import { ExerciseCard, AnswerInfo } from '../ui/ExerciseCard';
import { PageHeader, Note, Seg, Slider } from '../ui/controls';
import { useStore, setState, uid } from '../storage/store';
import type { ExamRecord } from '../storage/store';
import { createRng, randomSeed } from '../core/math/rng';
import { Rich } from '../ui/Tex';
import { fmt } from '../core/math/format';
import { href } from '../ui/router';
import { ERROR_CATALOG } from '../core/pedagogy/tutor';

interface Config { modules: number[]; level: number; count: number; mode: 'examen' | 'practica'; minutes: number; retryFailed: boolean }

export default function Exams() {
  const exams = useStore((s) => s.progress.exams);
  const [cfg, setCfg] = useState<Config>({ modules: [1, 2, 3, 4, 5, 6], level: 0, count: 20, mode: 'examen', minutes: 30, retryFailed: false });
  const [run, setRun] = useState<{ items: Exercise[]; seed: string } | null>(null);
  const [review, setReview] = useState<ExamRecord | null>(null);
  const attempts = useStore((s) => s.progress.attempts);
  const start = () => {
    const bank = getBank().filter((e) => cfg.modules.includes(e.module) && e.kind !== 'clasificar' && e.kind !== 'tabla');
    let pool = cfg.level ? bank.filter((e) => (cfg.level >= 5 ? e.level >= 4 : Math.abs(e.level - cfg.level) <= 1)) : bank;
    if (cfg.retryFailed) {
      const failed = new Set(exams.flatMap((x) => x.items.filter((it) => !it.correct).map((it) => it.id)));
      pool = pool.filter((e) => failed.has(e.id));
    }
    const seed = randomSeed();
    const r = createRng(seed);
    // Selección equilibrada por módulo.
    const byMod = cfg.modules.map((m) => r.shuffle(pool.filter((e) => e.module === m)));
    const items: Exercise[] = [];
    let k = 0;
    while (items.length < cfg.count && byMod.some((l) => l.length)) {
      const l = byMod[k++ % byMod.length];
      const e = l.shift();
      if (e) items.push(e);
    }
    if (!items.length) return alert('No hay preguntas con esa configuración.');
    setRun({ items: r.shuffle(items), seed });
    setReview(null);
  };
  if (run) return <ExamRun items={run.items} cfg={cfg} onFinish={(rec) => { setRun(null); setReview(rec); }} onAbort={() => setRun(null)} />;
  if (review) return <ExamReview rec={review} onBack={() => setReview(null)} />;
  const byTopic = new Map<string, { c: number; t: number; time: number }>();
  for (const e of exams) for (const it of e.items) { const s = byTopic.get(it.topic) ?? { c: 0, t: 0, time: 0 }; s.t++; if (it.correct) s.c++; s.time += it.timeMs; byTopic.set(it.topic, s); }
  const weak = [...byTopic.entries()].filter(([, s]) => s.t >= 3).sort((a, b) => a[1].c / a[1].t - b[1].c / b[1].t).slice(0, 5);
  void attempts;
  return (
    <>
      <PageHeader title="Simulacros de admisión" lead="Practica con simulacros personalizados, con o sin tiempo. La puntuación sobre 1000 es una escala interna de esta aplicación, proporcional a los aciertos." />
      <Note kind="warning">Las preguntas son originales y educativas. No son preguntas oficiales, ni reproducen el formato exacto de ningún examen de admisión, y la puntuación no equivale a la de ninguna universidad.</Note>
      <div className="grid two">
        <div className="card stack">
          <h3 style={{ margin: 0 }}>Configurar simulacro</h3>
          <div className="stack" style={{ gap: 4 }}>
            <span className="faint" style={{ fontWeight: 600 }}>Módulos</span>
            {Object.entries(MODULE_NAMES).map(([k, v]) => <label key={k} className="check"><input type="checkbox" checked={cfg.modules.includes(Number(k))} onChange={(e) => setCfg({ ...cfg, modules: e.target.checked ? [...cfg.modules, Number(k)] : cfg.modules.filter((m) => m !== Number(k)) })} />{k}. {v}</label>)}
          </div>
          <label className="field"><span>Dificultad</span><select className="input" value={cfg.level} onChange={(e) => setCfg({ ...cfg, level: Number(e.target.value) })}><option value={0}>Mixta</option>{Object.entries(LEVEL_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <Slider label="Número de preguntas" value={cfg.count} min={5} max={60} onChange={(v) => setCfg({ ...cfg, count: v })} />
          <Seg label="Modo" value={cfg.mode} onChange={(v) => setCfg({ ...cfg, mode: v })} options={[{ value: 'examen', label: 'Examen (cronometrado)' }, { value: 'practica', label: 'Práctica (sin tiempo, con corrección inmediata)' }]} />
          {cfg.mode === 'examen' && <Slider label="Tiempo (minutos)" value={cfg.minutes} min={5} max={180} step={5} onChange={(v) => setCfg({ ...cfg, minutes: v })} />}
          <label className="check"><input type="checkbox" checked={cfg.retryFailed} onChange={(e) => setCfg({ ...cfg, retryFailed: e.target.checked })} /> Solo preguntas falladas en simulacros anteriores</label>
          <button className="btn primary" disabled={!cfg.modules.length} onClick={start}>Comenzar</button>
        </div>
        <div className="stack">
          <div className="card">
            <h3>Historial de intentos</h3>
            {exams.length === 0 ? <p className="faint">Aún no hay simulacros.</p> : (
              <div className="table-wrap"><table className="data"><thead><tr><th>Fecha</th><th>Modo</th><th>Aciertos</th><th>Puntuación</th><th>Tiempo medio</th><th /></tr></thead>
                <tbody>{[...exams].reverse().map((e) => <tr key={e.id}><td>{new Date(e.ts).toLocaleDateString('es')}</td><td>{e.mode}</td><td>{e.correct}/{e.total}</td><td><b>{e.score1000}</b></td><td>{fmt(e.durationMs / e.total / 1000, 0)} s</td><td><button className="btn small" onClick={() => setReview(e)}>Revisar</button></td></tr>)}</tbody></table></div>
            )}
          </div>
          <div className="card">
            <h3>Rendimiento por tema (simulacros)</h3>
            {byTopic.size === 0 ? <p className="faint">Sin datos.</p> : (
              <div className="table-wrap"><table className="data"><thead><tr><th>Tema</th><th>Aciertos</th><th>%</th><th>Tiempo medio</th></tr></thead><tbody>{[...byTopic.entries()].sort().map(([t, s]) => <tr key={t}><td>{t}</td><td>{s.c}/{s.t}</td><td>{fmt((s.c / s.t) * 100, 0)} %</td><td>{fmt(s.time / s.t / 1000, 0)} s</td></tr>)}</tbody></table></div>
            )}
            {weak.length > 0 && <Note kind="warning">Debilidades detectadas: {weak.map(([t, s]) => `${t} (${fmt((s.c / s.t) * 100, 0)} %)`).join(', ')}.</Note>}
          </div>
        </div>
      </div>
    </>
  );
}

function ExamRun({ items, cfg, onFinish, onAbort }: { items: Exercise[]; cfg: Config; onFinish: (r: ExamRecord) => void; onAbort: () => void }) {
  const [k, setK] = useState(0);
  const answers = useRef<(AnswerInfo | null)[]>(items.map(() => null));
  const [, force] = useState(0);
  const t0 = useRef(Date.now());
  const [now, setNow] = useState(Date.now());
  const limit = cfg.mode === 'examen' ? cfg.minutes * 60_000 : Infinity;
  const remaining = limit - (now - t0.current);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const finish = () => {
    const correct = answers.current.filter((a) => a?.correct).length;
    const rec: ExamRecord = {
      id: uid(), ts: Date.now(), mode: cfg.mode, modules: cfg.modules, level: cfg.level, total: items.length, correct,
      score1000: Math.round((correct / items.length) * 1000), durationMs: Date.now() - t0.current,
      items: items.map((e, i) => ({ id: e.id, topic: e.topic, module: e.module, correct: !!answers.current[i]?.correct, timeMs: answers.current[i]?.timeMs ?? 0, chosen: answers.current[i]?.response ?? null, answer: String(e.answer) })),
    };
    setState((s) => ({ progress: { ...s.progress, exams: [...s.progress.exams, rec] } }));
    onFinish(rec);
  };
  useEffect(() => { if (remaining <= 0) finish(); }, [remaining <= 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const answered = answers.current.filter(Boolean).length;
  const mm = Math.max(0, Math.floor(remaining / 60000)), ss = Math.max(0, Math.floor((remaining % 60000) / 1000));
  return (
    <>
      <div className="row" style={{ marginBottom: 12 }}>
        <h2 className="page-title" style={{ margin: 0 }}>Simulacro</h2>
        <span style={{ flex: 1 }} />
        {cfg.mode === 'examen' && <span className={'chip' + (remaining < 60000 ? ' bad' : ' accent')} style={{ fontSize: '1rem' }} role="timer" aria-live="off">⏱ {mm}:{String(ss).padStart(2, '0')}</span>}
        <span className="chip">{answered}/{items.length} respondidas</span>
        <button className="btn small ghost" onClick={() => confirm('¿Abandonar el simulacro? No se guardará.') && onAbort()}>Abandonar</button>
        <button className="btn small primary" onClick={() => (answered < items.length ? confirm(`Quedan ${items.length - answered} sin responder. ¿Terminar?`) : true) && finish()}>Terminar</button>
      </div>
      <div className="pill-row" style={{ marginBottom: 12 }}>
        {items.map((_, i) => <button key={i} className={'btn small' + (i === k ? ' primary' : '')} style={{ minWidth: 36, borderColor: answers.current[i] ? 'var(--accent)' : undefined }} onClick={() => setK(i)} aria-label={`Pregunta ${i + 1}${answers.current[i] ? ' (respondida)' : ''}`}>{i + 1}</button>)}
      </div>
      <ExerciseCard key={items[k].id} ex={items[k]} mode={cfg.mode === 'examen' ? 'examen' : 'practica'} source="simulacro" onAnswered={(a) => { answers.current[k] = a; force((x) => x + 1); }} onNext={k < items.length - 1 ? () => setK(k + 1) : undefined} />
    </>
  );
}

function ExamReview({ rec, onBack }: { rec: ExamRecord; onBack: () => void }) {
  const bank = useMemo(() => new Map(getBank().map((e) => [e.id, e])), []);
  const byMod = new Map<number, { c: number; t: number }>();
  for (const it of rec.items) { const s = byMod.get(it.module) ?? { c: 0, t: 0 }; s.t++; if (it.correct) s.c++; byMod.set(it.module, s); }
  return (
    <>
      <PageHeader title="Corrección del simulacro" lead={`${new Date(rec.ts).toLocaleString('es')} · ${rec.correct} de ${rec.total} correctas · tiempo total ${fmt(rec.durationMs / 60000, 1)} min · ${fmt(rec.durationMs / rec.total / 1000, 0)} s por pregunta.`} actions={<button className="btn" onClick={onBack}>Volver</button>} />
      <div className="grid four">
        <div className="card kpi"><span className="k-label">Puntuación interna</span><span className="k-value">{rec.score1000}</span><span className="k-sub">sobre 1000 (sin equivalencia oficial)</span></div>
        {[...byMod.entries()].map(([m, s]) => <div key={m} className="card kpi"><span className="k-label">M{m} · {MODULE_NAMES[m]}</span><span className="k-value">{s.c}/{s.t}</span></div>)}
      </div>
      <div className="stack section">
        {rec.items.map((it, i) => {
          const e = bank.get(it.id);
          const trap = e?.traps?.find((t) => String(t.value) === it.chosen);
          return (
            <div key={i} className="card">
              <div className="row"><span className={'chip ' + (it.correct ? 'good' : 'bad')}>{it.correct ? 'Correcta' : it.chosen === null ? 'Sin responder' : 'Incorrecta'}</span><span className="faint">Pregunta {i + 1} · {it.topic} · {fmt(it.timeMs / 1000, 0)} s</span></div>
              {e ? (
                <>
                  <div className="prose" style={{ marginTop: 8 }}><Rich text={e.statement} /></div>
                  <p style={{ margin: '4px 0' }}><b>Tu respuesta:</b> {it.chosen ?? '—'} · <b>Correcta:</b> {typeof e.answer === 'number' ? fmt(e.answer, 6) : e.answer}</p>
                  {!it.correct && trap && <Note kind="warning">{trap.why} {ERROR_CATALOG[trap.tag] && <a href={href(`/academia/${ERROR_CATALOG[trap.tag].lesson}`)}>Repasar: {ERROR_CATALOG[trap.tag].name}</a>}</Note>}
                  <details><summary style={{ cursor: 'pointer' }}>Explicación</summary><div className="prose"><Rich text={e.explanation} /></div></details>
                </>
              ) : <p className="faint">Pregunta no disponible en esta versión del banco.</p>}
            </div>
          );
        })}
      </div>
    </>
  );
}
