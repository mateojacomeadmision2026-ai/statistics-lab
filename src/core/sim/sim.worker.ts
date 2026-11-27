/// <reference lib="webworker" />
import { runSimulation, SimRequest } from './engine';

self.onmessage = (e: MessageEvent<{ id: number; req: SimRequest }>) => {
  const { id, req } = e.data;
  try {
    const t0 = performance.now();
    const result = runSimulation(req);
    (self as unknown as Worker).postMessage({ id, result, ms: performance.now() - t0 });
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: String(err) });
  }
};
