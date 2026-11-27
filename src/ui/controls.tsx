import { ReactNode, useEffect, useId, useRef, useState } from 'react';
import { Icon } from './Icon';
import { Inline } from './Tex';
import type { Res } from '../core/math/result';
import { fmt } from '../core/math/format';
import { useStore } from '../storage/store';

export function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Slider({ label, value, min, max, step = 1, onChange, format }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; format?: (v: number) => string }) {
  const id = useId();
  return (
    <div className="slider">
      <label className="slider-top" htmlFor={id}>
        <span>{label}</span>
        <b>{format ? format(value) : fmt(value, 4)}</b>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-valuetext={format ? format(value) : String(value)} />
    </div>
  );
}

/** Campo numérico que acepta coma decimal; nunca convierte en silencio un texto inválido en 0. */
export function NumField({ label, value, onChange, min, max, step, integer, width, suffix }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; integer?: boolean; width?: number; suffix?: string }) {
  const [text, setText] = useState(fmtIn(value));
  const [bad, setBad] = useState(false);
  const last = useRef(value);
  useEffect(() => {
    if (value !== last.current) {
      setText(fmtIn(value));
      last.current = value;
    }
  }, [value]);
  return (
    <label className="field" style={width ? { width } : undefined}>
      <span>{label}</span>
      <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
        <input
          className={'input small' + (bad ? ' invalid' : '')}
          inputMode="decimal"
          value={text}
          aria-invalid={bad}
          onChange={(e) => {
            setText(e.target.value);
            const v = Number(e.target.value.replace(',', '.').replace('−', '-'));
            const valid = e.target.value.trim() !== '' && Number.isFinite(v) && (!integer || Number.isInteger(v)) && (min === undefined || v >= min) && (max === undefined || v <= max);
            setBad(!valid);
            if (valid) {
              last.current = v;
              onChange(v);
            }
          }}
          step={step}
        />
        {suffix && <span className="faint">{suffix}</span>}
      </span>
    </label>
  );
}
const fmtIn = (v: number) => (Number.isFinite(v) ? String(v).replace('.', ',') : '');

export function Tabs<T extends string>({ value, tabs, onChange }: { value: T; tabs: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Note({ kind = 'info', children }: { kind?: 'info' | 'warning' | 'tip' | 'extension' | 'error'; children: ReactNode }) {
  const icon = { info: 'info', warning: 'warn', tip: 'bulb', extension: 'layers', error: 'warn' }[kind];
  return (
    <div className={'note ' + kind} role={kind === 'error' || kind === 'warning' ? 'alert' : 'note'}>
      <Icon name={icon} size={18} />
      <div>{typeof children === 'string' ? <Inline text={children} /> : children}</div>
    </div>
  );
}

/** Celda de estadístico: muestra «no definido» con su motivo en lugar de un 0 falso. */
export function StatCell({ label, r, digits, suffix, value }: { label: ReactNode; r?: Res; value?: string; digits?: number; suffix?: string }) {
  const d = useStore((s) => s.settings.digits);
  if (value !== undefined)
    return (
      <div>
        <div className="s-l">{label}</div>
        <div className="s-v">{value}</div>
      </div>
    );
  return (
    <div title={r && !r.ok ? r.reason : r?.warnings?.join(' ')}>
      <div className="s-l">{label}</div>
      {r && r.ok ? (
        <div className="s-v">
          {fmt(r.value, digits ?? d)}
          {suffix}
          {r.warnings && <span title={r.warnings.join(' ')} style={{ color: 'var(--warn)', marginLeft: 4 }}>⚠</span>}
        </div>
      ) : (
        <div className="s-v undef">No definido</div>
      )}
    </div>
  );
}

export function Modal({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    setTimeout(() => ref.current?.querySelector<HTMLElement>('input,button,a,textarea,select')?.focus(), 10);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={label} ref={ref}>
        {children}
      </div>
    </div>
  );
}

// ───── Avisos breves ─────
let toastFn: ((m: string) => void) | null = null;
export function toast(msg: string) {
  toastFn?.(msg);
}
export function ToastHost() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    toastFn = (m) => {
      setMsg(m);
      clearTimeout(t);
      t = setTimeout(() => setMsg(null), 2600);
    };
    return () => {
      toastFn = null;
    };
  }, []);
  return msg ? (
    <div className="toast" role="status" aria-live="polite">
      {msg}
    </div>
  ) : null;
}

// ───── Utilidades de archivos ─────
export function downloadText(filename: string, text: string, mime = 'text/plain') {
  const blob = new Blob([text], { type: mime + ';charset=utf-8' });
  downloadBlob(filename, blob);
}
export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast('Copiado al portapapeles');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    toast('Copiado al portapapeles');
  }
}
export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = accept;
    i.onchange = () => resolve(i.files?.[0] ?? null);
    i.click();
  });
}

export function Progress({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="progress" role="progressbar" aria-label={label} aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: `${v * 100}%` }} />
    </div>
  );
}

export function PageHeader({ title, lead, actions }: { title: string; lead?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="row" style={{ alignItems: 'flex-start', marginBottom: 8 }}>
      <div style={{ flex: 1, minWidth: 240 }}>
        <h2 className="page-title">{title}</h2>
        {lead && <p className="lead">{lead}</p>}
      </div>
      {actions && <div className="row no-print">{actions}</div>}
    </div>
  );
}
