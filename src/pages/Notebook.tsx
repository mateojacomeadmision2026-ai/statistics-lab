import { useMemo, useState } from 'react';
import { useStore, setState, uid } from '../storage/store';
import type { Flashcard } from '../storage/store';
import { PageHeader, Tabs, Note, copyText, downloadText } from '../ui/controls';
import { Icon } from '../ui/Icon';
import { review, isDue, newCardState, dayKey } from '../core/pedagogy/srs';
import { Rich } from '../ui/Tex';
import { href, useRoute } from '../ui/router';
import { lessonById, LESSONS, FORMULAS, GLOSSARY } from '../content';

type Tab = 'apuntes' | 'tarjetas' | 'marcadores' | 'calendario';

export default function Notebook() {
  const route = useRoute();
  const [tab, setTab] = useState<Tab>((route.query.get('tab') as Tab) ?? 'apuntes');
  return (
    <>
      <PageHeader title="Cuaderno" lead="Tus apuntes, tarjetas de memoria con repaso espaciado (algoritmo SM-2 local), marcadores, favoritos y calendario de estudio. Todo se guarda en este dispositivo y puedes exportarlo a otras aplicaciones de notas." />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'apuntes', label: 'Apuntes' }, { id: 'tarjetas', label: 'Tarjetas de memoria' }, { id: 'marcadores', label: 'Marcadores y favoritos' }, { id: 'calendario', label: 'Calendario' }]} />
      {tab === 'apuntes' && <Notes initial={route.query.get('nota')} />}
      {tab === 'tarjetas' && <Cards />}
      {tab === 'marcadores' && <Bookmarks />}
      {tab === 'calendario' && <Calendar />}
    </>
  );
}

function notesToMarkdown(notes: ReturnType<typeof Object.values<import('../storage/store').Note>>) {
  return notes.map((n) => `# ${n.title || 'Sin título'}\n\n_${new Date(n.updated).toLocaleString('es')}${n.lessonId ? ` · Lección: ${lessonById(n.lessonId)?.title ?? n.lessonId}` : ''}_\n\n${n.body}\n`).join('\n---\n\n');
}

function Notes({ initial }: { initial: string | null }) {
  const notes = useStore((s) => s.notes);
  const list = Object.values(notes).sort((a, b) => b.updated - a.updated);
  const [cur, setCur] = useState<string | null>(initial ?? list[0]?.id ?? null);
  const [q, setQ] = useState('');
  const n = cur ? notes[cur] : undefined;
  const create = () => {
    const id = uid();
    setState((s) => ({ notes: { ...s.notes, [id]: { id, title: 'Nuevo apunte', body: '', created: Date.now(), updated: Date.now() } } }));
    setCur(id);
  };
  const update = (p: Partial<{ title: string; body: string }>) => cur && setState((s) => ({ notes: { ...s.notes, [cur]: { ...s.notes[cur], ...p, updated: Date.now() } } }));
  const filtered = list.filter((x) => !q || (x.title + x.body).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="split">
      <div className="card stack sticky">
        <div className="row"><button className="btn primary small" onClick={create}><Icon name="plus" size={15} /> Nuevo</button><button className="btn small" disabled={!list.length} onClick={() => downloadText('apuntes-statistics-lab.md', notesToMarkdown(list), 'text/markdown')}><Icon name="download" size={15} /> Exportar todo (.md)</button></div>
        <input className="input small" placeholder="Buscar en apuntes…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar en apuntes" />
        <div className="list">
          {filtered.map((x) => <button key={x.id} className="list-item" style={{ border: 0, background: x.id === cur ? 'var(--bg-sunken)' : 'none', textAlign: 'left', borderRadius: 8, cursor: 'pointer' }} onClick={() => setCur(x.id)}><span className="li-main"><span className="li-title">{x.title || 'Sin título'}</span><span className="li-sub" style={{ display: 'block' }}>{new Date(x.updated).toLocaleDateString('es')}{x.lessonId ? ' · lección' : ''}</span></span></button>)}
          {!filtered.length && <p className="faint">No hay apuntes. Escribe en cualquier lección o crea uno nuevo.</p>}
        </div>
      </div>
      <div className="card stack">
        {!n ? <div className="empty">Selecciona o crea un apunte.</div> : (
          <>
            <input className="input" style={{ fontSize: '1.2rem', fontWeight: 650 }} value={n.title} onChange={(e) => update({ title: e.target.value })} aria-label="Título" />
            {n.lessonId && <a href={href(`/academia/${n.lessonId}`)} className="faint">Lección: {lessonById(n.lessonId)?.title}</a>}
            <textarea className="input" style={{ minHeight: 300, fontFamily: 'var(--font)' }} value={n.body} onChange={(e) => update({ body: e.target.value })} aria-label="Contenido" placeholder="Admite **negrita**, fórmulas $\bar{x}$ y tablas | a | b |." />
            <details><summary style={{ cursor: 'pointer' }}>Vista previa</summary><div className="prose" style={{ marginTop: 8 }}><Rich text={n.body} /></div></details>
            <div className="row">
              <button className="btn small" onClick={() => copyText(`${n.title}\n\n${n.body}`)}><Icon name="copy" size={15} /> Copiar (para Notas, GoodNotes, Notion…)</button>
              <button className="btn small" onClick={() => downloadText(`${n.title || 'apunte'}.md`, notesToMarkdown([n]), 'text/markdown')}><Icon name="download" size={15} /> .md</button>
              <button className="btn small" onClick={() => downloadText(`${n.title || 'apunte'}.txt`, `${n.title}\n\n${n.body}`)}>.txt</button>
              <button className="btn small ghost danger" onClick={() => { if (confirm('¿Eliminar este apunte?')) { setState((s) => { const x = { ...s.notes }; delete x[n.id]; return { notes: x }; }); setCur(null); } }}><Icon name="trash" size={15} /> Eliminar</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Cards() {
  const cards = useStore((s) => s.flashcards);
  const all = Object.values(cards);
  const due = all.filter((c) => isDue(c)).sort((a, b) => a.due - b.due);
  const [show, setShow] = useState(false);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const cur = due[0];
  const grade = (q: 0 | 3 | 4 | 5) => {
    if (!cur) return;
    setState((s) => ({ flashcards: { ...s.flashcards, [cur.id]: review(s.flashcards[cur.id], q) } }));
    setShow(false);
  };
  const add = (f: string, b: string, lessonId?: string) => {
    const id = uid();
    setState((s) => ({ flashcards: { ...s.flashcards, [id]: { id, front: f, back: b, lessonId, ...newCardState(), created: Date.now() } as Flashcard } }));
  };
  const seedDeck = () => {
    for (const g of GLOSSARY.slice(0, 20)) add(`¿Qué es: ${g.term}?`, g.def, g.lesson);
    for (const f of FORMULAS.filter((x) => !x.extension).slice(0, 15)) add(`Fórmula: ${f.name}`, `$${f.tex}$\n\nCondiciones: ${f.conditions}`, f.lesson);
  };
  return (
    <div className="grid two">
      <div className="card stack">
        <div className="card-head"><h3>Repaso de hoy</h3><span className="grow" /><span className="chip accent">{due.length} pendientes</span><span className="chip">{all.length} en total</span></div>
        {!cur ? (
          <div className="empty">{all.length ? '¡No hay tarjetas pendientes hoy! Vuelve mañana.' : 'Aún no tienes tarjetas.'}{!all.length && <div style={{ marginTop: 10 }}><button className="btn primary" onClick={seedDeck}>Crear un mazo inicial (35 tarjetas)</button></div>}</div>
        ) : (
          <>
            <div className="card sunken" style={{ minHeight: 120 }}><div className="prose"><Rich text={cur.front} /></div></div>
            {show ? (
              <>
                <div className="card flat" style={{ minHeight: 100 }}><div className="prose"><Rich text={cur.back} /></div></div>
                <div className="row">
                  <button className="btn danger" onClick={() => grade(0)}>Olvidé</button>
                  <button className="btn" onClick={() => grade(3)}>Difícil</button>
                  <button className="btn" onClick={() => grade(4)}>Bien</button>
                  <button className="btn good" onClick={() => grade(5)}>Fácil</button>
                </div>
                <p className="faint" style={{ margin: 0 }}>Intervalo actual: {cur.interval} día(s) · repeticiones: {cur.reps} · facilidad: {cur.ef.toFixed(2)}. «Olvidé» la reprograma para mañana; las demás alargan el intervalo.</p>
              </>
            ) : <button className="btn primary" onClick={() => setShow(true)}>Mostrar respuesta</button>}
          </>
        )}
      </div>
      <div className="card stack">
        <h3 style={{ margin: 0 }}>Nueva tarjeta</h3>
        <label className="field"><span>Anverso (pregunta)</span><textarea className="input" style={{ fontFamily: 'var(--font)', minHeight: 70 }} value={front} onChange={(e) => setFront(e.target.value)} /></label>
        <label className="field"><span>Reverso (respuesta)</span><textarea className="input" style={{ fontFamily: 'var(--font)', minHeight: 70 }} value={back} onChange={(e) => setBack(e.target.value)} /></label>
        <div className="row"><button className="btn primary" disabled={!front.trim() || !back.trim()} onClick={() => { add(front, back); setFront(''); setBack(''); }}>Añadir</button><button className="btn" onClick={() => downloadText('tarjetas.csv', ['anverso;reverso', ...all.map((c) => `"${c.front.replace(/"/g, '""')}";"${c.back.replace(/"/g, '""')}"`)].join('\n'), 'text/csv')} disabled={!all.length}><Icon name="download" size={15} /> Exportar CSV</button></div>
        <p className="faint" style={{ margin: 0 }}>También puedes crear tarjetas desde las fórmulas de las lecciones y desde los ejercicios resueltos.</p>
        {all.length > 0 && (
          <details><summary style={{ cursor: 'pointer' }}>Todas las tarjetas ({all.length})</summary>
            <div className="list">{all.sort((a, b) => a.due - b.due).map((c) => <div key={c.id} className="list-item"><span className="li-main"><span className="li-title">{c.front.slice(0, 80)}</span><span className="li-sub" style={{ display: 'block' }}>Próximo repaso: {new Date(c.due).toLocaleDateString('es')}</span></span><button className="btn ghost small danger" aria-label="Eliminar tarjeta" onClick={() => setState((s) => { const x = { ...s.flashcards }; delete x[c.id]; return { flashcards: x }; })}><Icon name="trash" size={14} /></button></div>)}</div>
          </details>
        )}
      </div>
    </div>
  );
}

function Bookmarks() {
  const bm = useStore((s) => s.bookmarks);
  const fav = useStore((s) => s.favorites);
  return (
    <div className="grid three">
      <div className="card"><h3>Marcadores</h3>{bm.length ? <div className="list">{bm.map((b) => <a key={b.id} className="list-item" href={href(b.route)}><Icon name="bookmark" size={15} /><span className="li-main">{b.label}</span></a>)}</div> : <p className="faint">Añade marcadores desde las lecciones.</p>}</div>
      <div className="card"><h3>Lecciones favoritas</h3>{fav.lessons.length ? <div className="list">{fav.lessons.map((id) => <a key={id} className="list-item" href={href(`/academia/${id}`)}><Icon name="star" size={15} /><span className="li-main">{LESSONS.find((l) => l.id === id)?.title ?? id}</span></a>)}</div> : <p className="faint">Sin favoritas.</p>}</div>
      <div className="card"><h3>Fórmulas y términos favoritos</h3>{fav.formulas.length + fav.glossary.length ? <div className="list">{fav.formulas.map((id) => <a key={id} className="list-item" href={href(`/formulario?f=${id}`)}><Icon name="sigma" size={15} /><span className="li-main">{FORMULAS.find((f) => f.id === id)?.name ?? id}</span></a>)}{fav.glossary.map((t) => <a key={t} className="list-item" href={href(`/formulario?tab=glosario&t=${encodeURIComponent(t)}`)}><Icon name="book" size={15} /><span className="li-main">{t}</span></a>)}</div> : <p className="faint">Sin favoritos.</p>}</div>
    </div>
  );
}

function Calendar() {
  const cal = useStore((s) => s.calendar);
  const attempts = useStore((s) => s.progress.attempts);
  const goal = useStore((s) => s.settings.dailyGoal);
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [sel, setSel] = useState(dayKey());
  const [text, setText] = useState('');
  const activity = useMemo(() => { const m: Record<string, number> = {}; for (const a of attempts) m[dayKey(a.ts)] = (m[dayKey(a.ts)] ?? 0) + 1; return m; }, [attempts]);
  const first = (month.getDay() + 6) % 7; // lunes = 0
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: first + days }, (_, i) => (i < first ? null : i - first + 1));
  const keyOf = (d: number) => dayKey(new Date(month.getFullYear(), month.getMonth(), d).getTime());
  const items = cal[sel] ?? [];
  const setItems = (list: { text: string; done: boolean }[]) => setState((s) => ({ calendar: { ...s.calendar, [sel]: list } }));
  return (
    <div className="grid two">
      <div className="card">
        <div className="card-head">
          <button className="btn ghost icon small" aria-label="Mes anterior" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><Icon name="chevronL" size={16} /></button>
          <h3 style={{ textTransform: 'capitalize' }}>{month.toLocaleDateString('es', { month: 'long', year: 'numeric' })}</h3>
          <button className="btn ghost icon small" aria-label="Mes siguiente" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><Icon name="chevronR" size={16} /></button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, textAlign: 'center' }}>
          {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => <div key={d} className="faint" style={{ fontWeight: 600 }}>{d}</div>)}
          {cells.map((d, i) => {
            if (d === null) return <div key={i} />;
            const k = keyOf(d);
            const n = activity[k] ?? 0;
            const plans = cal[k]?.length ?? 0;
            return (
              <button key={i} className="btn small" style={{ minHeight: 46, flexDirection: 'column', gap: 0, padding: 2, borderColor: k === sel ? 'var(--accent)' : undefined, background: n ? `color-mix(in srgb, var(--good) ${Math.min(60, 12 + (n / goal) * 40)}%, var(--bg-elev))` : undefined }} onClick={() => setSel(k)} aria-label={`${d}: ${n} ejercicios${plans ? `, ${plans} tareas` : ''}`}>
                <span style={{ fontWeight: k === dayKey() ? 800 : 500 }}>{d}</span>
                <span className="faint" style={{ fontSize: '0.65rem' }}>{n ? `${n} ej.` : ''}{plans ? ' •' : ''}</span>
              </button>
            );
          })}
        </div>
        <p className="faint">El color indica los ejercicios resueltos ese día (objetivo diario: {goal}).</p>
      </div>
      <div className="card stack">
        <h3 style={{ margin: 0 }}>Plan del {new Date(sel + 'T12:00').toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
        <p className="faint" style={{ margin: 0 }}>Ejercicios resueltos: {activity[sel] ?? 0}</p>
        {items.map((it, i) => <label key={i} className="check"><input type="checkbox" checked={it.done} onChange={(e) => setItems(items.map((x, k) => (k === i ? { ...x, done: e.target.checked } : x)))} /><span style={{ textDecoration: it.done ? 'line-through' : undefined }}>{it.text}</span><button className="btn ghost icon small" aria-label="Eliminar tarea" onClick={() => setItems(items.filter((_, k) => k !== i))}>×</button></label>)}
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { setItems([...items, { text, done: false }]); setText(''); } }}>
          <input className="input small" style={{ flex: 1 }} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ej.: Lección de varianza + 10 ejercicios" aria-label="Nueva tarea" />
          <button className="btn small primary" type="submit">Añadir</button>
        </form>
        <Note kind="info">El calendario es local: no envía recordatorios ni se sincroniza con otros dispositivos.</Note>
      </div>
    </div>
  );
}
