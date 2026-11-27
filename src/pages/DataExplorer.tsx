import { useMemo, useRef, useState, useEffect, useCallback } from 'react';
import * as M from '../core/math';
import { fmt } from '../core/math/format';
import { PageHeader, Note, downloadText, pickFile, toast, Seg } from '../ui/controls';
import { Icon } from '../ui/Icon';
import { builtinDatasets } from '../content/datasets';
import { useStore, setState, uid } from '../storage/store';
import { HistogramChart, BarChart, BoxPlot, ScatterChart } from '../charts/charts';
import { StatsSummary } from '../widgets/StatsSummary';
import { QUANTILE_METHODS } from '../core/math/quantiles';

interface Table {
  name: string;
  columns: string[];
  rows: (string | null)[][];
}
type ColType = 'numerica' | 'categorica' | 'vacia';

const isMissing = (v: string | null) => v === null || M.isMissingToken(v);
function numOf(v: string | null): number | null {
  if (isMissing(v)) return null;
  const s = v!.trim();
  return M.parseNumberToken(s, /\d,\d/.test(s) && !s.includes('.') ? 'coma' : 'punto');
}
function colType(t: Table, j: number): ColType {
  let nums = 0, other = 0;
  for (const r of t.rows) {
    if (isMissing(r[j])) continue;
    if (numOf(r[j]) !== null) nums++;
    else other++;
  }
  if (!nums && !other) return 'vacia';
  return nums >= Math.max(1, other * 9) ? 'numerica' : 'categorica';
}

/** Historial para deshacer/rehacer (máx. 100 pasos). */
function useHistory(initial: Table) {
  const [state, set] = useState({ past: [] as Table[], present: initial, future: [] as Table[] });
  const commit = useCallback((t: Table) => set((s) => ({ past: [...s.past, s.present].slice(-100), present: t, future: [] })), []);
  const undo = () => set((s) => (s.past.length ? { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future] } : s));
  const redo = () => set((s) => (s.future.length ? { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1) } : s));
  const reset = (t: Table) => set({ past: [], present: t, future: [] });
  return { t: state.present, commit, undo, redo, reset, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}

const ROW_H = 34;

export default function DataExplorer() {
  const saved = useStore((s) => s.datasets);
  const method = useStore((s) => s.settings.quantileMethod);
  const first = builtinDatasets()[0];
  const h = useHistory({ name: first.name, columns: first.columns, rows: first.rows });
  const t = h.t;
  const [savedId, setSavedId] = useState<string | null>(null);
  const [sort, setSort] = useState<{ col: number; dir: 1 | -1 } | null>(null);
  const [filter, setFilter] = useState<{ col: number; op: '=' | '≠' | '>' | '<' | 'contiene' | 'faltante'; value: string } | null>(null);
  const [sel, setSel] = useState(0);
  const [sel2, setSel2] = useState<number | null>(null);
  const [paste, setPaste] = useState('');
  const [scope, setScope] = useState<M.VarKind>('muestral');
  const types = useMemo(() => t.columns.map((_, j) => colType(t, j)), [t]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !(e.target as HTMLElement).closest('input,textarea')) {
        if (e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); h.undo(); }
        if ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y') { e.preventDefault(); h.redo(); }
      }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  });

  // Vista: índices de filas tras filtrar y ordenar (los datos originales nunca se modifican por ello).
  const view = useMemo(() => {
    let idx = t.rows.map((_, i) => i);
    if (filter) {
      idx = idx.filter((i) => {
        const v = t.rows[i][filter.col];
        if (filter.op === 'faltante') return isMissing(v);
        if (isMissing(v)) return false;
        const n = numOf(v), fv = Number(filter.value.replace(',', '.'));
        switch (filter.op) {
          case '=': return v!.trim() === filter.value.trim() || (n !== null && n === fv);
          case '≠': return !(v!.trim() === filter.value.trim() || (n !== null && n === fv));
          case '>': return n !== null && n > fv;
          case '<': return n !== null && n < fv;
          case 'contiene': return v!.toLowerCase().includes(filter.value.toLowerCase());
        }
        return true;
      });
    }
    if (sort) {
      const { col, dir } = sort;
      idx.sort((a, b) => {
        const va = t.rows[a][col], vb = t.rows[b][col];
        if (isMissing(va)) return 1;
        if (isMissing(vb)) return -1;
        const na = numOf(va), nb = numOf(vb);
        if (na !== null && nb !== null) return (na - nb) * dir;
        return va!.localeCompare(vb!, 'es') * dir;
      });
    }
    return idx;
  }, [t, filter, sort]);

  const dupRows = useMemo(() => {
    const seen = new Map<string, number>();
    const d: number[] = [];
    t.rows.forEach((r, i) => {
      const key = JSON.stringify(r.slice(t.columns[0]?.toLowerCase() === 'id' ? 1 : 0));
      if (seen.has(key)) d.push(i);
      else seen.set(key, i);
    });
    return d;
  }, [t]);
  const missingByCol = t.columns.map((_, j) => t.rows.filter((r) => isMissing(r[j])).length);

  const setCell = (i: number, j: number, v: string) => {
    const rows = t.rows.map((r, k) => (k === i ? r.map((c, q) => (q === j ? (v === '' ? null : v) : c)) : r));
    h.commit({ ...t, rows });
  };
  const load = (d: { name: string; columns: string[]; rows: (string | null)[][] }, id: string | null = null) => {
    h.reset({ name: d.name, columns: [...d.columns], rows: d.rows.map((r) => [...r]) });
    setSavedId(id);
    setSort(null);
    setFilter(null);
    setSel(0);
    setSel2(null);
  };
  const importCsv = async () => {
    const f = await pickFile('.csv,.tsv,.txt,text/csv');
    if (!f) return;
    const rows = M.parseCSV(await f.text());
    if (!rows.length) return toast('El archivo está vacío');
    const width = Math.max(...rows.map((r) => r.length));
    load({ name: f.name.replace(/\.[^.]+$/, ''), columns: rows[0].map((c, i) => c || `col${i + 1}`).concat(Array(Math.max(0, width - rows[0].length)).fill('').map((_, i) => `col${rows[0].length + i + 1}`)), rows: rows.slice(1).map((r) => Array.from({ length: width }, (_, j) => (r[j] === undefined || r[j] === '' ? null : r[j]))) });
    toast(`Importadas ${rows.length - 1} filas y ${width} columnas`);
  };
  const applyPaste = () => {
    const rows = M.parseCSV(paste, paste.includes('\t') ? '\t' : undefined);
    if (rows.length < 1) return;
    const width = Math.max(...rows.map((r) => r.length));
    load({ name: 'Datos pegados', columns: rows[0].map((c, i) => c || `col${i + 1}`), rows: rows.slice(1).map((r) => Array.from({ length: width }, (_, j) => (r[j] === undefined || r[j] === '' ? null : r[j]))) });
    setPaste('');
  };
  const save = () => {
    const id = savedId ?? uid();
    setState((s) => ({ datasets: { ...s.datasets, [id]: { id, name: t.name, columns: t.columns, rows: t.rows, updated: Date.now() } } }));
    setSavedId(id);
    toast('Conjunto de datos guardado en este dispositivo');
  };

  // Virtualización: solo se dibujan las filas visibles.
  const scroller = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const viewportH = 420;
  const start = Math.max(0, Math.floor(scrollTop / ROW_H) - 5);
  const end = Math.min(view.length, start + Math.ceil(viewportH / ROW_H) + 10);

  const col = sel < t.columns.length ? sel : 0;
  const numVals = t.rows.map((r) => numOf(r[col])).filter((v): v is number => v !== null);
  const filteredNums = view.map((i) => numOf(t.rows[i][col])).filter((v): v is number => v !== null);
  const catVals = view.map((i) => t.rows[i][col]).filter((v): v is string => !isMissing(v));

  return (
    <>
      <PageHeader title="Explorador de datos" lead="Una pequeña hoja de cálculo estadística. Ordenar y filtrar solo cambian la vista; los datos nunca se modifican ni eliminan en silencio. Los valores faltantes (vacíos, NA) se distinguen siempre de los ceros." />
      <div className="card stack" style={{ marginBottom: 16 }}>
        <div className="row">
          <label className="field" style={{ minWidth: 240 }}><span>Conjunto de datos</span>
            <select className="input" value={savedId ? 's:' + savedId : ''} onChange={(e) => { const v = e.target.value; if (v.startsWith('b:')) { const d = builtinDatasets().find((x) => x.id === v.slice(2))!; load(d); } else if (v.startsWith('s:')) { const d = saved[v.slice(2)]; load(d, d.id); } }}>
              <option value="" disabled>{t.name}</option>
              <optgroup label="Precargados (simulados)">{builtinDatasets().map((d) => <option key={d.id} value={'b:' + d.id}>{d.name}</option>)}</optgroup>
              {Object.values(saved).length > 0 && <optgroup label="Guardados">{Object.values(saved).map((d) => <option key={d.id} value={'s:' + d.id}>{d.name}</option>)}</optgroup>}
            </select>
          </label>
          <label className="field" style={{ minWidth: 200 }}><span>Nombre</span><input className="input" value={t.name} onChange={(e) => h.commit({ ...t, name: e.target.value })} /></label>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <button className="btn small" onClick={h.undo} disabled={!h.canUndo} title="Deshacer (Ctrl/⌘ + Z)"><Icon name="undo" size={15} /> Deshacer</button>
          <button className="btn small" onClick={h.redo} disabled={!h.canRedo} title="Rehacer (Ctrl/⌘ + Mayús + Z)"><Icon name="redo" size={15} /> Rehacer</button>
          <button className="btn small" onClick={() => h.commit({ ...t, rows: [...t.rows, t.columns.map(() => null)] })}><Icon name="plus" size={15} /> Fila</button>
          <button className="btn small" onClick={() => h.commit({ ...t, columns: [...t.columns, `columna${t.columns.length + 1}`], rows: t.rows.map((r) => [...r, null]) })}><Icon name="plus" size={15} /> Columna</button>
          <button className="btn small" onClick={() => load({ name: 'Nueva tabla', columns: ['x', 'y'], rows: Array.from({ length: 5 }, () => [null, null]) })}>Nueva tabla</button>
          <button className="btn small" onClick={importCsv}><Icon name="upload" size={15} /> Importar CSV</button>
          <button className="btn small" onClick={() => downloadText(`${t.name}.csv`, M.toCSV([t.columns, ...t.rows]), 'text/csv')}><Icon name="download" size={15} /> CSV</button>
          <button className="btn small" onClick={() => downloadText(`${t.name}.json`, JSON.stringify(t.rows.map((r) => Object.fromEntries(t.columns.map((c, j) => [c, numOf(r[j]) ?? r[j]]))), null, 2), 'application/json')}><Icon name="download" size={15} /> JSON</button>
          <button className="btn small primary" onClick={save}>Guardar</button>
          {savedId && <button className="btn small ghost danger" onClick={() => { setState((s) => { const d = { ...s.datasets }; delete d[savedId]; return { datasets: d }; }); setSavedId(null); toast('Eliminado de los guardados'); }}>Eliminar guardado</button>}
        </div>
        <details>
          <summary style={{ cursor: 'pointer' }}>Pegar desde una hoja de cálculo</summary>
          <textarea className="input" style={{ marginTop: 8 }} rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Copia un rango (con encabezados) en Excel, Numbers o Google Sheets y pégalo aquí." />
          <button className="btn small" style={{ marginTop: 6 }} disabled={!paste.trim()} onClick={applyPaste}>Cargar datos pegados</button>
        </details>
      </div>

      <div className="row" style={{ marginBottom: 10 }}>
        <span className="chip">{t.rows.length} filas × {t.columns.length} columnas</span>
        {view.length !== t.rows.length && <span className="chip accent">Vista filtrada: {view.length} filas</span>}
        <span className={'chip' + (missingByCol.some((m) => m) ? ' warn' : '')}>Faltantes: {missingByCol.reduce((a, b) => a + b, 0)}</span>
        <span className={'chip' + (dupRows.length ? ' warn' : '')}>Filas duplicadas: {dupRows.length}</span>
        {dupRows.length > 0 && <button className="btn small" onClick={() => { if (confirm(`¿Eliminar ${dupRows.length} fila(s) duplicada(s)? Puedes deshacerlo.`)) h.commit({ ...t, rows: t.rows.filter((_, i) => !dupRows.includes(i)) }); }}>Eliminar duplicadas…</button>}
      </div>

      <div className="card flat stack" style={{ marginBottom: 12 }}>
        <div className="row">
          <span className="faint" style={{ fontWeight: 600 }}>Filtro:</span>
          <select className="input small" style={{ width: 'auto' }} value={filter?.col ?? ''} onChange={(e) => setFilter(e.target.value === '' ? null : { col: Number(e.target.value), op: filter?.op ?? '=', value: filter?.value ?? '' })} aria-label="Columna del filtro">
            <option value="">— sin filtro —</option>{t.columns.map((c, j) => <option key={j} value={j}>{c}</option>)}
          </select>
          {filter && (
            <>
              <select className="input small" style={{ width: 'auto' }} value={filter.op} onChange={(e) => setFilter({ ...filter, op: e.target.value as typeof filter.op })} aria-label="Condición">{['=', '≠', '>', '<', 'contiene', 'faltante'].map((o) => <option key={o}>{o}</option>)}</select>
              {filter.op !== 'faltante' && <input className="input small" style={{ width: 140 }} value={filter.value} onChange={(e) => setFilter({ ...filter, value: e.target.value })} aria-label="Valor" />}
              <button className="btn small ghost" onClick={() => setFilter(null)}>Quitar</button>
            </>
          )}
        </div>
      </div>

      <div className="table-wrap" ref={scroller} style={{ maxHeight: viewportH, overflow: 'auto' }} onScroll={(e) => setScrollTop((e.target as HTMLDivElement).scrollTop)}>
        <table className="data" style={{ tableLayout: 'fixed', minWidth: t.columns.length * 130 + 60 }}>
          <thead>
            <tr>
              <th style={{ width: 54 }}>#</th>
              {t.columns.map((c, j) => (
                <th key={j} style={{ width: 130, textAlign: 'left', background: j === sel ? 'color-mix(in srgb, var(--accent) 16%, var(--bg-sunken))' : undefined }}>
                  <div className="row" style={{ gap: 2, flexWrap: 'nowrap' }}>
                    <input className="input small" style={{ fontWeight: 650, minWidth: 0, padding: '2px 6px', minHeight: 26 }} value={c} aria-label={`Nombre de la columna ${j + 1}`} onChange={(e) => h.commit({ ...t, columns: t.columns.map((x, k) => (k === j ? e.target.value : x)) })} onFocus={() => setSel(j)} />
                    <button className="btn ghost icon small" style={{ minWidth: 24, padding: 2 }} aria-label={`Ordenar por ${c}`} title="Ordenar (vista)" onClick={() => setSort(sort?.col === j ? (sort.dir === 1 ? { col: j, dir: -1 } : null) : { col: j, dir: 1 })}>{sort?.col === j ? (sort.dir === 1 ? '↑' : '↓') : '↕'}</button>
                  </div>
                  <div className="faint" style={{ fontWeight: 500, fontSize: '0.72rem', cursor: 'pointer' }} onClick={() => setSel(j)}>{types[j] === 'numerica' ? 'cuantitativa' : types[j] === 'categorica' ? 'cualitativa' : 'vacía'}{missingByCol[j] ? ` · ${missingByCol[j]} NA` : ''}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {start > 0 && <tr style={{ height: start * ROW_H }}><td colSpan={t.columns.length + 1} /></tr>}
            {view.slice(start, end).map((i) => (
              <tr key={i} className={dupRows.includes(i) ? 'hl' : ''} style={{ height: ROW_H }}>
                <td className="faint" style={{ textAlign: 'left' }}>
                  {i + 1}
                  <button className="btn ghost icon small" style={{ minWidth: 20, padding: 0, marginLeft: 2 }} aria-label={`Eliminar fila ${i + 1}`} title="Eliminar fila" onClick={() => h.commit({ ...t, rows: t.rows.filter((_, k) => k !== i) })}>×</button>
                </td>
                {t.columns.map((_, j) => {
                  const v = t.rows[i][j];
                  return (
                    <td key={j} style={{ padding: 2, textAlign: 'left' }}>
                      <input className="input small" style={{ border: 0, background: isMissing(v) ? 'color-mix(in srgb, var(--warn) 12%, transparent)' : 'transparent', minHeight: 28, textAlign: types[j] === 'numerica' ? 'right' : 'left' }} value={v ?? ''} placeholder="NA" aria-label={`Fila ${i + 1}, ${t.columns[j]}`}
                        onChange={(e) => setCell(i, j, e.target.value)} onFocus={() => setSel(j)} />
                    </td>
                  );
                })}
              </tr>
            ))}
            {end < view.length && <tr style={{ height: (view.length - end) * ROW_H }}><td colSpan={t.columns.length + 1} /></tr>}
          </tbody>
        </table>
      </div>
      <p className="faint">Celdas vacías o «NA» = dato faltante (resaltado), distinto de 0. {view.length > 40 && 'La tabla está virtualizada: solo se dibujan las filas visibles.'}</p>

      <div className="grid two section">
        <div className="card stack">
          <div className="card-head">
            <h3>Columna: {t.columns[col]}</h3>
            <span className="chip">{types[col] === 'numerica' ? 'Cuantitativa' : types[col] === 'categorica' ? 'Cualitativa' : 'Vacía'}</span>
            <span className="grow" />
            {types[col] === 'numerica' && <Seg label="Tipo" value={scope} onChange={setScope} options={[{ value: 'muestral', label: 'Muestra' }, { value: 'poblacional', label: 'Población' }]} />}
          </div>
          <p className="faint" style={{ margin: 0 }}>Pulsa el encabezado de otra columna para analizarla. {view.length !== t.rows.length && 'El resumen usa la vista filtrada.'} {missingByCol[col] > 0 && `Se excluyen ${missingByCol[col]} valores faltantes.`}</p>
          {types[col] === 'numerica' && filteredNums.length > 0 && <StatsSummary xs={filteredNums} kind={scope} />}
          {types[col] === 'numerica' && numVals.length !== t.rows.length - missingByCol[col] && <Note kind="warning">Hay {t.rows.length - missingByCol[col] - numVals.length} valor(es) no numérico(s) en esta columna cuantitativa; se excluyen del cálculo.</Note>}
          {types[col] === 'categorica' && catVals.length > 0 && (
            <div className="table-wrap"><table className="data"><thead><tr><th>Categoría</th><th>fᵢ</th><th>hᵢ</th><th>%</th></tr></thead><tbody>{M.categoricalTable(catVals, 'frecuencia').map((r) => <tr key={r.value}><td>{r.value}</td><td>{r.fi}</td><td>{fmt(r.hi)}</td><td>{fmt(r.pi, 2)}</td></tr>)}</tbody></table></div>
          )}
        </div>
        <div className="stack">
          {types[col] === 'numerica' && filteredNums.length >= 2 && (() => { const g = M.groupedTable(filteredNums); return g.ok ? <HistogramChart rows={g.value.rows} title={`Histograma de ${t.columns[col]}`} height={250} /> : null; })()}
          {types[col] === 'numerica' && filteredNums.length >= 2 && <BoxPlot title={`Caja de ${t.columns[col]}`} groups={[{ label: t.columns[col], values: filteredNums, five: M.unwrap(M.fiveNumber(filteredNums, method)), mean: M.unwrap(M.mean(filteredNums)) }]} methodLabel={QUANTILE_METHODS.find((q) => q.id === method)!.name} />}
          {types[col] === 'categorica' && catVals.length > 0 && (() => { const ct = M.categoricalTable(catVals, 'frecuencia'); return <BarChart title={`Frecuencias de ${t.columns[col]}`} labels={ct.map((r) => r.value)} series={[{ label: 'Frecuencia', values: ct.map((r) => r.fi) }]} height={260} horizontalLabels={ct.length < 7} />; })()}
        </div>
      </div>

      <section className="card section stack">
        <h3>Comparar columnas</h3>
        <div className="row">
          <label className="field"><span>Columna cuantitativa</span><select className="input small" value={sel} onChange={(e) => setSel(Number(e.target.value))}>{t.columns.map((c, j) => <option key={j} value={j} disabled={types[j] !== 'numerica'}>{c}</option>)}</select></label>
          <label className="field"><span>Agrupar por / frente a</span><select className="input small" value={sel2 ?? ''} onChange={(e) => setSel2(e.target.value === '' ? null : Number(e.target.value))}><option value="">— elige —</option>{t.columns.map((c, j) => (j !== sel ? <option key={j} value={j}>{c} ({types[j] === 'numerica' ? 'cuant.' : 'cual.'})</option> : null))}</select></label>
        </div>
        {sel2 !== null && types[sel] === 'numerica' && types[sel2] === 'categorica' && (() => {
          const groups = new Map<string, number[]>();
          for (const i of view) { const g = t.rows[i][sel2], v = numOf(t.rows[i][sel]); if (!isMissing(g) && v !== null) { if (!groups.has(g!)) groups.set(g!, []); groups.get(g!)!.push(v); } }
          const gs = [...groups.entries()].filter(([, v]) => v.length > 0).slice(0, 8);
          return (
            <>
              <BoxPlot title={`${t.columns[sel]} según ${t.columns[sel2]}`} groups={gs.map(([k, v]) => ({ label: k, values: v, five: M.unwrap(M.fiveNumber(v, method)), mean: M.unwrap(M.mean(v)) }))} methodLabel={method} />
              <div className="table-wrap"><table className="data"><thead><tr><th>Grupo</th><th>n</th><th>Media</th><th>Mediana</th><th>s</th><th>CV</th></tr></thead><tbody>{gs.map(([k, v]) => { const cv = M.coefficientOfVariation(v, 'muestral'); return <tr key={k}><td>{k}</td><td>{v.length}</td><td>{fmt(M.unwrap(M.mean(v)))}</td><td>{fmt(M.unwrap(M.median(v)))}</td><td>{v.length > 1 ? fmt(M.unwrap(M.sd(v, 'muestral'))) : 'No definida'}</td><td>{cv.ok ? fmt(cv.value * 100, 2) + ' %' : '—'}</td></tr>; })}</tbody></table></div>
            </>
          );
        })()}
        {sel2 !== null && types[sel] === 'numerica' && types[sel2] === 'numerica' && (() => {
          const pts = view.map((i) => [numOf(t.rows[i][sel2]), numOf(t.rows[i][sel])]).filter((p) => p[0] !== null && p[1] !== null) as [number, number][];
          return pts.length >= 2 ? <ScatterChart title={`${t.columns[sel]} frente a ${t.columns[sel2]}`} xs={pts.map((p) => p[0])} ys={pts.map((p) => p[1])} xLabel={t.columns[sel2]} yLabel={t.columns[sel]} /> : <Note>No hay suficientes pares completos.</Note>;
        })()}
        {sel2 === null && <p className="faint" style={{ margin: 0 }}>Elige una columna cualitativa (para comparar grupos) o cuantitativa (para un diagrama de dispersión).</p>}
      </section>
    </>
  );
}
