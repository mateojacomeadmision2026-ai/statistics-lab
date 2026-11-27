/** Tutor académico offline: reglas pedagógicas deterministas, sin modelos de lenguaje. */
import { useMemo, useState } from 'react';
import { ask, ERROR_CATALOG, frequentErrors, learningRoute, moduleStats, recommendations } from '../core/pedagogy/tutor';
import { useStore, setState } from '../storage/store';
import { PageHeader, Note, Tabs, Progress } from '../ui/controls';
import { href, useRoute } from '../ui/router';
import { Icon } from '../ui/Icon';
import { getBank } from '../core/exercises/generators';
import { ExerciseCard, AnswerInfo } from '../ui/ExerciseCard';
import { createRng } from '../core/math/rng';
import { MODULE_NAMES } from '../core/exercises/types';
import { fmt } from '../core/math/format';
import { isDue } from '../core/pedagogy/srs';
import type { Exercise } from '../core/exercises/types';

type Tab = 'preguntar' | 'diagnostico' | 'ruta' | 'errores';

export default function Tutor() {
  const route = useRoute();
  const [tab, setTab] = useState<Tab>(route.query.get('diagnostico') ? 'diagnostico' : 'preguntar');
  return (
    <>
      <PageHeader title="Tutor offline" lead="Un tutor determinista basado en reglas pedagógicas, un banco de conocimientos y el registro local de tus errores. No es una inteligencia artificial generativa: no inventa respuestas y te avisa cuando una consulta supera lo que sabe." />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'preguntar', label: 'Preguntar' }, { id: 'diagnostico', label: 'Diagnóstico inicial' }, { id: 'ruta', label: 'Ruta de aprendizaje' }, { id: 'errores', label: 'Mis errores' }]} />
      {tab === 'preguntar' && <Ask />}
      {tab === 'diagnostico' && <Diagnostic />}
      {tab === 'ruta' && <Route />}
      {tab === 'errores' && <Errors />}
    </>
  );
}

const SUGGESTED = ['¿Cuál es la diferencia entre media y mediana?', '¿Cuándo divido entre n − 1?', 'Diferencia entre sucesos independientes y excluyentes', '¿Histograma o diagrama de barras?', '¿Por qué mi calculadora da otro cuartil?', '¿Cuándo puedo usar la regla de Laplace?', 'Población y muestra', 'Sensibilidad y valor predictivo positivo'];

function Ask() {
  const [q, setQ] = useState('');
  const [history, setHistory] = useState<{ q: string; a: ReturnType<typeof ask> }[]>([]);
  const st = useStore((s) => s);
  const recs = useMemo(() => recommendations({ attempts: st.progress.attempts, errorLog: st.progress.errorLog, lessonsCompleted: st.progress.lessonsCompleted, lessonsVisited: st.progress.lessonsVisited, diagnostic: st.progress.diagnostic, dueCards: Object.values(st.flashcards).filter((c) => isDue(c)).length }), [st]);
  const submit = (text: string) => {
    if (!text.trim()) return;
    setHistory((h) => [{ q: text, a: ask(text) }, ...h].slice(0, 20));
    setQ('');
  };
  return (
    <div className="grid two">
      <div className="stack">
        <form className="card stack" onSubmit={(e) => { e.preventDefault(); submit(q); }}>
          <label className="field"><span>Escribe tu duda sobre un concepto</span><input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ej.: ¿qué diferencia hay entre parámetro y estadístico?" /></label>
          <div><button className="btn primary" type="submit">Consultar</button></div>
          <div className="row" style={{ gap: 6 }}>{SUGGESTED.map((s) => <button key={s} type="button" className="btn small" onClick={() => submit(s)}>{s}</button>)}</div>
        </form>
        {history.map((h, i) => (
          <div key={i} className="card stack">
            <div className="faint"><Icon name="tutor" size={15} /> «{h.q}»</div>
            {h.a.confident && h.a.best ? (
              <>
                <h3 style={{ margin: 0 }}>{h.a.best.title}</h3>
                <p style={{ margin: 0 }}>{h.a.best.text}</p>
                <div><a className="btn small primary" href={href(h.a.best.route)}>Ir al contenido</a></div>
              </>
            ) : <Note kind="warning">{h.a.message}</Note>}
            {h.a.related.length > 0 && <div className="faint">Relacionado: {h.a.related.map((r, k) => <span key={r.id}>{k > 0 && ' · '}<a href={href(r.route)}>{r.title}</a></span>)}</div>}
          </div>
        ))}
      </div>
      <div className="card">
        <h3>Recomendaciones (basadas en tu actividad)</h3>
        <div className="list">{recs.map((r, i) => <a key={i} className="list-item" href={href(r.route)}><span className="li-main"><span className="li-title">{r.title}</span><span className="li-sub" style={{ display: 'block' }}>{r.reason}</span></span><Icon name="chevronR" size={15} /></a>)}</div>
        {recs.length === 0 && <p className="faint">Sin recomendaciones por ahora.</p>}
      </div>
    </div>
  );
}

const DIAG_PER_MODULE = 3;
function Diagnostic() {
  const diag = useStore((s) => s.progress.diagnostic);
  const [items, setItems] = useState<Exercise[] | null>(null);
  const [k, setK] = useState(0);
  const [res, setRes] = useState<Record<number, { correct: number; total: number }>>({});
  const start = () => {
    const r = createRng('diag-' + Date.now());
    const bank = getBank().filter((e) => e.level <= 3 && e.kind !== 'clasificar' && e.kind !== 'tabla');
    const sel: Exercise[] = [];
    for (const m of [1, 2, 3, 4, 5, 6]) sel.push(...r.shuffle(bank.filter((e) => e.module === m)).slice(0, DIAG_PER_MODULE));
    setItems(sel);
    setK(0);
    setRes({});
  };
  const onAnswered = (a: AnswerInfo) => {
    const m = items![k].module;
    setRes((r) => ({ ...r, [m]: { correct: (r[m]?.correct ?? 0) + (a.correct ? 1 : 0), total: (r[m]?.total ?? 0) + 1 } }));
  };
  const finish = () => {
    setState((s) => ({ progress: { ...s.progress, diagnostic: { ts: Date.now(), byModule: res } } }));
    setItems(null);
  };
  if (items) {
    const last = k === items.length - 1;
    return (
      <div className="stack">
        <div className="row"><span className="chip accent">Pregunta {k + 1} de {items.length}</span><Progress value={(k + 1) / items.length} label="Progreso del diagnóstico" /></div>
        <ExerciseCard key={items[k].id} ex={items[k]} source="diagnostico" onAnswered={onAnswered} onNext={last ? finish : () => setK(k + 1)} />
        {last && <Note kind="info">Pulsa «Siguiente» después de responder para ver tu diagnóstico.</Note>}
      </div>
    );
  }
  return (
    <div className="stack">
      <div className="card stack">
        <h3 style={{ margin: 0 }}>Diagnóstico inicial</h3>
        <p className="muted" style={{ margin: 0 }}>{DIAG_PER_MODULE * 6} preguntas ({DIAG_PER_MODULE} por módulo, niveles 1–3). Con los resultados, el tutor ordena tu ruta de aprendizaje y te recomienda por dónde empezar.</p>
        <div><button className="btn primary" onClick={start}>{diag ? 'Repetir el diagnóstico' : 'Comenzar el diagnóstico'}</button></div>
      </div>
      {diag && (
        <div className="card">
          <h3>Resultado del {new Date(diag.ts).toLocaleDateString('es')}</h3>
          <div className="stack">{Object.entries(diag.byModule).map(([m, s]) => (
            <div key={m}>
              <div className="row" style={{ justifyContent: 'space-between' }}><span>{m}. {MODULE_NAMES[Number(m)]}</span><span className={'chip ' + (s.correct / s.total >= 0.8 ? 'good' : s.correct / s.total < 0.5 ? 'bad' : 'warn')}>{s.correct}/{s.total}</span></div>
              <Progress value={s.correct / s.total} label={`Módulo ${m}`} />
            </div>
          ))}</div>
          <p className="faint">Con solo {DIAG_PER_MODULE} preguntas por módulo, el diagnóstico es orientativo: el tutor lo combina con tu actividad posterior.</p>
        </div>
      )}
    </div>
  );
}

function Route() {
  const p = useStore((s) => s.progress);
  const rt = learningRoute(p.diagnostic, p.lessonsCompleted);
  const ms = moduleStats(p.attempts);
  return (
    <div className="stack">
      <Note kind="info">{p.diagnostic ? 'Ruta ordenada según tu diagnóstico: los módulos que ya dominas (≥ 80 %) se posponen como repaso.' : 'Sin diagnóstico, la ruta sigue el orden natural del temario. Haz el diagnóstico para personalizarla.'}</Note>
      {rt.map(({ module, lessons, mastered }, idx) => (
        <div key={module.id} className="card">
          <div className="card-head"><span className="module-num">Paso {idx + 1}</span><h3>{module.id}. {module.title}</h3>{mastered && <span className="chip good">Dominado en el diagnóstico</span>}<span className="grow" /><span className="faint">{ms[module.id].accuracy === null ? 'sin ejercicios' : `${fmt((ms[module.id].accuracy ?? 0) * 100, 0)} % en ${ms[module.id].attempts} ejercicios`}</span></div>
          <div className="list">{lessons.map(({ lesson, done }) => <a key={lesson.id} className="list-item" href={href(`/academia/${lesson.id}`)}><Icon name={done ? 'check' : 'book'} size={16} /><span className="li-main"><span className="li-title">{lesson.title}</span></span></a>)}</div>
          <div className="row" style={{ marginTop: 8 }}><a className="btn small" href={href(`/ejercicios?modulo=${module.id}`)}>Practicar el módulo</a></div>
        </div>
      ))}
    </div>
  );
}

function Errors() {
  const log = useStore((s) => s.progress.errorLog);
  const errs = frequentErrors(log, 3650);
  return (
    <div className="stack">
      {errs.length === 0 ? <div className="card empty">Aún no se han registrado errores. Cuando falles un ejercicio cuyo distractor corresponda a un error conocido, aparecerá aquí con su remedio.</div> : errs.map(({ info, count }) => (
        <div key={info.tag} className="card">
          <div className="card-head"><h3>{info.name}</h3><span className="chip bad">{count} vez{count > 1 ? 'es' : ''}</span></div>
          <p style={{ margin: '0 0 6px' }}>{info.explanation}</p>
          <p className="muted" style={{ margin: '0 0 10px' }}><b>Remedio:</b> {info.remedy}</p>
          <div className="row"><a className="btn small primary" href={href(`/academia/${info.lesson}`)}>Repasar la lección</a>{info.practice.slice(0, 2).map((t) => <a key={t} className="btn small" href={href(`/ejercicios?plantilla=${t}`)}>Practicar: {t}</a>)}</div>
        </div>
      ))}
      <details className="card"><summary style={{ cursor: 'pointer', fontWeight: 600 }}>Catálogo completo de errores que reconoce el tutor ({Object.keys(ERROR_CATALOG).length})</summary><ul>{Object.values(ERROR_CATALOG).map((e) => <li key={e.tag}><b>{e.name}:</b> {e.explanation}</li>)}</ul></details>
    </div>
  );
}
