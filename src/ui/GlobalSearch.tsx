/** Buscador global (⌘/Ctrl + K): lecciones, fórmulas, glosario, secciones, ejercicios y apuntes. */
import { useEffect, useMemo, useState } from 'react';
import { Modal } from './controls';
import { LESSONS, FORMULAS, GLOSSARY } from '../content';
import { NAV } from './nav';
import { normalize } from '../core/pedagogy/tutor';
import { href, navigate } from './router';
import { useStore } from '../storage/store';
import { TEMPLATES } from '../core/exercises/generators';
import { EXPERIMENTS } from '../pages/lab/experiments-meta';

interface Hit {
  kind: string;
  title: string;
  sub?: string;
  route: string;
}

export function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const notes = useStore((s) => s.notes);
  const index = useMemo<Hit[]>(
    () => [
      ...NAV.map((n) => ({ kind: 'Sección', title: n.label, route: n.path })),
      ...LESSONS.map((l) => ({ kind: 'Lección', title: l.title, sub: l.summary, route: `/academia/${l.id}` })),
      ...FORMULAS.map((f) => ({ kind: 'Fórmula', title: f.name, sub: f.conditions, route: `/formulario?f=${f.id}` })),
      ...GLOSSARY.map((g) => ({ kind: 'Glosario', title: g.term, sub: g.def, route: `/formulario?tab=glosario&t=${encodeURIComponent(g.term)}` })),
      ...EXPERIMENTS.map((e) => ({ kind: 'Experimento', title: e.title, sub: e.question, route: `/laboratorio/${e.id}` })),
      ...TEMPLATES.map((t) => ({ kind: 'Práctica', title: t.id.replace(/-/g, ' '), sub: `Módulo ${t.module} · ${t.count} ejercicios`, route: `/ejercicios?plantilla=${t.id}` })),
      ...Object.values(notes).map((n) => ({ kind: 'Apunte', title: n.title || 'Sin título', sub: n.body.slice(0, 80), route: `/cuaderno?nota=${n.id}` })),
    ],
    [notes],
  );
  const hits = useMemo(() => {
    const nq = normalize(q);
    if (!nq) return index.filter((h) => h.kind === 'Sección');
    const terms = nq.split(' ');
    return index
      .map((h) => {
        const t = normalize(h.title);
        const s = normalize(h.sub ?? '');
        let score = 0;
        for (const term of terms) {
          if (t.startsWith(term)) score += 5;
          else if (t.includes(term)) score += 3;
          else if (s.includes(term)) score += 1;
          else return { h, score: 0 };
        }
        return { h, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 30)
      .map((x) => x.h);
  }, [q, index]);
  useEffect(() => setSel(0), [q]);
  useEffect(() => {
    if (open) setQ('');
  }, [open]);
  return (
    <Modal open={open} onClose={onClose} label="Buscador global">
      <input
        className="search-input"
        placeholder="Buscar lecciones, fórmulas, conceptos, experimentos…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Buscar"
        role="combobox"
        aria-expanded="true"
        aria-controls="search-results"
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(hits.length - 1, s + 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
          if (e.key === 'Enter' && hits[sel]) { navigate(hits[sel].route); onClose(); }
        }}
      />
      <div className="search-results" id="search-results" role="listbox">
        {hits.length === 0 && <div className="empty">Sin resultados para «{q}».</div>}
        {hits.map((h, i) => (
          <a key={h.kind + h.route + i} href={href(h.route)} role="option" aria-selected={i === sel} onClick={onClose}>
            <span className="kind">{h.kind}</span>
            <span>
              <span style={{ fontWeight: 560 }}>{h.title}</span>
              {h.sub && <span className="faint" style={{ display: 'block' }}>{h.sub.slice(0, 110)}</span>}
            </span>
          </a>
        ))}
      </div>
    </Modal>
  );
}
