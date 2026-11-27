import { useStore } from '../storage/store';
import { MODULES, LESSONS } from '../content';
import { PageHeader, Progress as Bar, downloadText } from '../ui/controls';
import { moduleStats, topicStats, frequentErrors } from '../core/pedagogy/tutor';
import { BarChart, LineChart } from '../charts/charts';
import { fmt } from '../core/math/format';
import { dayKey } from '../core/pedagogy/srs';
import { href } from '../ui/router';
import { Icon } from '../ui/Icon';
import { toCSV } from '../core/math/parse';

export default function ProgressPage() {
  const p = useStore((s) => s.progress);
  const ms = moduleStats(p.attempts);
  const ts = topicStats(p.attempts).sort((a, b) => a.accuracy - b.accuracy);
  const errs = frequentErrors(p.errorLog, 3650);
  const days: string[] = [];
  for (let i = 29; i >= 0; i--) days.push(dayKey(Date.now() - i * 86_400_000));
  const perDay = days.map((d) => p.attempts.filter((a) => dayKey(a.ts) === d).length);
  const accDay = days.map((d) => { const xs = p.attempts.filter((a) => dayKey(a.ts) === d); return xs.length ? xs.filter((a) => a.correct).length / xs.length : NaN; });
  const req = LESSONS.filter((l) => !l.extension);
  const streak = (() => { let s = 0; for (let i = 0; ; i++) { const d = dayKey(Date.now() - i * 86_400_000); if (p.attempts.some((a) => dayKey(a.ts) === d)) s++; else if (i > 0) break; else continue; if (i > 3650) break; } return s; })();
  const exportHistory = () => downloadText('historial-aprendizaje.csv', toCSV([['fecha', 'ejercicio', 'módulo', 'tema', 'correcto', 'segundos', 'origen', 'error'], ...p.attempts.map((a) => [new Date(a.ts).toISOString(), a.id, a.module, a.topic, a.correct ? 'sí' : 'no', Math.round(a.timeMs / 1000), a.source, a.errorTag ?? ''])]), 'text/csv');
  return (
    <>
      <PageHeader title="Progreso" lead="Todas las cifras proceden de tu actividad real registrada en este dispositivo: lecciones marcadas, ejercicios respondidos y simulacros. No se muestran porcentajes de dominio estimados ni inventados." actions={<button className="btn" onClick={exportHistory} disabled={!p.attempts.length}><Icon name="download" size={16} /> Exportar historial</button>} />
      <div className="grid four">
        <div className="card kpi"><span className="k-label">Lecciones completadas</span><span className="k-value">{Object.keys(p.lessonsCompleted).length}</span><span className="k-sub">{req.filter((l) => p.lessonsCompleted[l.id]).length}/{req.length} obligatorias · {Object.keys(p.lessonsVisited).length} visitadas</span></div>
        <div className="card kpi"><span className="k-label">Ejercicios</span><span className="k-value">{p.attempts.length}</span><span className="k-sub">{p.attempts.length ? `${fmt((p.attempts.filter((a) => a.correct).length / p.attempts.length) * 100, 1)} % correctos` : '—'}</span></div>
        <div className="card kpi"><span className="k-label">Racha actual</span><span className="k-value">{streak} día{streak === 1 ? '' : 's'}</span><span className="k-sub">con al menos un ejercicio</span></div>
        <div className="card kpi"><span className="k-label">Simulacros</span><span className="k-value">{p.exams.length}</span><span className="k-sub">{p.exams.length ? `mejor: ${Math.max(...p.exams.map((e) => e.score1000))}/1000` : '—'}</span></div>
      </div>
      <div className="grid two section">
        <LineChart title="Ejercicios por día (últimos 30 días)" x={days.map((_, i) => i - 29)} series={[{ label: 'Ejercicios', values: perDay }]} xLabel="Días (0 = hoy)" yLabel="Ejercicios" height={240} />
        <LineChart title="Porcentaje de aciertos por día" x={days.map((_, i) => i - 29)} series={[{ label: 'Aciertos', values: accDay.map((a) => a * 100) }]} xLabel="Días (0 = hoy)" yLabel="%" yDomain={[0, 100]} height={240} />
      </div>
      <div className="grid two section">
        <div className="card">
          <h3>Por módulo</h3>
          <div className="stack">
            {MODULES.map((m) => {
              const r = m.lessons.filter((l) => !l.extension);
              const d = r.filter((l) => p.lessonsCompleted[l.id]).length;
              return (
                <div key={m.id}>
                  <div className="row" style={{ justifyContent: 'space-between' }}><b>{m.id}. {m.title}</b><span className="faint">{d}/{r.length} lecciones · {ms[m.id].attempts} ejercicios · {ms[m.id].accuracy === null ? '—' : fmt(ms[m.id].accuracy! * 100, 0) + ' %'}</span></div>
                  <Bar value={d / r.length} label={`Lecciones del módulo ${m.id}`} />
                </div>
              );
            })}
          </div>
        </div>
        <BarChart title="Aciertos por módulo (%)" labels={MODULES.map((m) => `M${m.id}`)} series={[{ label: '% de aciertos', values: MODULES.map((m) => (ms[m.id].accuracy ?? 0) * 100) }]} percent horizontalLabels height={260} />
      </div>
      <div className="grid two section">
        <div className="card">
          <h3>Temas (de menor a mayor acierto)</h3>
          {ts.length === 0 ? <p className="faint">Sin datos.</p> : (
            <div className="table-wrap"><table className="data"><thead><tr><th>Tema</th><th>Intentos</th><th>Aciertos</th><th>Estado</th><th /></tr></thead>
              <tbody>{ts.map((t) => <tr key={t.topic}><td>{t.topic}</td><td>{t.attempts}</td><td>{fmt(t.accuracy * 100, 0)} %</td><td>{t.attempts >= 5 && t.accuracy >= 0.8 ? <span className="chip good">Dominado</span> : t.attempts >= 3 && t.accuracy < 0.6 ? <span className="chip bad">Pendiente</span> : <span className="chip">En progreso</span>}</td><td><a href={href(`/ejercicios?tema=${t.topic}`)}>Practicar</a></td></tr>)}</tbody></table></div>
          )}
        </div>
        <div className="card">
          <h3>Registro de errores</h3>
          {errs.length === 0 ? <p className="faint">Sin errores registrados.</p> : <div className="list">{errs.map((e) => <a key={e.info.tag} className="list-item" href={href(`/academia/${e.info.lesson}`)}><span className="li-main"><span className="li-title">{e.info.name}</span><span className="li-sub" style={{ display: 'block' }}>{e.info.remedy}</span></span><span className="chip bad">{e.count}</span></a>)}</div>}
        </div>
      </div>
    </>
  );
}
