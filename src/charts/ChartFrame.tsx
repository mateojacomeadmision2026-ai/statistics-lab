/**
 * Marco común de todas las gráficas: medición responsiva, barra de herramientas, zoom y
 * desplazamiento (rueda + Ctrl, botones, pellizco táctil, arrastre), información emergente,
 * leyenda interactiva, cuadrícula configurable, alternativa tabular, exportación PNG/SVG/CSV,
 * impresión y pantalla completa.
 */
import { ReactNode, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '../ui/Icon';
import { downloadBlob, downloadText } from '../ui/controls';
import { toCSV } from '../core/math/parse';

export interface Margin {
  l: number;
  r: number;
  t: number;
  b: number;
}

export interface ChartCtx {
  width: number;
  height: number;
  m: Margin;
  iw: number; // ancho interior
  ih: number; // alto interior
  xDomain: [number, number] | null; // dominio con zoom (si la gráfica es numérica)
  grid: boolean;
  hidden: Set<string>;
  tip: (content: ReactNode | null, x?: number, y?: number) => void;
  svgRef: React.RefObject<SVGSVGElement | null>;
  clipId: string;
}

export interface LegendItem {
  id: string;
  label: string;
  color: string;
  dash?: string;
}

export interface ChartFrameProps {
  title: string;
  description: string; // descripción textual accesible
  table?: { headers: string[]; rows: (string | number)[][] };
  height?: number;
  margin?: Partial<Margin>;
  numericX?: [number, number]; // habilita zoom horizontal
  legend?: LegendItem[];
  children: (ctx: ChartCtx) => ReactNode;
  extraTools?: ReactNode;
  filename?: string;
  footer?: ReactNode;
}

export function ChartFrame({ title, description, table, height = 300, margin, numericX, legend, children, extraTools, filename, footer }: ChartFrameProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(640);
  const [grid, setGrid] = useState(true);
  const [showTable, setShowTable] = useState(false);
  const [fs, setFs] = useState(false);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [tipState, setTipState] = useState<{ c: ReactNode; x: number; y: number } | null>(null);
  const [view, setView] = useState<[number, number] | null>(null);
  const m: Margin = { l: 52, r: 18, t: 14, b: 40, ...margin };
  const clipId = 'clip' + useId().replace(/[^a-zA-Z0-9]/g, '');

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(260, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Reinicia el zoom si cambia el dominio base (datos nuevos).
  const baseKey = numericX ? numericX.join(',') : '';
  useEffect(() => setView(null), [baseKey]);

  const h = fs ? Math.max(height, (typeof window !== 'undefined' ? window.innerHeight : 600) - 160) : height;
  const iw = width - m.l - m.r;
  const ih = h - m.t - m.b;
  const xDomain = numericX ? view ?? numericX : null;

  const zoom = useCallback(
    (factor: number, centerFrac = 0.5) => {
      if (!numericX) return;
      const [a, b] = view ?? numericX;
      const c = a + (b - a) * centerFrac;
      const span = (b - a) * factor;
      const baseSpan = numericX[1] - numericX[0];
      if (span > baseSpan * 1.0001) return setView(null);
      if (span < baseSpan / 200) return;
      setView([c - span * centerFrac, c + span * (1 - centerFrac)]);
    },
    [numericX, view],
  );
  const pan = useCallback(
    (dxFrac: number) => {
      if (!numericX || !view) return;
      const span = view[1] - view[0];
      let a = view[0] - dxFrac * span;
      const pad = (numericX[1] - numericX[0]) * 0.5;
      a = Math.max(numericX[0] - pad, Math.min(numericX[1] + pad - span, a));
      setView([a, a + span]);
    },
    [numericX, view],
  );

  // Gestos: rueda con Ctrl/⌘ (o trackpad pellizco), arrastre para desplazar, pellizco táctil.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !numericX) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const r = svg.getBoundingClientRect();
      const frac = Math.min(1, Math.max(0, (e.clientX - r.left - m.l) / iw));
      zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, frac);
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [numericX, zoom, iw, m.l]);

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (!numericX || (e.target as Element).closest('.draggable')) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    if (pointers.current.size === 2) {
      const [p, q] = [...pointers.current.values()];
      pinch.current = { d: Math.hypot(p.x - q.x, p.y - q.y) };
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev || !numericX) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [p, q] = [...pointers.current.values()];
      const d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d > 0 && Math.abs(d - pinch.current.d) > 4) {
        const r = svgRef.current!.getBoundingClientRect();
        zoom(pinch.current.d / d, Math.min(1, Math.max(0, ((p.x + q.x) / 2 - r.left - m.l) / iw)));
        pinch.current.d = d;
      }
    } else if (view && pointers.current.size === 1) pan((e.clientX - prev.x) / iw);
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };

  const tip = useCallback((c: ReactNode | null, x = 0, y = 0) => setTipState(c ? { c, x, y } : null), []);

  useEffect(() => {
    if (!fs) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setFs(false);
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [fs]);

  const base = (filename ?? title).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'grafica';

  const ctx: ChartCtx = { width, height: h, m, iw, ih, xDomain, grid, hidden, tip, svgRef, clipId };

  return (
    <figure className={'chart-frame' + (fs ? ' fs' : '')} style={{ margin: 0 }} aria-label={title}>
      <div className="chart-toolbar">
        <span className="title">{title}</span>
        {extraTools}
        {numericX && (
          <>
            <button className="btn ghost icon small" onClick={() => zoom(1 / 1.4)} aria-label="Acercar" title="Acercar (o Ctrl + rueda, o pellizcar)"><Icon name="zoomIn" size={17} /></button>
            <button className="btn ghost icon small" onClick={() => zoom(1.4)} aria-label="Alejar" title="Alejar"><Icon name="zoomOut" size={17} /></button>
            {view && <button className="btn ghost small" onClick={() => setView(null)} title="Restablecer vista">Restablecer</button>}
          </>
        )}
        <button className="btn ghost icon small" aria-pressed={grid} onClick={() => setGrid(!grid)} aria-label="Mostrar u ocultar cuadrícula" title="Cuadrícula"><Icon name="grid" size={17} /></button>
        {table && <button className="btn ghost icon small" aria-pressed={showTable} onClick={() => setShowTable(!showTable)} aria-label="Ver datos en tabla" title="Ver como tabla"><Icon name="table" size={17} /></button>}
        <ExportMenu svgRef={svgRef} base={base} table={table} title={title} />
        <button className="btn ghost icon small" onClick={() => setFs(!fs)} aria-label={fs ? 'Salir de pantalla completa' : 'Pantalla completa'} title="Pantalla completa"><Icon name={fs ? 'shrink' : 'expand'} size={17} /></button>
      </div>
      {legend && legend.length > 1 && (
        <div className="legend" role="group" aria-label="Leyenda (pulsa para mostrar u ocultar)">
          {legend.map((l) => (
            <button key={l.id} aria-pressed={!hidden.has(l.id)} onClick={() => setHidden((s) => { const n = new Set(s); if (n.has(l.id)) n.delete(l.id); else n.add(l.id); return n; })}>
              <svg width="18" height="10" aria-hidden><line x1="1" x2="17" y1="5" y2="5" stroke={l.color} strokeWidth="4" strokeDasharray={l.dash} /></svg>
              {l.label}
            </button>
          ))}
        </div>
      )}
      <div className="chart-svg-wrap" ref={wrapRef} onMouseLeave={() => setTipState(null)}>
        <svg ref={svgRef} viewBox={`0 0 ${width} ${h}`} width={width} height={h} role="img" aria-label={`${title}. ${description}`} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} style={{ touchAction: numericX && view ? 'none' : 'pan-y' }}>
          <defs>
            <clipPath id={clipId}>
              <rect x={m.l} y={m.t - 4} width={iw} height={ih + 8} />
            </clipPath>
          </defs>
          {children(ctx)}
        </svg>
        {tipState && (
          <div className="chart-tooltip" style={{ left: Math.min(width - 160, Math.max(0, tipState.x + 12)), top: Math.max(0, tipState.y - 10) }}>
            {tipState.c}
          </div>
        )}
      </div>
      <figcaption className="chart-desc">{description}</figcaption>
      {footer}
      {showTable && table && (
        <div className="table-wrap" style={{ marginTop: 8, maxHeight: 300, overflow: 'auto' }}>
          <table className="data">
            <caption className="sr-only">Datos de: {title}</caption>
            <thead><tr>{table.headers.map((hd) => <th key={hd}>{hd}</th>)}</tr></thead>
            <tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{typeof c === 'number' ? String(Math.round(c * 1e6) / 1e6).replace('.', ',') : c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
    </figure>
  );
}

const STYLE_PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'opacity', 'fill-opacity', 'stroke-opacity', 'font-size', 'font-family', 'font-weight', 'text-anchor', 'dominant-baseline'];

/** Copia las propiedades calculadas (que dependen de variables CSS) para que el SVG exportado sea autónomo. */
function serializeSvg(svg: SVGSVGElement): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const src = svg.querySelectorAll('*');
  const dst = clone.querySelectorAll('*');
  src.forEach((el, i) => {
    const cs = getComputedStyle(el);
    const d = dst[i] as SVGElement;
    for (const p of STYLE_PROPS) {
      const v = cs.getPropertyValue(p);
      if (v) d.style.setProperty(p, v);
    }
  });
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const bg = getComputedStyle(document.body).backgroundColor;
  const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  rect.setAttribute('width', '100%');
  rect.setAttribute('height', '100%');
  rect.setAttribute('fill', getComputedStyle(svg.closest('.chart-frame') ?? document.body).backgroundColor || bg);
  clone.insertBefore(rect, clone.firstChild);
  return new XMLSerializer().serializeToString(clone);
}

function ExportMenu({ svgRef, base, table, title }: { svgRef: React.RefObject<SVGSVGElement | null>; base: string; table?: { headers: string[]; rows: (string | number)[][] }; title: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const f = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', f);
    return () => document.removeEventListener('mousedown', f);
  }, [open]);
  const svg = () => (svgRef.current ? serializeSvg(svgRef.current) : '');
  const png = () => {
    const s = svgRef.current;
    if (!s) return;
    const w = s.viewBox.baseVal.width, h = s.viewBox.baseVal.height;
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg()], { type: 'image/svg+xml' }));
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = w * 2;
      c.height = h * 2;
      const g = c.getContext('2d')!;
      g.scale(2, 2);
      g.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      c.toBlob((b) => b && downloadBlob(base + '.png', b), 'image/png');
    };
    img.src = url;
  };
  const print = () => {
    const w = window.open('', '_blank');
    if (!w) return window.print();
    w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${title}</title><style>body{font-family:system-ui;margin:24px}svg{max-width:100%;height:auto}</style></head><body><h2>${title}</h2>${svg()}<script>window.onload=()=>{window.print()}<\/script></body></html>`);
    w.document.close();
  };
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button className="btn ghost icon small" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} aria-label="Exportar" title="Exportar o imprimir"><Icon name="download" size={17} /></button>
      {open && (
        <div role="menu" className="card" style={{ position: 'absolute', right: 0, top: 34, zIndex: 20, padding: 6, minWidth: 180, boxShadow: 'var(--shadow-2)' }}>
          <button role="menuitem" className="btn ghost small" style={{ width: '100%', justifyContent: 'flex-start' }} onClick={() => { png(); setOpen(false); }}>Imagen PNG</button>
          <button role="menuitem" className="btn ghost small" style={{ width: '100%', justifyContent: 'flex-start' }} onClick={() => { downloadText(base + '.svg', svg(), 'image/svg+xml'); setOpen(false); }}>Vector SVG</button>
          {table && <button role="menuitem" className="btn ghost small" style={{ width: '100%', justifyContent: 'flex-start' }} onClick={() => { downloadText(base + '.csv', toCSV([table.headers, ...table.rows]), 'text/csv'); setOpen(false); }}>Datos CSV</button>}
          <button role="menuitem" className="btn ghost small" style={{ width: '100%', justifyContent: 'flex-start' }} onClick={() => { print(); setOpen(false); }}>Imprimir</button>
        </div>
      )}
    </div>
  );
}
