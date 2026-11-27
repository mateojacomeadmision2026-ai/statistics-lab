/** Gráficas estadísticas construidas sobre ChartFrame. Escalas y áreas fieles a los datos. */
import { ReactNode, useMemo, useRef } from 'react';
import { ChartFrame, ChartCtx, LegendItem } from './ChartFrame';
import { linear, Linear, niceDomain, extent, color, DASHES } from './scale';
import { fmt } from '../core/math/format';
import type { GroupedRow } from '../core/math/frequency';
import { kde } from '../core/math/descriptive';
import type { FiveNumber } from '../core/math/quantiles';

const F = (x: number, d = 3) => fmt(x, d);

// ─────────── Ejes ───────────
export function YAxis({ y, ctx, label, format = F, ticks }: { y: Linear; ctx: ChartCtx; label?: string; format?: (v: number) => string; ticks?: number[] }) {
  const tk = ticks ?? y.ticks(Math.max(3, Math.round(ctx.ih / 50)));
  return (
    <g className="axis">
      {tk.map((t) => (
        <g key={t} transform={`translate(0,${y(t)})`}>
          {ctx.grid && <line className="gridline" x1={ctx.m.l} x2={ctx.m.l + ctx.iw} />}
          <text x={ctx.m.l - 6} dy="0.32em" textAnchor="end">{format(t)}</text>
        </g>
      ))}
      <line x1={ctx.m.l} x2={ctx.m.l} y1={ctx.m.t} y2={ctx.m.t + ctx.ih} strokeOpacity={0.4} />
      {label && <text transform={`translate(12,${ctx.m.t + ctx.ih / 2}) rotate(-90)`} textAnchor="middle" style={{ fontSize: 11 }}>{label}</text>}
    </g>
  );
}

export function XAxis({ x, ctx, label, format = F, ticks }: { x: Linear; ctx: ChartCtx; label?: string; format?: (v: number) => string; ticks?: number[] }) {
  const tk = (ticks ?? x.ticks(Math.max(3, Math.round(ctx.iw / 80)))).filter((t) => x(t) >= ctx.m.l - 1 && x(t) <= ctx.m.l + ctx.iw + 1);
  const y0 = ctx.m.t + ctx.ih;
  return (
    <g className="axis">
      {tk.map((t) => (
        <g key={t} transform={`translate(${x(t)},0)`}>
          {ctx.grid && <line className="gridline" y1={ctx.m.t} y2={y0} />}
          <line y1={y0} y2={y0 + 4} />
          <text y={y0 + 16} textAnchor="middle">{format(t)}</text>
        </g>
      ))}
      <line x1={ctx.m.l} x2={ctx.m.l + ctx.iw} y1={y0} y2={y0} strokeOpacity={0.5} />
      {label && <text x={ctx.m.l + ctx.iw / 2} y={ctx.height - 4} textAnchor="middle" style={{ fontSize: 11 }}>{label}</text>}
    </g>
  );
}

// ─────────── Superposiciones estadísticas ───────────
export interface Overlay {
  id: string;
  label: string;
  value: number;
  color?: string;
  dash?: string;
}
export interface Band {
  id: string;
  label: string;
  from: number;
  to: number;
  color?: string;
}

function Overlays({ x, ctx, lines = [], bands = [] }: { x: Linear; ctx: ChartCtx; lines?: Overlay[]; bands?: Band[] }) {
  const y0 = ctx.m.t, y1 = ctx.m.t + ctx.ih;
  // Evitar que las etiquetas se superpongan: se escalonan verticalmente.
  const sorted = [...lines].filter((l) => !ctx.hidden.has(l.id) && Number.isFinite(l.value)).sort((a, b) => a.value - b.value);
  let lastX = -1e9, level = 0;
  return (
    <g>
      {bands.filter((b) => !ctx.hidden.has(b.id)).map((b) => (
        <rect key={b.id} x={x(b.from)} y={y0} width={Math.max(0, x(b.to) - x(b.from))} height={ctx.ih} fill={b.color ?? 'var(--accent)'} opacity={0.1}>
          <title>{b.label}</title>
        </rect>
      ))}
      {sorted.map((l) => {
        const px = x(l.value);
        if (px < ctx.m.l - 1 || px > ctx.m.l + ctx.iw + 1) return null;
        level = px - lastX < 70 ? level + 1 : 0;
        lastX = px;
        return (
          <g key={l.id}>
            <line x1={px} x2={px} y1={y0} y2={y1} stroke={l.color ?? 'var(--text)'} strokeWidth={2} strokeDasharray={l.dash} />
            <text x={px + 4} y={y0 + 11 + level * 13} style={{ fontSize: 11, fontWeight: 600 }} fill={l.color ?? 'var(--text)'}>{l.label}</text>
          </g>
        );
      })}
    </g>
  );
}

export const overlayLegend = (lines: Overlay[], bands: Band[] = []): LegendItem[] => [
  ...lines.map((l) => ({ id: l.id, label: l.label.split(' ')[0], color: l.color ?? 'var(--text)', dash: l.dash })),
  ...bands.map((b) => ({ id: b.id, label: b.label, color: b.color ?? 'var(--accent)' })),
];

// ─────────── Diagrama de barras (simple, agrupadas, apiladas) ───────────
export function BarChart({ title, labels, series, mode = 'simple', yLabel = 'Frecuencia', description, height, horizontalLabels, percent }: { title: string; labels: string[]; series: { label: string; values: number[] }[]; mode?: 'simple' | 'agrupadas' | 'apiladas'; yLabel?: string; description?: string; height?: number; horizontalLabels?: boolean; percent?: boolean }) {
  const legend = series.map((s, i) => ({ id: s.label, label: s.label, color: color(i) }));
  return (
    <ChartFrame
      title={title}
      height={height ?? 300}
      legend={legend}
      description={description ?? `Diagrama de barras ${mode !== 'simple' ? mode : ''} con ${labels.length} categorías. ${series.map((s) => s.label + ': ' + labels.map((l, i) => `${l} ${F(s.values[i])}`).join(', ')).join('. ')}.`}
      table={{ headers: ['Categoría', ...series.map((s) => s.label)], rows: labels.map((l, i) => [l, ...series.map((s) => s.values[i])]) }}
      margin={{ b: horizontalLabels ? 40 : 64 }}
    >
      {(ctx) => {
        const vis = series.filter((s) => !ctx.hidden.has(s.label));
        const maxV = mode === 'apiladas' ? Math.max(1e-9, ...labels.map((_, i) => vis.reduce((a, s) => a + s.values[i], 0))) : Math.max(1e-9, ...vis.flatMap((s) => s.values));
        // El eje vertical SIEMPRE empieza en 0: la longitud de la barra es proporcional al valor.
        const y = linear(niceDomain(0, maxV, 5, true), [ctx.m.t + ctx.ih, ctx.m.t]);
        const band = ctx.iw / labels.length;
        const gap = band * 0.22;
        const bw = band - gap;
        return (
          <>
            <YAxis y={y} ctx={ctx} label={yLabel} format={percent ? (v) => F(v) + ' %' : F} />
            {labels.map((lab, i) => {
              const x0 = ctx.m.l + i * band + gap / 2;
              let acc = 0;
              return (
                <g key={lab}>
                  {vis.map((s, k) => {
                    const si = series.indexOf(s);
                    const v = s.values[i];
                    let rx = x0, rw = bw, ry: number, rh: number;
                    if (mode === 'agrupadas') {
                      rw = bw / vis.length;
                      rx = x0 + k * rw;
                      ry = y(v);
                      rh = y(0) - y(v);
                    } else if (mode === 'apiladas') {
                      ry = y(acc + v);
                      rh = y(acc) - y(acc + v);
                      acc += v;
                    } else {
                      ry = y(v);
                      rh = y(0) - y(v);
                    }
                    return (
                      <rect key={s.label} x={rx} y={ry} width={Math.max(0, rw - (mode === 'agrupadas' ? 2 : 0))} height={Math.max(0, rh)} rx={3} fill={color(si)}
                        onMouseMove={(e) => ctx.tip(<><b>{lab}</b><br />{s.label}: {F(v)}{percent ? ' %' : ''}</>, e.nativeEvent.offsetX, e.nativeEvent.offsetY)}
                        onPointerDown={(e) => ctx.tip(<><b>{lab}</b><br />{s.label}: {F(v)}</>, e.nativeEvent.offsetX, e.nativeEvent.offsetY)}>
                        <title>{`${lab} — ${s.label}: ${F(v)}`}</title>
                      </rect>
                    );
                  })}
                  <text className="axis" x={x0 + bw / 2} y={ctx.m.t + ctx.ih + 14} textAnchor={horizontalLabels ? 'middle' : 'end'} transform={horizontalLabels ? undefined : `rotate(-30 ${x0 + bw / 2} ${ctx.m.t + ctx.ih + 14})`} style={{ fontSize: 11, fill: 'var(--chart-axis)' }}>
                    {lab.length > 18 ? lab.slice(0, 17) + '…' : lab}
                  </text>
                </g>
              );
            })}
          </>
        );
      }}
    </ChartFrame>
  );
}

// ─────────── Histograma, polígono de frecuencias y ojiva ───────────
export function HistogramChart({ rows, title = 'Histograma', variant = 'histograma', overlays = [], bands = [], density, relative, kdeData, xLabel, height, curve }: { curve?: (x: number) => number; rows: GroupedRow[]; title?: string; variant?: 'histograma' | 'poligono' | 'ojiva' | 'histograma+poligono'; overlays?: Overlay[]; bands?: Band[]; density?: boolean; relative?: boolean; kdeData?: number[]; xLabel?: string; height?: number }) {
  const equal = rows.every((r) => Math.abs(r.width - rows[0].width) < 1e-9);
  const useDensity = density ?? !equal; // con amplitudes desiguales la densidad es obligatoria
  const n = rows.reduce((a, r) => a + r.fi, 0);
  const val = (r: GroupedRow) => (variant === 'ojiva' ? (relative ? r.Hi * 100 : r.Fi) : useDensity ? (relative ? r.hi / r.width : r.density) : relative ? r.hi * 100 : r.fi);
  const yLabel = variant === 'ojiva' ? (relative ? '% acumulado' : 'Frecuencia acumulada') : useDensity ? (relative ? 'Densidad relativa (hᵢ/Aᵢ)' : 'Densidad (fᵢ/Aᵢ)') : relative ? 'Porcentaje' : 'Frecuencia';
  const lo = rows[0].lower, hi = rows[rows.length - 1].upper;
  const pad = (hi - lo) * 0.08;
  const domain: [number, number] = [lo - (variant !== 'histograma' ? rows[0].width : pad * 0.3), hi + (variant !== 'histograma' ? rows[rows.length - 1].width : pad * 0.3)];
  const legend = overlayLegend(overlays, bands);
  return (
    <ChartFrame
      title={title}
      height={height ?? 300}
      numericX={domain}
      legend={legend.length ? legend : undefined}
      description={`${variant === 'ojiva' ? 'Ojiva (frecuencias acumuladas)' : variant === 'poligono' ? 'Polígono de frecuencias' : 'Histograma'} con ${rows.length} clases y n = ${n}. ${useDensity && variant !== 'ojiva' ? 'La altura es la densidad de frecuencia; el área de cada barra es proporcional a su frecuencia.' : ''} ${rows.map((r) => `${r.value}: ${r.fi}`).join('; ')}.`}
      table={{ headers: ['Clase', 'Marca', 'fᵢ', 'Fᵢ', 'hᵢ', 'Densidad'], rows: rows.map((r) => [r.value, r.mark, r.fi, r.Fi, r.hi, r.density]) }}
    >
      {(ctx) => {
        const x = linear(ctx.xDomain!, [ctx.m.l, ctx.m.l + ctx.iw]);
        const vals = rows.map(val);
        let maxY = Math.max(1e-9, ...vals);
        let kdeY: { xs: number[]; ys: number[] } | null = null;
        if (kdeData && kdeData.length > 1 && variant !== 'ojiva') {
          const xs = Array.from({ length: 120 }, (_, i) => domain[0] + ((domain[1] - domain[0]) * i) / 119);
          const k = kde(kdeData, xs);
          if (k.ok) {
            // Escalar la densidad a las unidades del eje (frecuencia por unidad = n·f(x)).
            const scale = useDensity ? (relative ? 1 : n) : relative ? 100 * rows[0].width : n * rows[0].width;
            kdeY = { xs, ys: k.value.y.map((v) => v * scale) };
            maxY = Math.max(maxY, ...kdeY.ys);
          }
        }
        const y = linear(niceDomain(0, maxY, 5, true), [ctx.m.t + ctx.ih, ctx.m.t]);
        const poly = rows.map((r, i) => [x(r.mark), y(vals[i])]);
        const ogive = [[x(rows[0].lower), y(0)], ...rows.map((r, i) => [x(r.upper), y(vals[i])])];
        const polyFull = [[x(rows[0].lower - rows[0].width / 2), y(0)], ...poly, [x(rows[rows.length - 1].upper + rows[rows.length - 1].width / 2), y(0)]];
        return (
          <>
            <YAxis y={y} ctx={ctx} label={yLabel} />
            <XAxis x={x} ctx={ctx} label={xLabel} />
            <g clipPath={`url(#${ctx.clipId})`}>
              <Overlays x={x} ctx={ctx} bands={bands} />
              {(variant === 'histograma' || variant === 'histograma+poligono') &&
                rows.map((r, i) => (
                  <rect key={i} x={x(r.lower)} y={y(vals[i])} width={Math.max(0, x(r.upper) - x(r.lower))} height={Math.max(0, y(0) - y(vals[i]))} fill="var(--c1)" fillOpacity={0.78} stroke="var(--bg-elev)" strokeWidth={1}
                    onMouseMove={(e) => ctx.tip(<><b>{r.value}</b><br />fᵢ = {r.fi} · hᵢ = {F(r.hi, 4)}<br />Densidad = {F(r.density, 4)}</>, e.nativeEvent.offsetX, e.nativeEvent.offsetY)}
                    onPointerDown={(e) => ctx.tip(<><b>{r.value}</b><br />fᵢ = {r.fi}</>, e.nativeEvent.offsetX, e.nativeEvent.offsetY)}>
                    <title>{`${r.value}: f = ${r.fi}`}</title>
                  </rect>
                ))}
              {(variant === 'poligono' || variant === 'histograma+poligono') && (
                <>
                  <polyline points={polyFull.map((p) => p.join(',')).join(' ')} fill="none" stroke="var(--c2)" strokeWidth={2.5} />
                  {poly.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={4} fill="var(--c2)"><title>{`Marca ${F(rows[i].mark)}: ${F(vals[i])}`}</title></circle>)}
                </>
              )}
              {variant === 'ojiva' && (
                <>
                  <polyline points={ogive.map((p) => p.join(',')).join(' ')} fill="none" stroke="var(--c3)" strokeWidth={2.5} />
                  {ogive.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={4} fill="var(--c3)"><title>{i === 0 ? `${F(rows[0].lower)}: 0` : `≤ ${F(rows[i - 1].upper)}: ${F(vals[i - 1])}`}</title></circle>)}
                </>
              )}
              {curve && (() => {
                const xs = Array.from({ length: 160 }, (_, i) => domain[0] + ((domain[1] - domain[0]) * i) / 159);
                return <polyline points={xs.map((xv) => `${x(xv)},${y(Math.min(maxY * 1.5, curve(xv)))}`).join(' ')} fill="none" stroke="var(--c4)" strokeWidth={2.2}><title>Densidad teórica</title></polyline>;
              })()}
              {kdeY && <polyline points={kdeY.xs.map((xv, i) => `${x(xv)},${y(kdeY!.ys[i])}`).join(' ')} fill="none" stroke="var(--c5)" strokeWidth={2} strokeDasharray="5 3" />}
              <Overlays x={x} ctx={ctx} lines={overlays} />
            </g>
          </>
        );
      }}
    </ChartFrame>
  );
}

// ─────────── Gráfico circular ───────────
export function PieChart({ title, labels, values }: { title: string; labels: string[]; values: number[] }) {
  const total = values.reduce((a, b) => a + b, 0);
  return (
    <ChartFrame title={title} height={300} margin={{ l: 10, r: 10, t: 10, b: 10 }} description={`Gráfico circular. ${labels.map((l, i) => `${l}: ${fmt((values[i] / total) * 100, 1)} %`).join('; ')}.`} table={{ headers: ['Categoría', 'Frecuencia', '%'], rows: labels.map((l, i) => [l, values[i], (values[i] / total) * 100]) }}>
      {(ctx) => {
        const cx = ctx.m.l + Math.min(ctx.iw, ctx.ih) / 2 + (ctx.iw > 520 ? 20 : 0);
        const cy = ctx.m.t + ctx.ih / 2;
        const R = Math.min(ctx.iw * (ctx.iw > 520 ? 0.5 : 0.62), ctx.ih) / 2 - 4;
        let a0 = -Math.PI / 2;
        const showSide = ctx.iw > 380;
        return (
          <>
            {total > 0 && values.map((v, i) => {
              const a1 = a0 + (v / total) * Math.PI * 2;
              const large = a1 - a0 > Math.PI ? 1 : 0;
              const p0 = [cx + R * Math.cos(a0), cy + R * Math.sin(a0)];
              const p1 = [cx + R * Math.cos(a1), cy + R * Math.sin(a1)];
              const mid = (a0 + a1) / 2;
              const d = v === total ? `M ${cx - R} ${cy} a ${R} ${R} 0 1 0 ${2 * R} 0 a ${R} ${R} 0 1 0 ${-2 * R} 0` : `M ${cx} ${cy} L ${p0[0]} ${p0[1]} A ${R} ${R} 0 ${large} 1 ${p1[0]} ${p1[1]} Z`;
              const pct = (v / total) * 100;
              const el = (
                <g key={i}>
                  <path d={d} fill={color(i)} stroke="var(--bg-elev)" strokeWidth={2} onMouseMove={(e) => ctx.tip(<><b>{labels[i]}</b><br />{F(v)} ({fmt(pct, 1)} %)</>, e.nativeEvent.offsetX, e.nativeEvent.offsetY)}>
                    <title>{`${labels[i]}: ${fmt(pct, 1)} %`}</title>
                  </path>
                  {pct >= 6 && <text x={cx + R * 0.62 * Math.cos(mid)} y={cy + R * 0.62 * Math.sin(mid)} textAnchor="middle" dy="0.35em" style={{ fontSize: 12, fontWeight: 650, fill: '#fff' }}>{fmt(pct, 0)} %</text>}
                </g>
              );
              a0 = a1;
              return el;
            })}
            {showSide && labels.map((l, i) => (
              <g key={l} transform={`translate(${cx + R + 30},${ctx.m.t + 14 + i * 22})`}>
                <rect width={12} height={12} rx={3} fill={color(i)} />
                <text x={18} y={10} style={{ fontSize: 12, fill: 'var(--text)' }}>{l} — {fmt((values[i] / total) * 100, 1)} %</text>
              </g>
            ))}
          </>
        );
      }}
    </ChartFrame>
  );
}

// ─────────── Gráfico de líneas (series temporales y convergencia) ───────────
export function LineChart({ title, x: xs, series, yLabel, xLabel, refLines = [], yDomain, height, description, logX }: { title: string; x: number[]; series: { label: string; values: number[]; dash?: string }[]; yLabel?: string; xLabel?: string; refLines?: { label: string; y: number; color?: string }[]; yDomain?: [number, number]; height?: number; description?: string; logX?: boolean }) {
  const legend = series.map((s, i) => ({ id: s.label, label: s.label, color: color(i), dash: s.dash ?? DASHES[i % DASHES.length] }));
  const tx = (v: number) => (logX ? Math.log10(Math.max(1, v)) : v);
  const xd = extent(xs.map(tx));
  return (
    <ChartFrame title={title} height={height ?? 280} legend={legend} numericX={xd[0] < xd[1] ? xd : undefined} description={description ?? `Gráfico de líneas con ${series.length} serie(s) y ${xs.length} puntos.`} table={{ headers: [xLabel ?? 'x', ...series.map((s) => s.label)], rows: xs.map((v, i) => [v, ...series.map((s) => s.values[i])]) }}>
      {(ctx) => {
        const x = linear(ctx.xDomain ?? [xd[0] - 1, xd[1] + 1], [ctx.m.l, ctx.m.l + ctx.iw]);
        const all = series.filter((s) => !ctx.hidden.has(s.label)).flatMap((s) => s.values).concat(refLines.map((r) => r.y)).filter(Number.isFinite);
        const [a, b] = all.length ? extent(all) : [0, 1];
        const y = linear(yDomain ?? niceDomain(a, b, 5), [ctx.m.t + ctx.ih, ctx.m.t]);
        const clip = `url(#${ctx.clipId})`;
        return (
          <>
            <YAxis y={y} ctx={ctx} label={yLabel} />
            <XAxis x={x} ctx={ctx} label={xLabel} format={logX ? (v) => fmt(10 ** v, 0) : F} ticks={logX ? x.ticks().filter((t) => Number.isInteger(t)) : undefined} />
            <g clipPath={clip}>
              {refLines.map((r) => (
                <g key={r.label}>
                  <line x1={ctx.m.l} x2={ctx.m.l + ctx.iw} y1={y(r.y)} y2={y(r.y)} stroke={r.color ?? 'var(--bad)'} strokeWidth={1.5} strokeDasharray="6 4" />
                  <text x={ctx.m.l + ctx.iw - 4} y={y(r.y) - 5} textAnchor="end" style={{ fontSize: 11, fontWeight: 600 }} fill={r.color ?? 'var(--bad)'}>{r.label}</text>
                </g>
              ))}
              {series.map((s, i) =>
                ctx.hidden.has(s.label) ? null : (
                  <polyline key={s.label} fill="none" stroke={color(i)} strokeWidth={2.2} strokeDasharray={s.dash ?? DASHES[i % DASHES.length]} strokeLinejoin="round"
                    points={xs.map((xv, k) => (Number.isFinite(s.values[k]) ? `${x(tx(xv))},${y(s.values[k])}` : '')).filter(Boolean).join(' ')} />
                ),
              )}
              <rect x={ctx.m.l} y={ctx.m.t} width={ctx.iw} height={ctx.ih} fill="transparent"
                onMouseMove={(e) => {
                  const px = e.nativeEvent.offsetX;
                  const xv = x.invert(px);
                  let best = 0;
                  for (let k = 0; k < xs.length; k++) if (Math.abs(tx(xs[k]) - xv) < Math.abs(tx(xs[best]) - xv)) best = k;
                  ctx.tip(<><b>{xLabel ?? 'x'} = {fmt(xs[best], 3)}</b>{series.map((s) => <div key={s.label}>{s.label}: {fmt(s.values[best], 4)}</div>)}</>, px, e.nativeEvent.offsetY);
                }} />
            </g>
          </>
        );
      }}
    </ChartFrame>
  );
}

// ─────────── Diagrama de puntos (con arrastre opcional) ───────────
export function DotPlot({ title, values, overlays = [], bands = [], onChange, domain, xLabel, height, highlight }: { title: string; values: number[]; overlays?: Overlay[]; bands?: Band[]; onChange?: (i: number, v: number) => void; domain?: [number, number]; xLabel?: string; height?: number; highlight?: (v: number) => boolean }) {
  const dragging = useRef<number | null>(null);
  const [lo, hi] = values.length ? extent(values) : [0, 1];
  const d: [number, number] = domain ?? niceDomain(lo - (hi - lo) * 0.05 - 0.5, hi + (hi - lo) * 0.05 + 0.5, 6);
  const legend = overlayLegend(overlays, bands);
  return (
    <ChartFrame title={title} height={height ?? 220} numericX={onChange ? undefined : d} legend={legend.length ? legend : undefined}
      description={`Diagrama de puntos con ${values.length} datos${onChange ? '. Puedes arrastrar los puntos (o seleccionarlos y usar las flechas ←/→) para modificar sus valores' : ''}. ${overlays.map((o) => `${o.label}`).join('; ')}.`}
      table={{ headers: ['Dato', 'Valor'], rows: values.map((v, i) => [i + 1, v]) }}>
      {(ctx) => {
        const x = linear(ctx.xDomain ?? d, [ctx.m.l, ctx.m.l + ctx.iw]);
        // Apilar puntos iguales (redondeados a la resolución de la pantalla).
        const res = (x.domain[1] - x.domain[0]) / (ctx.iw / 12);
        const stacks = new Map<number, number>();
        const pos = values.map((v) => {
          const key = Math.round(v / res);
          const k = stacks.get(key) ?? 0;
          stacks.set(key, k + 1);
          return k;
        });
        const base = ctx.m.t + ctx.ih - 8;
        const toVal = (clientX: number) => {
          const r = ctx.svgRef.current!.getBoundingClientRect();
          const px = ((clientX - r.left) / r.width) * ctx.width;
          return Math.round(x.invert(px) * 10) / 10;
        };
        return (
          <>
            <XAxis x={x} ctx={ctx} label={xLabel} />
            <Overlays x={x} ctx={ctx} bands={bands} />
            {values.map((v, i) => (
              <circle key={i} cx={x(v)} cy={base - pos[i] * 13} r={onChange ? 8 : 6} fill={highlight?.(v) ? 'var(--c4)' : 'var(--c1)'} stroke="var(--bg-elev)" strokeWidth={1.5}
                className={onChange ? 'draggable' : undefined}
                tabIndex={onChange ? 0 : undefined}
                role={onChange ? 'slider' : undefined}
                aria-label={onChange ? `Dato ${i + 1}` : undefined}
                aria-valuenow={onChange ? v : undefined}
                onKeyDown={onChange ? (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); onChange(i, Math.round((v + 0.5) * 10) / 10); } if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); onChange(i, Math.round((v - 0.5) * 10) / 10); } } : undefined}
                onPointerDown={onChange ? (e) => { dragging.current = i; (e.target as Element).setPointerCapture(e.pointerId); } : undefined}
                onPointerMove={onChange ? (e) => { if (dragging.current === i) { const nv = toVal(e.clientX); onChange(i, Math.max(x.domain[0], Math.min(x.domain[1], nv))); } } : undefined}
                onPointerUp={() => (dragging.current = null)}
                onMouseMove={(e) => ctx.tip(<>Dato {i + 1}: <b>{fmt(v, 3)}</b></>, e.nativeEvent.offsetX, e.nativeEvent.offsetY)}>
                <title>{`Dato ${i + 1}: ${fmt(v, 3)}`}</title>
              </circle>
            ))}
            <Overlays x={x} ctx={ctx} lines={overlays} />
          </>
        );
      }}
    </ChartFrame>
  );
}

// ─────────── Diagrama de caja y bigotes ───────────
export function BoxPlot({ title, groups, methodLabel, xLabel, height }: { title: string; groups: { label: string; values: number[]; five: FiveNumber; mean?: number }[]; methodLabel: string; xLabel?: string; height?: number }) {
  const all = groups.flatMap((g) => g.values);
  const [lo, hi] = all.length ? extent(all) : [0, 1];
  const d = niceDomain(lo, hi, 6);
  const rowH = 54;
  return (
    <ChartFrame title={title} height={height ?? Math.max(160, groups.length * rowH + 70)} numericX={d} margin={{ l: groups.length > 1 ? 92 : 24 }}
      description={`Diagrama de caja (${methodLabel}). ${groups.map((g) => `${g.label}: mín ${F(g.five.min)}, Q₁ ${F(g.five.q1)}, mediana ${F(g.five.median)}, Q₃ ${F(g.five.q3)}, máx ${F(g.five.max)}, ${g.five.outliers.length} atípico(s)`).join('. ')}.`}
      table={{ headers: ['Grupo', 'Mín', 'Q₁', 'Mediana', 'Q₃', 'Máx', 'RIC', 'Valla inf.', 'Valla sup.', 'Atípicos'], rows: groups.map((g) => [g.label, g.five.min, g.five.q1, g.five.median, g.five.q3, g.five.max, g.five.iqr, g.five.lowerFence, g.five.upperFence, g.five.outliers.join('; ') || '—']) }}>
      {(ctx) => {
        const x = linear(ctx.xDomain!, [ctx.m.l, ctx.m.l + ctx.iw]);
        const step = ctx.ih / groups.length;
        return (
          <>
            <XAxis x={x} ctx={ctx} label={xLabel} />
            {groups.map((g, i) => {
              const cy = ctx.m.t + step * (i + 0.5);
              const bh = Math.min(34, step * 0.55);
              const f = g.five;
              const c = color(i);
              return (
                <g key={g.label} onMouseMove={(e) => ctx.tip(<><b>{g.label}</b><br />Mín {F(f.min)} · Q₁ {F(f.q1)} · Me {F(f.median)}<br />Q₃ {F(f.q3)} · Máx {F(f.max)} · RIC {F(f.iqr)}</>, e.nativeEvent.offsetX, e.nativeEvent.offsetY)}>
                  {groups.length > 1 && <text x={ctx.m.l - 8} y={cy} dy="0.35em" textAnchor="end" style={{ fontSize: 12, fill: 'var(--text-2)' }}>{g.label}</text>}
                  <line x1={x(f.whiskerLow)} x2={x(f.q1)} y1={cy} y2={cy} stroke="var(--text-2)" strokeWidth={1.5} />
                  <line x1={x(f.q3)} x2={x(f.whiskerHigh)} y1={cy} y2={cy} stroke="var(--text-2)" strokeWidth={1.5} />
                  <line x1={x(f.whiskerLow)} x2={x(f.whiskerLow)} y1={cy - bh / 3} y2={cy + bh / 3} stroke="var(--text-2)" strokeWidth={1.5} />
                  <line x1={x(f.whiskerHigh)} x2={x(f.whiskerHigh)} y1={cy - bh / 3} y2={cy + bh / 3} stroke="var(--text-2)" strokeWidth={1.5} />
                  <rect x={x(f.q1)} y={cy - bh / 2} width={Math.max(1, x(f.q3) - x(f.q1))} height={bh} fill={c} fillOpacity={0.25} stroke={c} strokeWidth={2} rx={4} />
                  <line x1={x(f.median)} x2={x(f.median)} y1={cy - bh / 2} y2={cy + bh / 2} stroke={c} strokeWidth={3} />
                  {g.mean !== undefined && <path d={`M ${x(g.mean)} ${cy - 6} l 6 6 l -6 6 l -6 -6 z`} fill="var(--bg-elev)" stroke="var(--text)" strokeWidth={1.5}><title>{`Media ${F(g.mean)}`}</title></path>}
                  {f.outliers.map((o, k) => <circle key={k} cx={x(o)} cy={cy} r={4.5} fill="none" stroke="var(--c4)" strokeWidth={2}><title>{`Atípico: ${F(o)}`}</title></circle>)}
                </g>
              );
            })}
          </>
        );
      }}
    </ChartFrame>
  );
}

// ─────────── Diagrama de Pareto ───────────
export function ParetoChart({ title, labels, values }: { title: string; labels: string[]; values: number[] }) {
  const pairs = labels.map((l, i) => [l, values[i]] as [string, number]).sort((a, b) => b[1] - a[1]);
  const total = pairs.reduce((a, p) => a + p[1], 0);
  let acc = 0;
  const cum = pairs.map((p) => ((acc += p[1]) / total) * 100);
  return (
    <ChartFrame title={title} height={300} margin={{ r: 46, b: 64 }} legend={[{ id: 'f', label: 'Frecuencia', color: 'var(--c1)' }, { id: 'a', label: '% acumulado', color: 'var(--c4)' }]}
      description={`Diagrama de Pareto: categorías ordenadas de mayor a menor con línea de porcentaje acumulado. ${pairs.map((p, i) => `${p[0]} ${p[1]} (acumulado ${fmt(cum[i], 1)} %)`).join('; ')}.`}
      table={{ headers: ['Categoría', 'Frecuencia', '% acumulado'], rows: pairs.map((p, i) => [p[0], p[1], cum[i]]) }}>
      {(ctx) => {
        const y = linear(niceDomain(0, Math.max(1, pairs[0]?.[1] ?? 1), 5, true), [ctx.m.t + ctx.ih, ctx.m.t]);
        const y2 = linear([0, 100], [ctx.m.t + ctx.ih, ctx.m.t]);
        const band = ctx.iw / Math.max(1, pairs.length);
        return (
          <>
            <YAxis y={y} ctx={ctx} label="Frecuencia" />
            <g className="axis">
              {[0, 20, 40, 60, 80, 100].map((t) => <text key={t} x={ctx.m.l + ctx.iw + 6} y={y2(t)} dy="0.32em">{t} %</text>)}
            </g>
            {!ctx.hidden.has('f') && pairs.map((p, i) => (
              <rect key={p[0]} x={ctx.m.l + i * band + band * 0.1} y={y(p[1])} width={band * 0.8} height={y(0) - y(p[1])} fill="var(--c1)" rx={3}><title>{`${p[0]}: ${p[1]}`}</title></rect>
            ))}
            {!ctx.hidden.has('a') && (
              <>
                <polyline fill="none" stroke="var(--c4)" strokeWidth={2.2} points={cum.map((c, i) => `${ctx.m.l + (i + 0.5) * band},${y2(c)}`).join(' ')} />
                {cum.map((c, i) => <circle key={i} cx={ctx.m.l + (i + 0.5) * band} cy={y2(c)} r={4} fill="var(--c4)"><title>{`${fmt(c, 1)} %`}</title></circle>)}
                <line x1={ctx.m.l} x2={ctx.m.l + ctx.iw} y1={y2(80)} y2={y2(80)} stroke="var(--c4)" strokeDasharray="3 4" strokeOpacity={0.6} />
              </>
            )}
            {pairs.map((p, i) => (
              <text key={p[0]} x={ctx.m.l + (i + 0.5) * band} y={ctx.m.t + ctx.ih + 14} textAnchor="end" transform={`rotate(-30 ${ctx.m.l + (i + 0.5) * band} ${ctx.m.t + ctx.ih + 14})`} style={{ fontSize: 11, fill: 'var(--chart-axis)' }}>{p[0].length > 16 ? p[0].slice(0, 15) + '…' : p[0]}</text>
            ))}
          </>
        );
      }}
    </ChartFrame>
  );
}

// ─────────── Diagrama de dispersión ───────────
export function ScatterChart({ title, xs, ys, xLabel, yLabel }: { title: string; xs: number[]; ys: number[]; xLabel: string; yLabel: string }) {
  const d = niceDomain(...extent(xs), 6);
  return (
    <ChartFrame title={title} height={300} numericX={d} description={`Diagrama de dispersión de ${yLabel} frente a ${xLabel} con ${xs.length} pares.`} table={{ headers: [xLabel, yLabel], rows: xs.map((x, i) => [x, ys[i]]) }}>
      {(ctx) => {
        const x = linear(ctx.xDomain!, [ctx.m.l, ctx.m.l + ctx.iw]);
        const y = linear(niceDomain(...extent(ys), 5), [ctx.m.t + ctx.ih, ctx.m.t]);
        return (
          <>
            <YAxis y={y} ctx={ctx} label={yLabel} />
            <XAxis x={x} ctx={ctx} label={xLabel} />
            {xs.map((xv, i) => <circle key={i} cx={x(xv)} cy={y(ys[i])} r={4.5} fill="var(--c1)" fillOpacity={0.7}><title>{`(${F(xv)}; ${F(ys[i])})`}</title></circle>)}
          </>
        );
      }}
    </ChartFrame>
  );
}

// ─────────── Tallo y hojas (texto con estructura de tabla) ───────────
export function StemLeafView({ stems, note }: { stems: { stem: string; leaves: number[] }[]; note: string }) {
  return (
    <figure className="chart-frame" style={{ margin: 0 }}>
      <div className="chart-toolbar"><span className="title">Diagrama de tallo y hojas</span></div>
      <table className="data mono" style={{ width: 'auto', fontSize: '0.95rem' }}>
        <thead><tr><th>Tallo</th><th className="left">Hojas</th><th>n</th></tr></thead>
        <tbody>
          {stems.map((s) => (
            <tr key={s.stem}><td style={{ textAlign: 'right', fontWeight: 700 }}>{s.stem}</td><td className="left" style={{ letterSpacing: '0.25em' }}>{s.leaves.join('') || ' '}</td><td>{s.leaves.length}</td></tr>
          ))}
        </tbody>
      </table>
      <figcaption className="chart-desc">{note}</figcaption>
    </figure>
  );
}

// ─────────── Distribuciones (masa / densidad y acumulada con áreas sombreadas) ───────────
export function DistChart({ title, discrete, f, cdf, range, shade, mode, mean, sd, height, xLabel }: { title: string; discrete: boolean; f: (x: number) => number; cdf: (x: number) => number; range: [number, number]; shade?: [number, number] | null; mode: 'f' | 'F'; mean?: number; sd?: number; height?: number; xLabel?: string }) {
  const points = useMemo(() => {
    if (discrete) {
      const out: number[] = [];
      for (let k = Math.ceil(range[0]); k <= Math.floor(range[1]); k++) out.push(k);
      return out;
    }
    return Array.from({ length: 300 }, (_, i) => range[0] + ((range[1] - range[0]) * i) / 299);
  }, [discrete, range]);
  const yName = mode === 'F' ? 'F(x) = P(X ≤ x)' : discrete ? 'P(X = x)' : 'f(x) (densidad)';
  const lines: Overlay[] = [];
  if (mean !== undefined) lines.push({ id: 'mu', label: `μ = ${F(mean)}`, value: mean, color: 'var(--c4)' });
  return (
    <ChartFrame title={title} height={height ?? 300} numericX={range}
      description={`${mode === 'F' ? 'Función de distribución acumulada' : discrete ? 'Función de masa de probabilidad (barras: cada altura es una probabilidad)' : 'Función de densidad (las probabilidades son áreas bajo la curva)'}${shade ? `; área sombreada entre ${F(shade[0])} y ${F(shade[1])}` : ''}.`}
      table={{ headers: ['x', yName], rows: (discrete ? points : points.filter((_, i) => i % 10 === 0)).map((x) => [x, mode === 'F' ? cdf(x) : f(x)]) }}>
      {(ctx) => {
        const x = linear(ctx.xDomain!, [ctx.m.l, ctx.m.l + ctx.iw]);
        const ys = points.map((p) => (mode === 'F' ? cdf(p) : f(p)));
        const yMax = mode === 'F' ? 1 : Math.max(1e-12, ...ys);
        const y = linear(mode === 'F' ? [0, 1] : niceDomain(0, yMax * 1.05, 5, true), [ctx.m.t + ctx.ih, ctx.m.t]);
        const inShade = (p: number) => shade && p >= shade[0] - 1e-9 && p <= shade[1] + 1e-9;
        const clip = `url(#${ctx.clipId})`;
        let content: ReactNode;
        if (mode === 'f' && discrete) {
          const bw = Math.max(2, Math.min(28, (x(1) - x(0)) * 0.6));
          content = points.map((p, i) => (
            <g key={p}>
              <rect x={x(p) - bw / 2} y={y(ys[i])} width={bw} height={Math.max(0, y(0) - y(ys[i]))} fill={inShade(p) ? 'var(--c2)' : 'var(--c1)'} rx={2}
                onMouseMove={(e) => ctx.tip(<>P(X = {p}) = <b>{fmt(ys[i], 6)}</b></>, e.nativeEvent.offsetX, e.nativeEvent.offsetY)}>
                <title>{`P(X = ${p}) = ${fmt(ys[i], 6)}`}</title>
              </rect>
            </g>
          ));
        } else if (mode === 'f') {
          const path = points.map((p, i) => `${i ? 'L' : 'M'} ${x(p)} ${y(ys[i])}`).join(' ');
          let area: string | null = null;
          if (shade) {
            const a = Math.max(range[0], shade[0]), b = Math.min(range[1], shade[1]);
            if (b > a) {
              const pts = Array.from({ length: 120 }, (_, i) => a + ((b - a) * i) / 119);
              area = `M ${x(a)} ${y(0)} ` + pts.map((p) => `L ${x(p)} ${y(f(p))}`).join(' ') + ` L ${x(b)} ${y(0)} Z`;
            }
          }
          content = (
            <>
              {area && <path d={area} fill="var(--c2)" fillOpacity={0.4} />}
              <path d={path} fill="none" stroke="var(--c1)" strokeWidth={2.5} />
              <rect x={ctx.m.l} y={ctx.m.t} width={ctx.iw} height={ctx.ih} fill="transparent" onMouseMove={(e) => { const xv = x.invert(e.nativeEvent.offsetX); ctx.tip(<>x = {fmt(xv, 3)}<br />f(x) = {fmt(f(xv), 5)}<br />F(x) = {fmt(cdf(xv), 5)}</>, e.nativeEvent.offsetX, e.nativeEvent.offsetY); }} />
            </>
          );
        } else {
          // Acumulada: escalones para discretas, curva para continuas.
          let path: string;
          if (discrete) {
            path = '';
            let prev = cdf(range[0] - 1);
            path += `M ${x(range[0])} ${y(prev)}`;
            for (const p of points) {
              path += ` L ${x(p)} ${y(prev)} L ${x(p)} ${y(cdf(p))}`;
              prev = cdf(p);
            }
            path += ` L ${x(range[1])} ${y(prev)}`;
          } else path = points.map((p, i) => `${i ? 'L' : 'M'} ${x(p)} ${y(ys[i])}`).join(' ');
          content = (
            <>
              <path d={path} fill="none" stroke="var(--c3)" strokeWidth={2.5} />
              {discrete && points.map((p) => <circle key={p} cx={x(p)} cy={y(cdf(p))} r={3.5} fill="var(--c3)"><title>{`F(${p}) = ${fmt(cdf(p), 6)}`}</title></circle>)}
              <rect x={ctx.m.l} y={ctx.m.t} width={ctx.iw} height={ctx.ih} fill="transparent" onMouseMove={(e) => { const xv = x.invert(e.nativeEvent.offsetX); ctx.tip(<>F({fmt(xv, 3)}) = {fmt(cdf(xv), 5)}</>, e.nativeEvent.offsetX, e.nativeEvent.offsetY); }} />
            </>
          );
        }
        return (
          <>
            <YAxis y={y} ctx={ctx} label={yName} format={(v) => fmt(v, 3)} />
            <XAxis x={x} ctx={ctx} label={xLabel} />
            <g clipPath={clip}>
              {sd !== undefined && mean !== undefined && mode === 'f' && [-2, -1, 1, 2].map((k) => <line key={k} x1={x(mean + k * sd)} x2={x(mean + k * sd)} y1={ctx.m.t} y2={ctx.m.t + ctx.ih} stroke="var(--text-3)" strokeDasharray="2 4" />)}
              {content}
              <Overlays x={x} ctx={ctx} lines={lines} />
            </g>
          </>
        );
      }}
    </ChartFrame>
  );
}
