import { useEffect, useMemo, useState } from 'react';
import { FORMULAS, GLOSSARY, MODULES } from '../content';
import type { Formula } from '../content/formulas';
import { Tex } from '../ui/Tex';
import { PageHeader, Tabs, Seg } from '../ui/controls';
import { Icon } from '../ui/Icon';
import { useStore, toggleFavorite } from '../storage/store';
import { href, useRoute } from '../ui/router';
import { normalize } from '../core/pedagogy/tutor';

const SCOPE = { poblacional: 'Poblacional', muestral: 'Muestral', ambas: 'Población y muestra', probabilidad: 'Probabilidad' };
const DATA = { 'no-agrupados': 'Datos no agrupados', agrupados: 'Datos agrupados / tablas', ambos: 'Agrupados y no agrupados', 'no-aplica': '—' };
const EXACT = { exacta: 'Resultado exacto', aproximacion: 'Aproximación', convencion: 'Depende de la convención' };

export default function Formulas() {
  const route = useRoute();
  const [tab, setTab] = useState<'formulas' | 'glosario'>(route.query.get('tab') === 'glosario' ? 'glosario' : 'formulas');
  const [q, setQ] = useState(route.query.get('t') ?? '');
  const [mod, setMod] = useState(0);
  const [onlyFav, setOnlyFav] = useState(false);
  const [exact, setExact] = useState<'todas' | Formula['exactness']>('todas');
  const fav = useStore((s) => s.favorites.formulas);
  const focus = route.query.get('f');
  useEffect(() => {
    if (focus) setTimeout(() => document.getElementById('f-' + focus)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
  }, [focus]);
  const list = useMemo(() => FORMULAS.filter((f) => (!mod || f.module === mod) && (!onlyFav || fav.includes(f.id)) && (exact === 'todas' || f.exactness === exact) && (!q || normalize(f.name + ' ' + f.conditions + ' ' + f.tex).includes(normalize(q)))), [mod, onlyFav, fav, q, exact]);
  return (
    <>
      <PageHeader title="Formulario matemático" lead="Cada fórmula con sus símbolos, condiciones, ejemplo resuelto, errores habituales y enlace a la calculadora. Se distinguen fórmulas poblacionales y muestrales, datos agrupados y no agrupados, resultados exactos, aproximaciones y convenciones." actions={<button className="btn" onClick={() => window.print()}><Icon name="print" size={16} /> Imprimir / PDF</button>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'formulas', label: `Fórmulas (${FORMULAS.length})` }, { id: 'glosario', label: `Glosario (${GLOSSARY.length})` }]} />
      <div className="row no-print" style={{ marginBottom: 16 }}>
        <input className="input" style={{ maxWidth: 320 }} placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar en el formulario" />
        {tab === 'formulas' && (
          <>
            <select className="input" style={{ width: 'auto' }} value={mod} onChange={(e) => setMod(Number(e.target.value))} aria-label="Módulo"><option value={0}>Todos los módulos</option>{MODULES.map((m) => <option key={m.id} value={m.id}>{m.id}. {m.title}</option>)}</select>
            <Seg label="Exactitud" value={exact} onChange={setExact} options={[{ value: 'todas', label: 'Todas' }, { value: 'exacta', label: 'Exactas' }, { value: 'aproximacion', label: 'Aproximaciones' }, { value: 'convencion', label: 'Convenciones' }]} />
            <label className="check"><input type="checkbox" checked={onlyFav} onChange={(e) => setOnlyFav(e.target.checked)} /> Solo favoritas</label>
          </>
        )}
      </div>
      {tab === 'formulas' ? (
        <div className="stack">
          {list.map((f) => <FormulaCard key={f.id} f={f} fav={fav.includes(f.id)} highlight={focus === f.id} />)}
          {list.length === 0 && <div className="empty">Sin resultados.</div>}
        </div>
      ) : <Glossary q={q} />}
    </>
  );
}

function FormulaCard({ f, fav, highlight }: { f: Formula; fav: boolean; highlight: boolean }) {
  return (
    <article id={'f-' + f.id} className="card" style={highlight ? { borderColor: 'var(--accent)', boxShadow: '0 0 0 3px color-mix(in srgb, var(--accent) 25%, transparent)' } : undefined}>
      <div className="card-head">
        <h3>{f.name}</h3>
        <span className="chip accent">M{f.module}</span>
        <span className="chip">{SCOPE[f.scope]}</span>
        <span className="chip">{DATA[f.data]}</span>
        <span className={'chip ' + (f.exactness === 'exacta' ? 'good' : 'warn')}>{EXACT[f.exactness]}</span>
        {f.extension && <span className="chip ext">Ampliación</span>}
        <span className="grow" />
        <button className="btn ghost icon small no-print" aria-pressed={fav} aria-label={fav ? 'Quitar de favoritas' : 'Añadir a favoritas'} onClick={() => toggleFavorite('formulas', f.id)} style={{ color: fav ? 'var(--warn)' : undefined }}><Icon name="star" size={18} /></button>
      </div>
      <div className="formula-box"><Tex tex={f.tex} display /></div>
      <div className="grid two">
        <div>
          {f.symbols.length > 0 && <><h4>Símbolos</h4><div className="symbols">{f.symbols.map(([a, b]) => <span key={a} style={{ display: 'contents' }}><b>{a}</b><span>{b}</span></span>)}</div></>}
          <h4>Condiciones de aplicación</h4><p style={{ margin: 0 }}>{f.conditions}</p>
          {f.errors.length > 0 && <><h4>Errores habituales</h4><ul style={{ margin: 0, paddingLeft: 18 }}>{f.errors.map((e) => <li key={e}>{e}</li>)}</ul></>}
        </div>
        <div>
          <h4>Ejemplo resuelto</h4>
          <div className="example" style={{ margin: 0 }}><b>{f.example.statement}</b><ol>{f.example.steps.map((s) => <li key={s}>{s}</li>)}</ol><div className="result">{f.example.result}</div></div>
          {f.proof && <><h4>Demostración</h4><p style={{ margin: 0 }} className="muted">{f.proof}</p></>}
        </div>
      </div>
      <div className="row no-print" style={{ marginTop: 12 }}>
        {f.calculator && <a className="btn small primary" href={href(f.calculator)}><Icon name="calc" size={15} /> Abrir en la calculadora</a>}
        {f.lesson && <a className="btn small" href={href(`/academia/${f.lesson}`)}><Icon name="chart" size={15} /> Lección y visualización</a>}
      </div>
    </article>
  );
}

function Glossary({ q }: { q: string }) {
  const fav = useStore((s) => s.favorites.glossary);
  const list = GLOSSARY.filter((g) => !q || normalize(g.term + ' ' + g.def).includes(normalize(q)));
  return (
    <div className="card">
      <dl style={{ margin: 0 }}>
        {list.map((g) => (
          <div key={g.term} style={{ padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
            <dt style={{ fontWeight: 650, display: 'flex', gap: 8, alignItems: 'center' }}>{g.term}<button className="btn ghost icon small no-print" aria-pressed={fav.includes(g.term)} aria-label="Favorito" onClick={() => toggleFavorite('glossary', g.term)} style={{ color: fav.includes(g.term) ? 'var(--warn)' : undefined }}><Icon name="star" size={15} /></button></dt>
            <dd style={{ margin: '2px 0 0' }}>{g.def} {g.lesson && <a className="no-print" href={href(`/academia/${g.lesson}`)}>Ver lección</a>}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
