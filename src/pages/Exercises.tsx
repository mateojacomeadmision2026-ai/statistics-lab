import { useMemo, useState } from 'react';
import { getBank, TEMPLATES, newVariant } from '../core/exercises/generators';
import { LEVEL_NAMES, MODULE_NAMES } from '../core/exercises/types';
import type { Exercise } from '../core/exercises/types';
import { ExerciseCard } from '../ui/ExerciseCard';
import { PageHeader, Note } from '../ui/controls';
import { useRoute } from '../ui/router';
import { useStore } from '../storage/store';
import { createRng, randomSeed } from '../core/math/rng';
import { recommendedLevel } from '../core/pedagogy/tutor';
import { Icon } from '../ui/Icon';

export default function Exercises() {
  const route = useRoute();
  const bank = getBank();
  const attempts = useStore((s) => s.progress.attempts);
  const [mod, setMod] = useState<number | 0>(Number(route.query.get('modulo') ?? 0));
  const [level, setLevel] = useState<number | 0>(0);
  const [topic, setTopic] = useState(route.query.get('tema') ?? '');
  const [tpl, setTpl] = useState(route.query.get('plantilla') ?? '');
  const [onlyFailed, setOnlyFailed] = useState(route.query.get('fallados') === '1');
  const [adaptive, setAdaptive] = useState(false);
  const [order, setOrder] = useState(() => randomSeed());
  const [i, setI] = useState(0);
  const [variant, setVariant] = useState<Exercise | null>(null);
  const failedIds = useMemo(() => {
    const last = new Map<string, boolean>();
    for (const a of attempts) last.set(a.id, a.correct);
    return new Set([...last.entries()].filter(([, ok]) => !ok).map(([id]) => id));
  }, [attempts]);
  const topics = [...new Set(bank.map((e) => e.topic))].sort();
  const pool = useMemo(() => {
    let p = bank.filter((e) => (!mod || e.module === mod) && (!topic || e.topic === topic) && (!tpl || e.template === tpl) && (!onlyFailed || failedIds.has(e.id)));
    if (adaptive) p = p.filter((e) => Math.abs(e.level - recommendedLevel(attempts, e.topic)) <= 1);
    else if (level) p = p.filter((e) => e.level === level);
    return createRng(order).shuffle([...p]);
  }, [bank, mod, level, topic, tpl, onlyFailed, failedIds, order, adaptive, attempts]);
  const ex = variant ?? pool[i % Math.max(1, pool.length)];
  const solved = new Set(attempts.filter((a) => a.correct).map((a) => a.id));
  const reset = () => { setI(0); setVariant(null); };
  return (
    <>
      <PageHeader title="Banco de ejercicios" lead={`${bank.length} ejercicios originales y verificados (generados por ${TEMPLATES.length} plantillas paramétricas cuyas soluciones calcula el motor matemático), más infinitas variantes nuevas. Los distractores corresponden a errores reales y el tutor los diagnostica.`} />
      <div className="split">
        <div className="card stack sticky">
          <label className="field"><span>Módulo</span><select className="input" value={mod} onChange={(e) => { setMod(Number(e.target.value)); reset(); }}><option value={0}>Todos</option>{Object.entries(MODULE_NAMES).map(([k, v]) => <option key={k} value={k}>{k}. {v}</option>)}</select></label>
          <label className="field"><span>Nivel</span><select className="input" value={level} disabled={adaptive} onChange={(e) => { setLevel(Number(e.target.value)); reset(); }}><option value={0}>Todos</option>{Object.entries(LEVEL_NAMES).map(([k, v]) => <option key={k} value={k}>{k}. {v}</option>)}</select></label>
          <label className="field"><span>Tema</span><select className="input" value={topic} onChange={(e) => { setTopic(e.target.value); reset(); }}><option value="">Todos</option>{topics.map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
          <label className="field"><span>Plantilla</span><select className="input" value={tpl} onChange={(e) => { setTpl(e.target.value); reset(); }}><option value="">Todas</option>{TEMPLATES.filter((t) => !mod || t.module === mod).map((t) => <option key={t.id} value={t.id}>{t.id}</option>)}</select></label>
          <label className="check"><input type="checkbox" checked={adaptive} onChange={(e) => { setAdaptive(e.target.checked); reset(); }} /> Dificultad adaptativa (según tus aciertos)</label>
          <label className="check"><input type="checkbox" checked={onlyFailed} onChange={(e) => { setOnlyFailed(e.target.checked); reset(); }} /> Solo los que fallé ({failedIds.size})</label>
          <div className="faint">{pool.length} ejercicios en la selección · {pool.filter((e) => solved.has(e.id)).length} ya resueltos correctamente</div>
          <button className="btn" onClick={() => { setOrder(randomSeed()); reset(); }}><Icon name="shuffle" size={15} /> Mezclar</button>
        </div>
        <div className="stack">
          {!ex ? <Note kind="info">No hay ejercicios con esos filtros.</Note> : (
            <>
              <div className="row"><span className="faint">Ejercicio {variant ? 'variante nueva' : `${(i % pool.length) + 1} de ${pool.length}`}</span><span style={{ flex: 1 }} /><button className="btn small" disabled={i === 0 || !!variant} onClick={() => setI(i - 1)}><Icon name="chevronL" size={15} /> Anterior</button><button className="btn small" onClick={() => { setVariant(null); setI(i + 1); }}>Saltar <Icon name="chevronR" size={15} /></button></div>
              <ExerciseCard ex={ex} onNext={() => { setVariant(null); setI(i + 1); }} onNewVariant={() => setVariant(newVariant(ex.template))} />
            </>
          )}
        </div>
      </div>
    </>
  );
}
