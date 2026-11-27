/** Renderizado de fórmulas con KaTeX (incluido en el paquete: sin CDN) y texto enriquecido mínimo. */
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { Fragment, memo, ReactNode } from 'react';
import { href } from './router';

const cache = new Map<string, string>();
function render(tex: string, display: boolean): string {
  const k = (display ? 'D' : 'I') + tex;
  let h = cache.get(k);
  if (!h) {
    h = katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: 'ignore', output: 'htmlAndMathml' });
    cache.set(k, h);
  }
  return h;
}

export const Tex = memo(function Tex({ tex, display = false, label }: { tex: string; display?: boolean; label?: string }) {
  return <span className={display ? 'tex-d' : 'tex-i'} aria-label={label} dangerouslySetInnerHTML={{ __html: render(tex, display) }} />;
});

/** Texto en línea: **negrita**, $LaTeX$, `código` y [enlaces](#/ruta). */
export function Inline({ text }: { text: string }): ReactNode {
  const parts: ReactNode[] = [];
  const re = /(\$[^$]+\$|\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const s = m[0];
    if (s.startsWith('$')) parts.push(<Tex key={i++} tex={s.slice(1, -1)} />);
    else if (s.startsWith('**')) parts.push(<strong key={i++}>{s.slice(2, -2)}</strong>);
    else if (s.startsWith('`')) parts.push(<code key={i++}>{s.slice(1, -1)}</code>);
    else {
      const mm = /\[([^\]]+)\]\(([^)]+)\)/.exec(s)!;
      parts.push(<a key={i++} href={mm[2].startsWith('/') ? href(mm[2]) : mm[2]}>{mm[1]}</a>);
    }
    last = m.index + s.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

/** Bloques: párrafos, saltos de línea y tablas markdown simples (| a | b |). */
export function Rich({ text }: { text: string }) {
  const blocks = text.split(/\n\n+/);
  return (
    <>
      {blocks.map((b, bi) => {
        const lines = b.split('\n');
        if (lines.length >= 2 && lines.every((l) => l.trim().startsWith('|'))) {
          const rows = lines.filter((l) => !/^\|\s*-+/.test(l.trim())).map((l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
          return (
            <div className="md-table" key={bi}>
              <table>
                <tbody>
                  {rows.map((r, ri) => (
                    <tr key={ri}>{r.map((c, ci) => (ri === 0 ? <th key={ci}><Inline text={c} /></th> : <td key={ci}><Inline text={c} /></td>))}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return (
          <p key={bi} style={{ margin: '0 0 10px' }}>
            {lines.map((l, li) => (
              <Fragment key={li}>
                {li > 0 && <br />}
                <Inline text={l} />
              </Fragment>
            ))}
          </p>
        );
      })}
    </>
  );
}
