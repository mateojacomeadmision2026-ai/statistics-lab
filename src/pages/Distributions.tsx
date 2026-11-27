import { DistributionExplorer } from '../widgets/prob-widgets';
import { PageHeader, Note } from '../ui/controls';
import { useRoute } from '../ui/router';
import type { DistId } from '../core/math/distributions';

export default function Distributions() {
  const route = useRoute();
  const d = (route.query.get('d') as DistId) ?? 'normal';
  return (
    <>
      <PageHeader title="Explorador de distribuciones" lead="Bernoulli, binomial, uniforme discreta, uniforme continua, normal y Poisson. Modifica los parámetros, compara masa, densidad y acumulada, sombrea áreas de probabilidad y simula datos." />
      <Note kind="extension">Las distribuciones de probabilidad son una ampliación pedagógica del bloque «Introducción a la probabilidad».</Note>
      <DistributionExplorer initial={d} />
    </>
  );
}
