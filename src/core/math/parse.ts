/**
 * Lectura de datos introducidos por el usuario: listas numéricas, CSV y texto pegado
 * desde hojas de cálculo. Nunca se descartan valores en silencio: los tokens no válidos
 * y los faltantes se informan por separado.
 */

export type DecimalMode = 'punto' | 'coma' | 'auto';

export interface ParsedNumbers {
  values: number[];
  invalid: { token: string; position: number }[];
  missing: number; // celdas vacías o marcadas como NA
  decimal: 'punto' | 'coma';
}

const MISSING = new Set(['', 'na', 'n/a', 'nan', 'null', '-', '—', '?', 'nd', 's/d']);

export function isMissingToken(t: string): boolean {
  return MISSING.has(t.trim().toLowerCase());
}

/**
 * Decide el separador decimal en modo automático:
 * - Si hay ';' o tabulaciones o saltos de línea con comas internas tipo "4,8" → coma decimal.
 * - Si las comas van seguidas de espacio ("2, 4, 6") → la coma separa datos.
 */
export function detectDecimal(text: string): 'punto' | 'coma' {
  if (/\d,\d/.test(text) && (/[;\t]/.test(text) || (!/,\s/.test(text) && /\s/.test(text.trim())))) return 'coma';
  return 'punto';
}

export function parseNumberToken(t: string, decimal: 'punto' | 'coma'): number | null {
  let s = t.trim().replace(/−/g, '-');
  if (decimal === 'coma') {
    // Punto como separador de miles solo si sigue el patrón 1.234.567(,89); si no, se acepta como decimal.
    if (/^[-+]?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else if (s.includes(',')) {
      if (s.includes('.')) return null;
      s = s.replace(',', '.');
    }
  }
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return null;
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
}

export function parseNumbers(text: string, mode: DecimalMode = 'auto'): ParsedNumbers {
  const decimal = mode === 'auto' ? detectDecimal(text) : mode;
  const sep = decimal === 'coma' ? /[;\s\t\n\r]+/ : /[,;\s\t\n\r]+/;
  const tokens = text.split(sep).filter((t) => t.length > 0);
  const values: number[] = [];
  const invalid: ParsedNumbers['invalid'] = [];
  let missing = 0;
  tokens.forEach((tok, i) => {
    if (isMissingToken(tok)) {
      missing++;
      return;
    }
    const v = parseNumberToken(tok, decimal);
    if (v === null) invalid.push({ token: tok, position: i + 1 });
    else values.push(v);
  });
  return { values, invalid, missing, decimal };
}

/** Lista de categorías (texto) separadas por comas, punto y coma o saltos de línea. */
export function parseCategories(text: string): string[] {
  return text
    .split(/[,;\n\r\t]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
}

/** Analizador CSV (RFC 4180) con comillas, separador configurable y detección automática. */
export function parseCSV(text: string, delimiter?: string): string[][] {
  const t = text.replace(/^﻿/, '');
  const firstLine = t.split(/\r?\n/)[0] ?? '';
  const d = delimiter ?? detectDelimiter(firstLine);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === '"') {
        if (t[i + 1] === '"') {
          field += '"';
          i++;
        } else q = false;
      } else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === d) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && t[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

export function detectDelimiter(line: string): string {
  const cands = ['\t', ';', ','];
  let best = ',';
  let bestN = 0;
  for (const c of cands) {
    const n = line.split(c).length - 1;
    if (n > bestN) {
      bestN = n;
      best = c;
    }
  }
  return best;
}

export function toCSV(rows: (string | number | null | undefined)[][], delimiter = ','): string {
  return rows
    .map((r) =>
      r
        .map((v) => {
          const s = v === null || v === undefined ? '' : String(v);
          return /[",\n\r;\t]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(delimiter),
    )
    .join('\n');
}
