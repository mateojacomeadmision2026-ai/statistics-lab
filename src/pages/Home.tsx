/** Centro de control personal: todo se calcula a partir de la actividad real registrada. */
import { useMemo } from 'react';
import { useStore } from '../storage/store';
import { MODULES, LESSONS } from '../content';
import { href } from '../ui/router';
import { Icon } from '../ui/Icon';
import { Progress } from '../ui/controls';
import { moduleStats, recommendations, frequentErrors, topicStats } from '../core/pedagogy/tutor';
import { dayKey, isDue } from '../core/pedagogy/srs';
import { fmt } from '../core/math/format';

export default function Home() {
  const st = useStore((s) => s);
  const p = st.progress;
  const required = LESSONS.filter((l) => !l.extension);
  const doneReq = required.filter((l) => p.lessonsCompleted[l.id]).length;
  const attempts = p.attempts;
  const correct = attempts.filter((a) => a.correct).length;
  const ms = moduleStats(attempts);
  const dueCards = Object.values(st.flashcards).filter((c) => isDue(c)).length;
  const recs = useMemo(() => recommendations({ attempts, errorLog: p.errorLog, lessonsCompleted: p.lessonsCompleted, lessonsVisited: p.lessonsVisited, diagnostic: p.diagnostic, dueCards }), [attempts, p, dueCards]);
  const today = dayKey();
  const todayCount = attempts.filter((a) => dayKey(a.ts) === today).length;
  const errs = frequentErrors(p.errorLog).slice(0, 3);
  const topics = topicStats(attempts);
  const mastered = topics.filter((t) => t.attempts >= 5 && t.accuracy >= 0.8);
  const pending = topics.filter((t) => t.attempts >= 3 && t.accuracy < 0.6);
  const lastExam = p.exams[p.exams.length - 1];
  const recent = [...attempts].slice(-6).reverse();
  const hour = new Date().getHours();
  return (
    <>
      <h2 className="page-title">{hour < 12 ? 'Buenos días' : hour < 20 ? 'Buenas tardes' : 'Buenas noches'}</h2>
      <p className="lead">Estadística y probabilidad, de los fundamentos a la preparación para la admisión. Todo funciona sin conexión y tus datos solo se guardan en este dispositivo.</p>

      <div className="grid four">
        <div className="card kpi"><span className="k-label">Lecciones obligatorias</span><span className="k-value">{doneReq}/{required.length}</span><Progress value={doneReq / required.length} label="Lecciones completadas" /></div>
        <div className="card kpi"><span className="k-label">Ejercicios resueltos</span><span className="k-value">{attempts.length}</span><span className="k-sub">{attempts.length ? `${fmt((correct / attempts.length) * 100, 0)} % de aciertos` : 'Aún sin intentos'}</span></div>
        <div className="card kpi"><span className="k-label">Objetivo de hoy</span><span className="k-value">{todayCount}/{st.settings.dailyGoal}</span><Progress value={todayCount / st.settings.dailyGoal} label="Objetivo diario" /></div>
        <div className="card kpi"><span className="k-label">Repasos pendientes</span><span className="k-value">{dueCards}</span><span className="k-sub"><a href={href('/cuaderno?tab=tarjetas')}>Ir a las tarjetas</a></span></div>
      </div>

      <div className="grid two section">
        <section className="card">
          <div className="card-head"><h3>Recomendado para ti</h3><span className="grow" /><a className="faint" href={href('/tutor')}>Tutor</a></div>
          {recs.length === 0 && <div className="empty">Sin recomendaciones por ahora. ¡Sigue practicando!</div>}
          <div className="list">
            {recs.slice(0, 5).map((r, i) => (
              <a key={i} className="list-item" href={href(r.route)}>
                <Icon name={{ leccion: 'book', practica: 'list', repaso: 'reset', diagnostico: 'target', error: 'warn' }[r.kind]} size={18} />
                <span className="li-main"><span className="li-title">{r.title}</span><span className="li-sub" style={{ display: 'block' }}>{r.reason}</span></span>
                <Icon name="chevronR" size={16} />
              </a>
            ))}
          </div>
        </section>
        <section className="card">
          <h3>Progreso por módulo</h3>
          <div className="stack" style={{ gap: 14 }}>
            {MODULES.map((m) => {
              const req = m.lessons.filter((l) => !l.extension);
              const d = req.filter((l) => p.lessonsCompleted[l.id]).length;
              const s = ms[m.id];
              return (
                <a key={m.id} href={href('/academia')} style={{ color: 'var(--text)', textDecoration: 'none' }}>
                  <div className="row" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontWeight: 560 }}>{m.id}. {m.title}</span>
                    <span className="faint">{d}/{req.length} lecc. · {s.accuracy === null ? 'sin ejercicios' : `${fmt(s.accuracy * 100, 0)} % (${s.attempts})`}</span>
                  </div>
                  <Progress value={d / req.length} label={`Módulo ${m.id}`} />
                </a>
              );
            })}
          </div>
        </section>
      </div>

      <div className="grid three section">
        <section className="card">
          <h3>Temas</h3>
          <p className="faint" style={{ marginTop: 0 }}>Dominado: ≥ 5 intentos y ≥ 80 % de aciertos. Pendiente: &lt; 60 %.</p>
          <div className="row" style={{ gap: 6 }}>
            {mastered.map((t) => <span key={t.topic} className="chip good">{t.topic}</span>)}
            {pending.map((t) => <span key={t.topic} className="chip bad">{t.topic}</span>)}
            {!mastered.length && !pending.length && <span className="faint">Aún no hay datos suficientes.</span>}
          </div>
        </section>
        <section className="card">
          <h3>Errores frecuentes</h3>
          {errs.length === 0 ? <p className="faint">No se han registrado errores frecuentes.</p> : (
            <div className="list">{errs.map((e) => <a key={e.info.tag} className="list-item" href={href(`/academia/${e.info.lesson}`)}><span className="li-main"><span className="li-title">{e.info.name}</span></span><span className="chip bad">{e.count}</span></a>)}</div>
          )}
        </section>
        <section className="card">
          <h3>Último simulacro</h3>
          {lastExam ? (
            <div className="kpi"><span className="k-value">{lastExam.score1000} <span className="faint" style={{ fontSize: '0.9rem' }}>/ 1000</span></span><span className="k-sub">{lastExam.correct}/{lastExam.total} correctas · {new Date(lastExam.ts).toLocaleDateString('es')}</span><span className="faint">Puntuación interna, sin equivalencia oficial.</span></div>
          ) : <p className="faint">Todavía no has hecho ningún simulacro. <a href={href('/simulacros')}>Empezar</a></p>}
        </section>
      </div>

      <section className="section">
        <h3>Acceso rápido</h3>
        <div className="grid four">
          {[
            ['/laboratorio', 'flask', 'Laboratorio', 'Experimentos con predicción y simulación'],
            ['/calculadora', 'calc', 'Calculadora', 'Resolución paso a paso'],
            ['/simulador', 'dice', 'Probabilidad', 'Monedas, dados, cartas, urnas…'],
            ['/datos', 'table', 'Explorador de datos', 'Tu propia hoja estadística'],
          ].map(([to, ic, t, d]) => (
            <a key={to} className="card module-card" href={href(to)}><Icon name={ic} size={24} /><b>{t}</b><span className="faint">{d}</span></a>
          ))}
        </div>
      </section>

      <section className="section card">
        <h3>Actividad reciente</h3>
        {recent.length === 0 ? <p className="faint">Tu actividad aparecerá aquí cuando resuelvas ejercicios.</p> : (
          <div className="list">{recent.map((a, i) => <div key={i} className="list-item"><Icon name={a.correct ? 'check' : 'x'} size={16} /><span className="li-main"><span className="li-title">{a.topic}</span><span className="li-sub" style={{ display: 'block' }}>Módulo {a.module} · {a.source} · {new Date(a.ts).toLocaleString('es')}</span></span></div>)}</div>
        )}
      </section>
    </>
  );
}
