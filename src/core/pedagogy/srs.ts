/**
 * Repaso espaciado con el algoritmo SM-2 (Wozniak, 1987), ejecutado localmente.
 * Calidad de respuesta q ∈ {0..5}: 0–2 olvido, 3 difícil, 4 bien, 5 fácil.
 */
export interface SrsCard {
  ef: number;
  interval: number;
  reps: number;
  due: number;
  lapses: number;
}

const DAY = 86_400_000;

export function review<T extends SrsCard>(card: T, q: 0 | 1 | 2 | 3 | 4 | 5, now = Date.now()): T {
  let { ef, interval, reps, lapses } = card;
  if (q < 3) {
    reps = 0;
    interval = 1;
    lapses += 1;
  } else {
    reps += 1;
    interval = reps === 1 ? 1 : reps === 2 ? 6 : Math.round(interval * ef);
  }
  ef = Math.max(1.3, ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  return { ...card, ef, interval, reps, lapses, due: startOfDay(now) + interval * DAY };
}

export function newCardState(now = Date.now()): SrsCard {
  return { ef: 2.5, interval: 0, reps: 0, due: now, lapses: 0 };
}

export function startOfDay(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function isDue(c: SrsCard, now = Date.now()): boolean {
  return c.due <= now;
}

export function dayKey(t: number = Date.now()): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
