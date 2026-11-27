/** Laboratorio de clasificación de variables (Módulo 1). */
import { useState } from 'react';
import { VARIABLES, TYPE_LABEL } from '../content/variables';
import { DragClassify } from '../ui/DragClassify';
import { createRng, randomSeed } from '../core/math/rng';
import { recordAttempt } from '../storage/store';
import { Note } from '../ui/controls';

export function ClassifierLab() {
  const [seed, setSeed] = useState('clasif');
  const items = createRng(seed).shuffle([...VARIABLES]).slice(0, 8).map((v) => ({ label: v.name, category: TYPE_LABEL[v.type], why: v.why + (v.dichotomous ? ' Además es dicotómica.' : '') }));
  const [assign, setAssign] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState(false);
  const correct = items.filter((it, i) => assign[i] === it.category).length;
  return (
    <div className="card sunken stack">
      <p className="muted" style={{ margin: 0 }}>Arrastra cada variable a su categoría. En pantallas táctiles también puedes pulsar una ficha y luego la categoría.</p>
      <DragClassify items={items} categories={Object.values(TYPE_LABEL)} checked={checked} assignment={assign} onAssign={(i, c) => setAssign((a) => { const n = { ...a }; if (c) n[i] = c; else delete n[i]; return n; })} />
      <div className="row">
        <button className="btn primary" disabled={checked || Object.keys(assign).length < items.length} onClick={() => {
          setChecked(true);
          items.forEach((it, i) => recordAttempt({ id: 'clasificador:' + it.label, topic: 'tipos-variables', module: 1, correct: assign[i] === it.category, timeMs: 0, errorTag: assign[i] === it.category ? undefined : 'clasificacion-variable', source: 'leccion', level: 1 }));
        }}>Comprobar</button>
        <button className="btn" onClick={() => { setSeed(randomSeed()); setAssign({}); setChecked(false); }}>Nuevas variables</button>
        {!checked && <span className="faint">{Object.keys(assign).length}/{items.length} clasificadas</span>}
      </div>
      {checked && (
        <>
          <Note kind={correct === items.length ? 'tip' : 'info'}>{correct} de {items.length} correctas.</Note>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {items.map((it, i) => <li key={i} style={{ marginBottom: 6 }}><b>{it.label}</b> → {it.category}. <span className="muted">{it.why}</span>{assign[i] !== it.category && <span style={{ color: 'var(--bad)' }}> (la clasificaste como {assign[i]})</span>}</li>)}
          </ul>
        </>
      )}
    </div>
  );
}
