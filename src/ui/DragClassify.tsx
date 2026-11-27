/**
 * Clasificación por arrastre con alternativa accesible: pulsar una ficha y luego una categoría
 * (táctil y teclado). Usa eventos de puntero, que funcionan con ratón, lápiz y dedo.
 */
import { useRef, useState } from 'react';

export interface ClassifyItem {
  label: string;
  category: string;
  why: string;
}

export function DragClassify({ items, categories, checked, onAssign, assignment }: { items: ClassifyItem[]; categories: string[]; checked: boolean; assignment: Record<number, string>; onAssign: (i: number, cat: string | null) => void }) {
  const [selected, setSelected] = useState<number | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const drag = useRef<{ i: number; el: HTMLElement; ghost: HTMLElement; dx: number; dy: number } | null>(null);

  const zoneAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest('[data-zone]') as HTMLElement | null;
    return el?.dataset.zone ?? null;
  };
  const onDown = (i: number) => (e: React.PointerEvent<HTMLElement>) => {
    if (checked) return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const ghost = el.cloneNode(true) as HTMLElement;
    Object.assign(ghost.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', pointerEvents: 'none', zIndex: '500', opacity: '0.92', boxShadow: 'var(--shadow-2)', transform: 'scale(1.04)', display: 'none' });
    document.body.appendChild(ghost);
    drag.current = { i, el, ghost, dx: e.clientX - r.left, dy: e.clientY - r.top };
    el.setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    d.ghost.style.display = '';
    d.ghost.style.left = e.clientX - d.dx + 'px';
    d.ghost.style.top = e.clientY - d.dy + 'px';
    setOver(zoneAt(e.clientX, e.clientY));
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const moved = d.ghost.style.display !== 'none';
    d.ghost.remove();
    drag.current = null;
    setOver(null);
    if (!moved) {
      setSelected((s) => (s === d.i ? null : d.i));
      return;
    }
    const z = zoneAt(e.clientX, e.clientY);
    if (z) onAssign(d.i, z === '__pool' ? null : z);
  };
  const token = (i: number) => {
    const it = items[i];
    const st = checked ? (assignment[i] === it.category ? ' ok' : ' ko') : '';
    return (
      <span key={i} className={'token' + (selected === i ? ' selected' : '') + st} role="button" tabIndex={0} aria-pressed={selected === i}
        aria-label={`${it.label}${assignment[i] ? ', asignada a ' + assignment[i] : ''}`}
        onPointerDown={onDown(i)} onPointerMove={onMove} onPointerUp={onUp} onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(selected === i ? null : i); } }}
        title={checked ? it.why : undefined}>
        {checked && (assignment[i] === it.category ? '✓ ' : '✗ ')}
        {it.label}
      </span>
    );
  };
  const placeSelected = (cat: string | null) => {
    if (selected === null || checked) return;
    onAssign(selected, cat);
    setSelected(null);
  };
  const pool = items.map((_, i) => i).filter((i) => !assignment[i]);
  return (
    <div className="stack">
      <div data-zone="__pool" className={'dropzone' + (over === '__pool' ? ' over' : '')} style={{ minHeight: 60 }} onClick={() => placeSelected(null)} aria-label="Fichas sin clasificar">
        <h5>Sin clasificar {selected !== null && '· pulsa una categoría para colocar la ficha seleccionada'}</h5>
        {pool.length ? pool.map(token) : <span className="faint">Todas las fichas están clasificadas.</span>}
      </div>
      <div className="dropzones">
        {categories.map((c) => (
          <div key={c} data-zone={c} className={'dropzone' + (over === c ? ' over' : '')} onClick={() => placeSelected(c)} role="group" aria-label={`Categoría ${c}`}
            tabIndex={selected !== null ? 0 : -1} onKeyDown={(e) => { if (e.key === 'Enter') placeSelected(c); }}>
            <h5>{c}</h5>
            {items.map((_, i) => i).filter((i) => assignment[i] === c).map(token)}
          </div>
        ))}
      </div>
    </div>
  );
}
