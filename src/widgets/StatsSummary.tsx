import * as M from '../core/math';
import { StatCell } from '../ui/controls';
import { useStore } from '../storage/store';
import { QUANTILE_METHODS } from '../core/math/quantiles';
import { fmt } from '../core/math/format';

/** Resumen estadístico completo de un conjunto de datos, con la convención de cuantiles activa. */
export function StatsSummary({ xs, kind = 'muestral', compact }: { xs: number[]; kind?: M.VarKind; compact?: boolean }) {
  const method = useStore((s) => s.settings.quantileMethod);
  const mode = M.mode(xs);
  const five = M.fiveNumber(xs, method);
  const q = (p: number) => M.quantile(xs, p, method);
  const mInfo = QUANTILE_METHODS.find((m) => m.id === method)!;
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="stat-grid">
        <StatCell label="n" value={String(xs.length)} />
        <StatCell label="Media" r={M.mean(xs)} />
        <StatCell label="Mediana" r={M.median(xs)} />
        <StatCell label="Moda" value={mode.ok ? (mode.value.kind === 'sin-moda' ? 'Sin moda' : mode.value.modes.slice(0, 4).map((x) => fmt(x)).join('; ') + (mode.value.modes.length > 4 ? '…' : '')) : 'No definida'} />
        <StatCell label="Mínimo" r={M.min(xs)} />
        <StatCell label="Máximo" r={M.max(xs)} />
        <StatCell label="Rango" r={M.range(xs)} />
        <StatCell label={kind === 'muestral' ? 'Varianza s²' : 'Varianza σ²'} r={M.variance(xs, kind)} />
        <StatCell label={kind === 'muestral' ? 'Desv. estándar s' : 'Desv. estándar σ'} r={M.sd(xs, kind)} />
        {!compact && <StatCell label={kind === 'muestral' ? 'Varianza σ² (÷N)' : 'Varianza s² (÷(n−1))'} r={M.variance(xs, kind === 'muestral' ? 'poblacional' : 'muestral')} />}
        <StatCell label="CV" r={(() => { const c = M.coefficientOfVariation(xs, kind); return c.ok ? { ...c, value: c.value * 100 } : c; })()} suffix=" %" />
        {!compact && <StatCell label="DAM" r={M.meanAbsoluteDeviation(xs)} />}
        <StatCell label="Q₁" r={q(0.25)} />
        <StatCell label="Q₃" r={q(0.75)} />
        <StatCell label="RIC" r={five.ok ? M.ok(five.value.iqr) : five} />
        {!compact && <StatCell label="P₁₀" r={q(0.1)} />}
        {!compact && <StatCell label="P₉₀" r={q(0.9)} />}
        {!compact && <StatCell label="Media geométrica" r={M.geometricMean(xs)} />}
        {!compact && <StatCell label="Media recortada 10 %" r={(() => { const t = M.trimmedMean(xs, 0.1); return t.ok ? M.ok(t.value.value) : t; })()} />}
        <StatCell label="Atípicos (1,5·RIC)" value={five.ok ? (five.value.outliers.length ? five.value.outliers.slice(0, 5).map((x) => fmt(x)).join('; ') : 'Ninguno') : '—'} />
      </div>
      <p className="faint" style={{ margin: 0 }}>
        Cuantiles: {mInfo.name} ({mInfo.usedBy}). Varianza y DE {kind === 'muestral' ? 'muestrales (÷ n − 1)' : 'poblacionales (÷ N)'}. Cambia la convención en Configuración.
      </p>
      {xs.length === 1 && <p className="faint" style={{ color: 'var(--warn)', margin: 0 }}>Con un solo dato, la varianza muestral no está definida (n − 1 = 0).</p>}
    </div>
  );
}
