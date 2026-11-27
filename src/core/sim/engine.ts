/**
 * Motor de simulación: funciones puras y reproducibles (semilla) para experimentos masivos.
 * Se ejecutan en un Web Worker para no bloquear la interfaz.
 */
import { createRng } from '../math/rng';

export interface Trace {
  n: number[];
  freq: number[]; // frecuencia relativa acumulada del suceso de interés
}

function traceRecorder(total: number, points = 300) {
  const every = Math.max(1, Math.floor(total / points));
  const n: number[] = [];
  const freq: number[] = [];
  return {
    push(i: number, hits: number) {
      const k = i + 1;
      if (k <= 50 || k % every === 0 || k === total) {
        n.push(k);
        freq.push(hits / k);
      }
    },
    get: (): Trace => ({ n, freq }),
  };
}

export type SimRequest =
  | { kind: 'monedas'; reps: number; coins: number; pHeads: number; target: number; seed: string }
  | { kind: 'dados'; reps: number; dice: number; faces: number; weights: number[] | null; targetSum: number; seed: string }
  | { kind: 'cartas'; reps: number; draws: number; replace: boolean; event: 'corazon' | 'as' | 'figura' | 'mismo-palo' | 'par'; seed: string }
  | { kind: 'urna'; reps: number; colors: { name: string; count: number }[]; draws: number; replace: boolean; targetColor: number; targetCount: number; seed: string }
  | { kind: 'ruleta'; reps: number; weights: number[]; target: number; seed: string }
  | { kind: 'monty'; reps: number; doors: number; seed: string }
  | { kind: 'cumpleanos'; reps: number; people: number; seed: string }
  | { kind: 'medias'; reps: number; population: number[]; n: number; replace: boolean; seed: string };

export type SimResult =
  | { kind: 'monedas'; counts: number[]; hits: number; trace: Trace }
  | { kind: 'dados'; counts: Record<number, number>; hits: number; trace: Trace; faceCounts: number[] }
  | { kind: 'cartas'; hits: number; trace: Trace }
  | { kind: 'urna'; hits: number; trace: Trace; colorCounts: number[] }
  | { kind: 'ruleta'; counts: number[]; trace: Trace }
  | { kind: 'monty'; stayWins: number; switchWins: number; traceStay: Trace; traceSwitch: Trace }
  | { kind: 'cumpleanos'; hits: number; trace: Trace }
  | { kind: 'medias'; means: number[] };

const SUITS = ['♠', '♥', '♦', '♣'];
export const DECK = SUITS.flatMap((s) => ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].map((r) => ({ suit: s, rank: r })));

export function runSimulation(req: SimRequest): SimResult {
  const rng = createRng(req.seed);
  switch (req.kind) {
    case 'monedas': {
      const counts = Array(req.coins + 1).fill(0);
      const tr = traceRecorder(req.reps);
      let hits = 0;
      for (let i = 0; i < req.reps; i++) {
        let h = 0;
        for (let c = 0; c < req.coins; c++) if (rng.next() < req.pHeads) h++;
        counts[h]++;
        if (h === req.target) hits++;
        tr.push(i, hits);
      }
      return { kind: 'monedas', counts, hits, trace: tr.get() };
    }
    case 'dados': {
      const counts: Record<number, number> = {};
      const faceCounts = Array(req.faces).fill(0);
      const tr = traceRecorder(req.reps);
      let hits = 0;
      const w = req.weights;
      for (let i = 0; i < req.reps; i++) {
        let s = 0;
        for (let d = 0; d < req.dice; d++) {
          const f = w ? rng.categorical(w) + 1 : rng.int(1, req.faces);
          faceCounts[f - 1]++;
          s += f;
        }
        counts[s] = (counts[s] ?? 0) + 1;
        if (s === req.targetSum) hits++;
        tr.push(i, hits);
      }
      return { kind: 'dados', counts, hits, trace: tr.get(), faceCounts };
    }
    case 'cartas': {
      const tr = traceRecorder(req.reps);
      let hits = 0;
      const idx = DECK.map((_, i) => i);
      for (let i = 0; i < req.reps; i++) {
        const hand: number[] = [];
        if (req.replace) for (let d = 0; d < req.draws; d++) hand.push(rng.int(0, 51));
        else {
          // Fisher–Yates parcial
          for (let d = 0; d < req.draws; d++) {
            const j = d + Math.floor(rng.next() * (52 - d));
            [idx[d], idx[j]] = [idx[j], idx[d]];
            hand.push(idx[d]);
          }
        }
        const cards = hand.map((h) => DECK[h]);
        let ok = false;
        switch (req.event) {
          case 'corazon': ok = cards.every((c) => c.suit === '♥'); break;
          case 'as': ok = cards.some((c) => c.rank === 'A'); break;
          case 'figura': ok = cards.every((c) => ['J', 'Q', 'K'].includes(c.rank)); break;
          case 'mismo-palo': ok = cards.every((c) => c.suit === cards[0].suit); break;
          case 'par': ok = new Set(cards.map((c) => c.rank)).size < cards.length; break;
        }
        if (ok) hits++;
        tr.push(i, hits);
      }
      return { kind: 'cartas', hits, trace: tr.get() };
    }
    case 'urna': {
      const tr = traceRecorder(req.reps);
      let hits = 0;
      const colorCounts = req.colors.map(() => 0);
      const base = req.colors.map((c) => c.count);
      for (let i = 0; i < req.reps; i++) {
        const cnt = [...base];
        let got = 0;
        for (let d = 0; d < req.draws; d++) {
          const c = rng.categorical(cnt);
          colorCounts[c]++;
          if (c === req.targetColor) got++;
          if (!req.replace) cnt[c]--;
        }
        if (got === req.targetCount) hits++;
        tr.push(i, hits);
      }
      return { kind: 'urna', hits, trace: tr.get(), colorCounts };
    }
    case 'ruleta': {
      const counts = req.weights.map(() => 0);
      const tr = traceRecorder(req.reps);
      for (let i = 0; i < req.reps; i++) {
        counts[rng.categorical(req.weights)]++;
        tr.push(i, counts[req.target]);
      }
      return { kind: 'ruleta', counts, trace: tr.get() };
    }
    case 'monty': {
      const a = traceRecorder(req.reps);
      const b = traceRecorder(req.reps);
      let stay = 0;
      let sw = 0;
      for (let i = 0; i < req.reps; i++) {
        const car = rng.int(0, req.doors - 1);
        const pick = rng.int(0, req.doors - 1);
        // El presentador abre todas las demás puertas sin premio excepto una.
        let other: number;
        if (pick === car) {
          do other = rng.int(0, req.doors - 1);
          while (other === pick);
        } else other = car;
        if (pick === car) stay++;
        if (other === car) sw++;
        a.push(i, stay);
        b.push(i, sw);
      }
      return { kind: 'monty', stayWins: stay, switchWins: sw, traceStay: a.get(), traceSwitch: b.get() };
    }
    case 'cumpleanos': {
      const tr = traceRecorder(req.reps);
      let hits = 0;
      const seen = new Uint32Array(365);
      for (let i = 0; i < req.reps; i++) {
        const mark = i + 1;
        let dup = false;
        for (let p = 0; p < req.people && !dup; p++) {
          const d = rng.int(0, 364);
          if (seen[d] === mark) dup = true;
          seen[d] = mark;
        }
        if (dup) hits++;
        tr.push(i, hits);
      }
      return { kind: 'cumpleanos', hits, trace: tr.get() };
    }
    case 'medias': {
      const P = req.population;
      const N = P.length;
      const means: number[] = [];
      const idx = P.map((_, i) => i);
      for (let i = 0; i < req.reps; i++) {
        let s = 0;
        if (req.replace) for (let k = 0; k < req.n; k++) s += P[rng.int(0, N - 1)];
        else
          for (let k = 0; k < req.n; k++) {
            const j = k + Math.floor(rng.next() * (N - k));
            [idx[k], idx[j]] = [idx[j], idx[k]];
            s += P[idx[k]];
          }
        means.push(s / req.n);
      }
      return { kind: 'medias', means };
    }
  }
}
