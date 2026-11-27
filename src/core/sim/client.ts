/** Cliente del Web Worker de simulación, con alternativa en el hilo principal. */
import { runSimulation, SimRequest, SimResult } from './engine';

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, { resolve: (r: { result: SimResult; ms: number }) => void; reject: (e: Error) => void }>();

function getWorker(): Worker | null {
  if (worker) return worker;
  try {
    worker = new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      const { id, result, error, ms } = e.data;
      const p = pending.get(id);
      if (!p) return;
      pending.delete(id);
      if (error) p.reject(new Error(error));
      else p.resolve({ result, ms });
    };
    worker.onerror = () => {
      worker = null;
    };
    return worker;
  } catch {
    return null;
  }
}

export const MAX_REPS = 100_000;

export function simulate(req: SimRequest): Promise<{ result: SimResult; ms: number; inWorker: boolean }> {
  const r = { ...req, reps: Math.max(1, Math.min(MAX_REPS, Math.round(req.reps))) } as SimRequest;
  const w = getWorker();
  if (!w) {
    return new Promise((resolve) => {
      setTimeout(() => {
        const t0 = performance.now();
        const result = runSimulation(r);
        resolve({ result, ms: performance.now() - t0, inWorker: false });
      }, 0);
    });
  }
  const id = ++seq;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve: (x) => resolve({ ...x, inWorker: true }), reject });
    w.postMessage({ id, req: r });
  });
}
