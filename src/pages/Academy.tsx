import { Fragment, useEffect, useMemo, useState } from 'react';
import { MODULES, lessonById, nextLesson, prevLesson, FORMULAS } from '../content';
import type { Block, Lesson } from '../content/types';
import { useRoute, href } from '../ui/router';
import { Rich, Tex, Inline } from '../ui/Tex';
import { Icon } from '../ui/Icon';
import { Note, PageHeader, Progress, copyText, downloadText, toast } from '../ui/controls';
import { Widget } from '../widgets';
import { useStore, markLessonVisited, toggleLessonCompleted, toggleBookmark, toggleFavorite, setState, uid } from '../storage/store';
import { ExerciseCard } from '../ui/ExerciseCard';
import { TEMPLATES, generate } from '../core/exercises/generators';
import { randomSeed } from '../core/math/rng';
import { newCardState } from '../core/pedagogy/srs';

export default function Academy() {
  const route = useRoute();
  const id = route.segments[1];
  const lesson = id ? lessonById(id) : undefined;
  if (id && !lesson) return <Note kind="warning">No existe la lección «{id}». <a href={href('/academia')}>Volver a la Academia</a>.</Note>;
  return lesson ? <LessonView lesson={lesson} /> : <AcademyIndex />;
}

function AcademyIndex() {
  const done = useStore((s) => s.progress.lessonsCompleted);
  const showExt = useStore((s) => s.settings.showExtensions);
  return (
    <>
      <PageHeader title="Academia" lead="Los seis bloques del temario, organizados en módulos y lecciones con teoría, ejemplos resueltos, visualizaciones interactivas y práctica. Las ampliaciones pedagógicas (fuera del temario original) están marcadas." />
      <div className="grid two">
        {MODULES.map((m) => {
          const req = m.lessons.filter((l) => !l.extension);
          const doneReq = req.filter((l) => done[l.id]).length;
          return (
            <section key={m.id} className="card module-card">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="module-num">Módulo {m.id}</span>
                <span className="faint">{doneReq}/{req.length} lecciones obligatorias</span>
              </div>
              <h3 style={{ margin: 0, fontSize: '1.3rem' }}><Icon name={m.icon} size={20} /> {m.title}</h3>
              <p className="muted" style={{ margin: 0 }}>{m.description}</p>
              <Progress value={doneReq / req.length} label={`Progreso del módulo ${m.id}`} />
              <div className="list">
                {m.lessons.filter((l) => showExt || !l.extension).map((l) => (
                  <a key={l.id} className="list-item" href={href(`/academia/${l.id}`)}>
                    <Icon name={done[l.id] ? 'check' : 'book'} size={17} />
                    <span className="li-main"><span className="li-title">{l.title}</span><span className="li-sub" style={{ display: 'block' }}>{l.summary}</span></span>
                    {l.extension && <span className="chip ext">Ampliación</span>}
                  </a>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

function LessonView({ lesson }: { lesson: Lesson }) {
  const mod = MODULES.find((m) => m.id === lesson.module)!;
  const done = useStore((s) => !!s.progress.lessonsCompleted[lesson.id]);
  const bookmarked = useStore((s) => s.bookmarks.some((b) => b.route === `/academia/${lesson.id}`));
  const fav = useStore((s) => s.favorites.lessons.includes(lesson.id));
  const doneMap = useStore((s) => s.progress.lessonsCompleted);
  useEffect(() => markLessonVisited(lesson.id), [lesson.id]);
  const next = nextLesson(lesson.id);
  const prev = prevLesson(lesson.id);
  const exportMd = () => lessonToMarkdown(lesson);
  return (
    <div className="lesson-layout">
      <article className="prose" style={{ maxWidth: 'none' }}>
        <div className="row" style={{ gap: 6, marginBottom: 6 }}>
          <a href={href('/academia')} className="faint">Academia</a><span className="faint">›</span>
          <span className="faint">Módulo {mod.id}: {mod.title}</span>
          {lesson.extension && <span className="chip ext">Ampliación pedagógica</span>}
        </div>
        <h2 className="page-title">{lesson.title}</h2>
        <p className="lead">{lesson.summary}</p>
        <div className="row no-print" style={{ marginBottom: 18 }}>
          <button className={'btn' + (done ? ' good' : ' primary')} onClick={() => toggleLessonCompleted(lesson.id)} aria-pressed={done}><Icon name="check" size={16} /> {done ? 'Completada' : 'Marcar como completada'}</button>
          <button className="btn" onClick={() => toggleBookmark(`/academia/${lesson.id}`, lesson.title)} aria-pressed={bookmarked}><Icon name="bookmark" size={16} /> {bookmarked ? 'Marcada' : 'Marcador'}</button>
          <button className="btn" onClick={() => toggleFavorite('lessons', lesson.id)} aria-pressed={fav}><Icon name="star" size={16} /> {fav ? 'Favorita' : 'Favorita'}</button>
          <button className="btn ghost" onClick={() => copyText(exportMd())}><Icon name="copy" size={16} /> Copiar texto</button>
          <button className="btn ghost" onClick={() => downloadText(`${lesson.id}.md`, exportMd(), 'text/markdown')}><Icon name="download" size={16} /> Markdown</button>
          <button className="btn ghost" onClick={() => window.print()}><Icon name="print" size={16} /> Imprimir</button>
        </div>
        <div className="card flat" style={{ marginBottom: 18 }}>
          <h4 style={{ marginTop: 0 }}>Objetivos</h4>
          <ul style={{ margin: 0, paddingLeft: 20 }}>{lesson.objectives.map((o) => <li key={o}>{o}</li>)}</ul>
        </div>
        {lesson.blocks.map((b, i) => <BlockView key={i} b={b} lesson={lesson} />)}
        <LessonNotes lesson={lesson} />
        <nav className="row no-print" style={{ justifyContent: 'space-between', marginTop: 28 }} aria-label="Navegación entre lecciones">
          {prev ? <a className="btn" href={href(`/academia/${prev.id}`)}><Icon name="chevronL" size={16} /> {prev.title}</a> : <span />}
          {next ? <a className="btn primary" href={href(`/academia/${next.id}`)}>{next.title} <Icon name="chevronR" size={16} /></a> : <a className="btn primary" href={href('/simulacros')}>Hacer un simulacro</a>}
        </nav>
      </article>
      <aside className="lesson-toc no-print" aria-label="Lecciones del módulo">
        <div className="faint" style={{ fontWeight: 600, padding: '0 10px 6px' }}>Módulo {mod.id}</div>
        {mod.lessons.map((l) => (
          <a key={l.id} href={href(`/academia/${l.id}`)} aria-current={l.id === lesson.id ? 'page' : undefined}>
            {doneMap[l.id] ? '✓ ' : ''}{l.title}{l.extension ? ' ⁺' : ''}
          </a>
        ))}
        <div className="faint" style={{ padding: '10px', fontSize: '0.78rem' }}>⁺ Ampliación pedagógica</div>
        {lesson.formulas && (
          <div style={{ marginTop: 10 }}>
            <div className="faint" style={{ fontWeight: 600, padding: '0 10px 6px' }}>Fórmulas</div>
            {lesson.formulas.map((f) => { const fo = FORMULAS.find((x) => x.id === f); return fo ? <a key={f} href={href(`/formulario?f=${f}`)}>{fo.name}</a> : null; })}
          </div>
        )}
      </aside>
    </div>
  );
}

function BlockView({ b, lesson }: { b: Block; lesson: Lesson }) {
  switch (b.t) {
    case 'p': return <p><Inline text={b.text} /></p>;
    case 'h': return <h3 style={{ marginTop: 26 }}>{b.text}</h3>;
    case 'list': {
      const L = b.ordered ? 'ol' : 'ul';
      return <L style={{ paddingLeft: 22 }}>{b.items.map((it, i) => <li key={i} style={{ marginBottom: 6 }}><Inline text={it} /></li>)}</L>;
    }
    case 'formula': return <FormulaBlock b={b} lesson={lesson} />;
    case 'example':
      return (
        <div className="example">
          <h5>Ejemplo: {b.title}</h5>
          <ol>{b.steps.map((s, i) => <li key={i}><Inline text={s} /></li>)}</ol>
          {b.result && <div className="result"><Inline text={b.result} /></div>}
        </div>
      );
    case 'note': return <Note kind={b.kind}>{b.text}</Note>;
    case 'table':
      return (
        <div className="table-wrap" style={{ margin: '14px 0' }}>
          <table className="data">
            {b.caption && <caption className="faint" style={{ captionSide: 'bottom', padding: 8, textAlign: 'left' }}>{b.caption}</caption>}
            <thead><tr>{b.headers.map((h) => <th key={h} className="left">{h}</th>)}</tr></thead>
            <tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="left"><Inline text={c} /></td>)}</tr>)}</tbody>
          </table>
        </div>
      );
    case 'widget': return <div style={{ margin: '18px 0' }} className="no-print"><Widget id={b.id} props={b.props} /></div>;
    case 'practice': return <PracticeBlock templates={b.templates} />;
  }
}

function FormulaBlock({ b, lesson }: { b: Extract<Block, { t: 'formula' }>; lesson: Lesson }) {
  const addCard = () => {
    const id = uid();
    setState((s) => ({ flashcards: { ...s.flashcards, [id]: { id, front: `¿Cuál es la fórmula de: ${b.label ?? 'esta expresión'}?`, back: `$${b.tex}$` + (b.symbols ? '\n\n' + b.symbols.map(([k, v]) => `${k}: ${v}`).join('\n') : ''), lessonId: lesson.id, ...newCardState(), created: Date.now() } } }));
    toast('Tarjeta de repaso creada');
  };
  return (
    <div className="formula-box">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        {b.label && <div className="f-label">{b.label}</div>}
        <div className="row no-print" style={{ gap: 2 }}>
          {b.formulaId && <a className="btn ghost small" href={href(`/formulario?f=${b.formulaId}`)}>Formulario</a>}
          <button className="btn ghost small" onClick={addCard} title="Crear tarjeta de repaso">+ Tarjeta</button>
        </div>
      </div>
      <Tex tex={b.tex} display />
      {b.symbols && <div className="symbols">{b.symbols.map(([k, v]) => <Fragment key={k}><b>{k}</b><span>{v}</span></Fragment>)}</div>}
    </div>
  );
}

function PracticeBlock({ templates }: { templates: string[] }) {
  const [k, setK] = useState(0);
  const [seed, setSeed] = useState(() => randomSeed());
  const tpls = templates.map((t) => TEMPLATES.find((x) => x.id === t)).filter(Boolean) as typeof TEMPLATES;
  const ex = useMemo(() => (tpls.length ? generate(tpls[k % tpls.length], seed, Math.floor(Math.random() * tpls[k % tpls.length].count)) : null), [k, seed, tpls]);
  if (!ex) return null;
  return (
    <section className="section no-print" aria-label="Práctica rápida">
      <h3><Icon name="list" size={18} /> Práctica rápida</h3>
      <ExerciseCard ex={ex} source="leccion" onNext={() => { setK(k + 1); setSeed(randomSeed()); }} onNewVariant={() => setSeed(randomSeed())} compact />
    </section>
  );
}

function LessonNotes({ lesson }: { lesson: Lesson }) {
  const note = useStore((s) => Object.values(s.notes).find((n) => n.lessonId === lesson.id));
  const [text, setText] = useState(note?.body ?? '');
  useEffect(() => setText(note?.body ?? ''), [lesson.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = (body: string) => {
    setText(body);
    setState((s) => {
      const existing = Object.values(s.notes).find((n) => n.lessonId === lesson.id);
      const id = existing?.id ?? uid();
      return { notes: { ...s.notes, [id]: { id, lessonId: lesson.id, title: `Apuntes: ${lesson.title}`, body, created: existing?.created ?? Date.now(), updated: Date.now() } } };
    });
  };
  return (
    <section className="section card no-print">
      <h3><Icon name="note" size={18} /> Mis apuntes de esta lección</h3>
      <textarea className="input" style={{ fontFamily: 'var(--font)', minHeight: 110 }} value={text} onChange={(e) => save(e.target.value)} placeholder="Escribe aquí tus apuntes; se guardan automáticamente en este dispositivo." aria-label="Apuntes de la lección" />
      <p className="faint" style={{ margin: '6px 0 0' }}>Puedes verlos y exportarlos todos desde el <a href={href('/cuaderno')}>Cuaderno</a>.</p>
    </section>
  );
}

export function lessonToMarkdown(l: Lesson): string {
  const out: string[] = [`# ${l.title}`, '', l.summary, '', '## Objetivos', ...l.objectives.map((o) => `- ${o}`), ''];
  for (const b of l.blocks) {
    if (b.t === 'p') out.push(b.text, '');
    if (b.t === 'h') out.push(`## ${b.text}`, '');
    if (b.t === 'list') out.push(...b.items.map((it, i) => (b.ordered ? `${i + 1}. ` : '- ') + it), '');
    if (b.t === 'formula') out.push(b.label ? `**${b.label}**` : '', '', `$$${b.tex}$$`, '', ...(b.symbols ?? []).map(([k, v]) => `- ${k}: ${v}`), '');
    if (b.t === 'example') out.push(`**Ejemplo: ${b.title}**`, ...b.steps.map((s, i) => `${i + 1}. ${s}`), b.result ? `→ ${b.result}` : '', '');
    if (b.t === 'note') out.push(`> ${b.text}`, '');
    if (b.t === 'table') out.push(`| ${b.headers.join(' | ')} |`, `|${b.headers.map(() => '---').join('|')}|`, ...b.rows.map((r) => `| ${r.join(' | ')} |`), '');
  }
  out.push('', '_Fuente: Statistics Lab (contenido educativo original)._');
  return out.join('\n');
}

export { Rich };
