import type { WidgetId } from '../content/types';
import { lazy, Suspense } from 'react';

const W: Record<WidgetId, React.LazyExoticComponent<React.ComponentType<Record<string, unknown>>>> = {
  clasificador: lazy(() => import('./Classifier').then((m) => ({ default: m.ClassifierLab as React.ComponentType<Record<string, unknown>> }))),
  'simulador-muestreo': lazy(() => import('./sampling').then((m) => ({ default: m.SamplingSimulator as React.ComponentType<Record<string, unknown>> }))),
  'distribucion-muestral': lazy(() => import('./sampling').then((m) => ({ default: m.SamplingDistribution as React.ComponentType<Record<string, unknown>> }))),
  tcl: lazy(() => import('./sampling').then((m) => ({ default: ((p: Record<string, unknown>) => <m.SamplingDistribution {...p} clt />) as React.ComponentType<Record<string, unknown>> }))),
  'generador-tablas': lazy(() => import('./stats-widgets').then((m) => ({ default: m.TableGenerator as React.ComponentType<Record<string, unknown>> }))),
  'galeria-graficas': lazy(() => import('./stats-widgets').then((m) => ({ default: m.ChartGallery as React.ComponentType<Record<string, unknown>> }))),
  'histograma-intervalos': lazy(() => import('./stats-widgets').then((m) => ({ default: m.HistogramIntervals as React.ComponentType<Record<string, unknown>> }))),
  'medidas-arrastrables': lazy(() => import('./stats-widgets').then((m) => ({ default: m.DraggableMeasures as React.ComponentType<Record<string, unknown>> }))),
  'cuantiles-metodos': lazy(() => import('./stats-widgets').then((m) => ({ default: m.QuantileMethodsWidget as React.ComponentType<Record<string, unknown>> }))),
  'tabla-varianza': lazy(() => import('./stats-widgets').then((m) => ({ default: m.VarianceTable as React.ComponentType<Record<string, unknown>> }))),
  'misma-media': lazy(() => import('./stats-widgets').then((m) => ({ default: m.SameMeanWidget as React.ComponentType<Record<string, unknown>> }))),
  transformaciones: lazy(() => import('./stats-widgets').then((m) => ({ default: m.TransformWidget as React.ComponentType<Record<string, unknown>> }))),
  convergencia: lazy(() => import('./prob-widgets').then((m) => ({ default: m.ConvergenceWidget as React.ComponentType<Record<string, unknown>> }))),
  venn: lazy(() => import('./prob-widgets').then((m) => ({ default: m.VennWidget as React.ComponentType<Record<string, unknown>> }))),
  arbol: lazy(() => import('./prob-widgets').then((m) => ({ default: m.TreeWidget as React.ComponentType<Record<string, unknown>> }))),
  'espacio-dados': lazy(() => import('./prob-widgets').then((m) => ({ default: m.DiceSpaceWidget as React.ComponentType<Record<string, unknown>> }))),
  distribucion: lazy(() => import('./prob-widgets').then((m) => ({ default: ((p: Record<string, unknown>) => <m.DistributionExplorer initial={(p.dist as never) ?? 'normal'} compact />) as React.ComponentType<Record<string, unknown>> }))),
};

export function Widget({ id, props }: { id: WidgetId; props?: Record<string, unknown> }) {
  const C = W[id];
  if (!C) return null;
  return (
    <Suspense fallback={<div className="empty">Cargando visualización…</div>}>
      <C {...(props ?? {})} />
    </Suspense>
  );
}
