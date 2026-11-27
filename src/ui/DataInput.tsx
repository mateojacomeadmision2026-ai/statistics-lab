/** Entrada de datos numéricos: escritura, pegado desde hojas de cálculo, CSV y generación aleatoria. */
import { useEffect, useState } from 'react';
import { parseNumbers, parseCSV, DecimalMode, ParsedNumbers, isMissingToken, parseNumberToken, detectDecimal } from '../core/math/parse';
import { createRng, randomSeed } from '../core/math/rng';
import { pickFile, Seg } from './controls';
import { Icon } from './Icon';

export function DataInput({ value, onChange, label = 'Datos', rows = 4, allowRandom = true }: { value: string; onChange: (text: string, parsed: ParsedNumbers) => void; label?: string; rows?: number; allowRandom?: boolean }) {
  const [mode, setMode] = useState<DecimalMode>('auto');
  const parsed = parseNumbers(value, mode);
  useEffect(() => {
    onChange(value, parseNumbers(value, mode));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);
  const importCSV = async () => {
    const f = await pickFile('.csv,.txt,.tsv,text/csv,text/plain');
    if (!f) return;
    const text = await f.text();
    const rowsCsv = parseCSV(text);
    // Se toma la primera columna con mayoría de valores numéricos.
    const dec = detectDecimal(text.includes(';') || text.includes('\t') ? text : text.replace(/,/g, ' '));
    let col = 0;
    for (let c = 0; c < (rowsCsv[0]?.length ?? 0); c++) {
      const nums = rowsCsv.slice(1).filter((r) => parseNumberToken(r[c] ?? '', dec) !== null).length;
      if (nums >= (rowsCsv.length - 1) / 2) { col = c; break; }
    }
    const header = rowsCsv[0] && parseNumberToken(rowsCsv[0][col] ?? '', dec) === null ? 1 : 0;
    const vals = rowsCsv.slice(header).map((r) => (r[col] ?? '').trim()).map((t) => (isMissingToken(t) ? 'NA' : t));
    const out = vals.join('\n');
    setMode(dec === 'coma' ? 'coma' : 'punto');
    onChange(out, parseNumbers(out, dec === 'coma' ? 'coma' : 'punto'));
  };
  const random = (kind: 'normal' | 'uniforme' | 'asimetrica') => {
    const r = createRng(randomSeed());
    const n = 30;
    const xs = Array.from({ length: n }, () => (kind === 'normal' ? r.normal(170, 8) : kind === 'uniforme' ? 150 + r.next() * 40 : 150 + -Math.log(1 - r.next()) * 10));
    const out = xs.map((x) => (Math.round(x * 10) / 10).toString()).join(', ');
    setMode('punto');
    onChange(out, parseNumbers(out, 'punto'));
  };
  return (
    <div className="stack" style={{ gap: 8 }}>
      <label className="field">
        <span>{label}</span>
        <textarea className="input" rows={rows} value={value} spellCheck={false} onChange={(e) => onChange(e.target.value, parseNumbers(e.target.value, mode))} placeholder="Ej.: 2, 4, 4, 6, 8  —  o pega una columna de una hoja de cálculo" aria-describedby="data-report" />
      </label>
      <div className="row" style={{ gap: 6 }}>
        <Seg label="Separador decimal" value={mode} onChange={setMode} options={[{ value: 'auto', label: 'Auto' }, { value: 'punto', label: '1.5' }, { value: 'coma', label: '1,5' }]} />
        <button className="btn small" onClick={importCSV}><Icon name="upload" size={15} /> CSV</button>
        {allowRandom && (
          <>
            <button className="btn small" onClick={() => random('normal')} title="30 datos aproximadamente normales">Aleatorios</button>
            <button className="btn small" onClick={() => random('asimetrica')} title="30 datos con asimetría positiva">Asimétricos</button>
          </>
        )}
      </div>
      <div id="data-report" className="faint" aria-live="polite">
        {parsed.values.length} valor{parsed.values.length === 1 ? '' : 'es'} numérico{parsed.values.length === 1 ? '' : 's'} · separador decimal: {parsed.decimal === 'coma' ? 'coma' : 'punto'}
        {parsed.missing > 0 && <> · <span style={{ color: 'var(--warn)' }}>{parsed.missing} faltante{parsed.missing > 1 ? 's' : ''} (excluido{parsed.missing > 1 ? 's' : ''}, no se cuentan como 0)</span></>}
        {parsed.invalid.length > 0 && <> · <span style={{ color: 'var(--bad)' }}>{parsed.invalid.length} no válido{parsed.invalid.length > 1 ? 's' : ''}: {parsed.invalid.slice(0, 5).map((i) => `«${i.token}»`).join(', ')}{parsed.invalid.length > 5 ? '…' : ''} (excluidos)</span></>}
      </div>
    </div>
  );
}
