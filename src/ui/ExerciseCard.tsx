/** Presentación y corrección de cualquier tipo de ejercicio, con pistas progresivas y diagnóstico de errores. */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Exercise } from '../core/exercises/types';
import { LEVEL_NAMES, MODULE_NAMES } from '../core/exercises/types';
import { checkAnswer } from '../core/exercises/generators';
import { ERROR_CATALOG } from '../core/pedagogy/tutor';
import { recordAttempt, setState, uid } from '../storage/store';
import { Rich, Tex } from './Tex';
import { Icon } from './Icon';
import { DragClassify } from './DragClassify';
import { BarChart } from '../charts/charts';
import { href } from './router';
import { toast } from './controls';
import { newCardState } from '../core/pedagogy/srs';
import { fmt } from '../core/math/format';

export interface AnswerInfo {
  response: string | null;
  correct: boolean;
  trapTag?: string;
  timeMs: number;
}

export function ExerciseCard({ ex, mode = 'practica', source = 'banco', onAnswered, onNext, onNewVariant, compact }: { ex: Exercise; mode?: 'practica' | 'examen'; source?: 'banco' | 'simulacro' | 'diagnostico' | 'leccion'; onAnswered?: (a: AnswerInfo) => void; onNext?: () => void; onNewVariant?: () => void; compact?: boolean }) {
  const [choice, setChoice] = useState<string | null>(null);
  const [num, setNum] = useState('');
  const [cells, setCells] = useState<Record<string, string>>({});
  const [assign, setAssign] = useState<Record<number, string>>({});
  const [done, setDone] = useState<AnswerInfo | null>(null);
  const [hints, setHints] = useState(0);
  const t0 = useRef(Date.now());
  useEffect(() => {
    setChoice(null); setNum(''); setCells({}); setAssign({}); setDone(null); setHints(0); t0.current = Date.now();
  }, [ex.id]);

  const canSubmit = useMemo(() => {
    if (ex.kind === 'numerica') return num.trim() !== '';
    if (ex.kind === 'tabla') return Object.keys(ex.table!.answers).every((k) => (cells[k] ?? '').trim() !== '');
    if (ex.kind === 'clasificar') return Object.keys(assign).length === ex.classify!.items.length;
    return choice !== null;
  }, [ex, num, cells, assign, choice]);

  const submit = () => {
    if (!canSubmit || done) return;
    let correct = false;
    let trapTag: string | undefined;
    let response: string | null = null;
    if (ex.kind === 'tabla') {
      const t = ex.table!;
      correct = Object.entries(t.answers).every(([k, v]) => {
        const x = Number((cells[k] ?? '').replace(',', '.'));
        return Number.isFinite(x) && Math.abs(x - v) <= t.tolerance;
      });
      response = JSON.stringify(cells);
      if (!correct) trapTag = 'acumulada';
    } else if (ex.kind === 'clasificar') {
      correct = ex.classify!.items.every((it, i) => assign[i] === it.category);
      response = JSON.stringify(assign);
      if (!correct) trapTag = 'clasificacion-variable';
    } else {
      response = ex.kind === 'numerica' ? num : choice;
      const r = checkAnswer(ex, response ?? '');
      correct = r.correct;
      trapTag = r.trap?.tag;
    }
    const info: AnswerInfo = { response, correct, trapTag, timeMs: Date.now() - t0.current };
    setDone(info);
    recordAttempt({ id: ex.id, topic: ex.topic, module: ex.module, correct, timeMs: info.timeMs, errorTag: correct ? undefined : trapTag ?? 'calculo', source, level: ex.level });
    onAnswered?.(info);
  };

  const showFeedback = !!done && mode === 'practica';
  const trap = done && !done.correct ? ex.traps?.find((t) => t.tag === done.trapTag && (ex.kind !== 'numerica' ? String(t.value) === done.response : true)) : undefined;
  const errInfo = done?.trapTag ? ERROR_CATALOG[done.trapTag] : undefined;

  const toCard = () => {
    const id = uid();
    setState((s) => ({ flashcards: { ...s.flashcards, [id]: { id, front: ex.statement.slice(0, 400), back: `Respuesta: ${typeof ex.answer === 'number' ? fmt(ex.answer, 6) : ex.answer}\n\n${ex.explanation}`, lessonId: ex.lesson, ...newCardState(), created: Date.now() } } }));
    toast('Añadido a tus tarjetas de repaso');
  };

  return (
    <article className="card" aria-labelledby={'ex-' + ex.id}>
      {!compact && (
        <div className="row" style={{ marginBottom: 10, gap: 6 }}>
          <span className="chip accent">M{ex.module} · {MODULE_NAMES[ex.module]}</span>
          <span className="chip">Nivel {ex.level}: {LEVEL_NAMES[ex.level]}</span>
          {ex.extension && <span className="chip ext">Ampliación</span>}
          <span className="faint" style={{ marginLeft: 'auto' }}>{ex.id}</span>
        </div>
      )}
      <div id={'ex-' + ex.id} className="prose" style={{ fontSize: '1.02rem' }}>
        <Rich text={ex.statement} />
      </div>
      {ex.chart && ex.chart.type === 'barras' && <BarChart title={ex.chart.title ?? 'Gráfica'} labels={ex.chart.labels!} series={[{ label: ex.chart.yLabel ?? 'Frecuencia', values: ex.chart.values }]} yLabel={ex.chart.yLabel} height={240} horizontalLabels />}

      {(ex.kind === 'opcion-multiple' || ex.kind === 'verdadero-falso' || ex.kind === 'grafica' || ex.kind === 'identificar-error') && (
        <div className="options" role="radiogroup" aria-label="Opciones">
          {ex.options!.map((o, i) => {
            const st = showFeedback ? (o === ex.answer ? ' correct' : o === choice ? ' wrong' : '') : '';
            return (
              <button key={o} className={'option' + st} role="radio" aria-checked={choice === o} disabled={!!done} onClick={() => setChoice(o)}>
                <span className="letter">{String.fromCharCode(65 + i)}</span>
                <span style={{ flex: 1 }}><Rich text={o} /></span>
                {showFeedback && o === ex.answer && <Icon name="check" size={18} />}
              </button>
            );
          })}
        </div>
      )}
      {ex.kind === 'numerica' && (
        <div className="row" style={{ margin: '14px 0' }}>
          <label className="field" style={{ maxWidth: 260 }}>
            <span>Tu respuesta{ex.unit ? ` (${ex.unit})` : ''}</span>
            <input className="input" inputMode="decimal" value={num} disabled={!!done} onChange={(e) => setNum(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} placeholder="Usa coma o punto decimal" />
          </label>
          {showFeedback && <span className={done!.correct ? 'chip good' : 'chip bad'}>Respuesta correcta: {fmt(ex.answer as number, 6)}{ex.unit ? ' ' + ex.unit : ''}</span>}
        </div>
      )}
      {ex.kind === 'tabla' && (
        <div className="table-wrap" style={{ margin: '14px 0', maxWidth: 560 }}>
          <table className="data">
            <thead><tr>{ex.table!.headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {ex.table!.rows.map((r, ri) => (
                <tr key={ri}>
                  {r.map((c, ci) => {
                    const k = `${ri},${ci}`;
                    if (c !== null) return <td key={ci}>{typeof c === 'number' ? fmt(c, 4) : c}</td>;
                    const ans = ex.table!.answers[k];
                    const ok = showFeedback && Math.abs(Number((cells[k] ?? '').replace(',', '.')) - ans) <= ex.table!.tolerance;
                    return (
                      <td key={ci}>
                        <input className={'input small' + (showFeedback && !ok ? ' invalid' : '')} style={{ width: 90, textAlign: 'right' }} inputMode="decimal" aria-label={`Fila ${ri + 1}, ${ex.table!.headers[ci]}`} value={cells[k] ?? ''} disabled={!!done} onChange={(e) => setCells({ ...cells, [k]: e.target.value })} />
                        {showFeedback && !ok && <div className="faint" style={{ color: 'var(--good)' }}>{fmt(ans, 4)}</div>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {ex.kind === 'clasificar' && (
        <div style={{ margin: '14px 0' }}>
          <DragClassify items={ex.classify!.items} categories={ex.classify!.categories} checked={showFeedback} assignment={assign} onAssign={(i, c) => setAssign((a) => { const n = { ...a }; if (c) n[i] = c; else delete n[i]; return n; })} />
        </div>
      )}

      {hints > 0 && !showFeedback && (
        <div className="note tip"><Icon name="bulb" size={18} /><div>{ex.hints.slice(0, hints).map((h, i) => <div key={i}><b>Pista {i + 1}:</b> {h}</div>)}</div></div>
      )}

      <div className="row" style={{ marginTop: 6 }}>
        {!done && <button className="btn primary" disabled={!canSubmit} onClick={submit}>{mode === 'examen' ? 'Responder' : 'Comprobar'}</button>}
        {!done && mode === 'practica' && hints < ex.hints.length && <button className="btn" onClick={() => setHints(hints + 1)}><Icon name="bulb" size={16} /> Pista {hints + 1}/{ex.hints.length}</button>}
        {done && onNext && <button className="btn primary" onClick={onNext}>Siguiente <Icon name="chevronR" size={16} /></button>}
        {showFeedback && onNewVariant && <button className="btn" onClick={onNewVariant}><Icon name="shuffle" size={16} /> Nueva variante</button>}
        {showFeedback && <button className="btn ghost" onClick={toCard}><Icon name="note" size={16} /> A tarjetas</button>}
      </div>

      {showFeedback && (
        <div className={'feedback ' + (done!.correct ? 'ok' : 'ko')} role="status">
          <div className="row" style={{ marginBottom: 6 }}>
            <Icon name={done!.correct ? 'check' : 'x'} size={20} />
            <b>{done!.correct ? '¡Correcto!' : 'No es correcto'}</b>
          </div>
          {trap && <p style={{ margin: '0 0 8px' }}><b>Diagnóstico:</b> {trap.why}</p>}
          {errInfo && !done!.correct && (
            <p style={{ margin: '0 0 8px' }} className="muted">
              Error frecuente detectado: <b>{errInfo.name}</b>. {errInfo.remedy} <a href={href(`/academia/${errInfo.lesson}`)}>Repasar la lección</a>.
            </p>
          )}
          <div className="prose"><Rich text={ex.explanation} /></div>
          {ex.formulas.length > 0 && <div className="formula-box">{ex.formulas.map((f) => <div key={f}><Tex tex={f} display /></div>)}</div>}
          {ex.commonErrors.length > 0 && <p className="faint" style={{ margin: 0 }}>Errores frecuentes: {ex.commonErrors.join(' ')}</p>}
          {ex.lesson && <p className="faint" style={{ margin: '6px 0 0' }}><a href={href(`/academia/${ex.lesson}`)}>Ver la lección relacionada</a></p>}
        </div>
      )}
      {done && mode === 'examen' && <p className="faint">Respuesta registrada. La corrección detallada aparecerá al terminar el simulacro.</p>}
    </article>
  );
}
