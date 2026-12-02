import { describe, it, expect, vi } from 'vitest';
import { MODULES, LESSONS, FORMULAS, GLOSSARY } from '../src/content';
import { TEMPLATES } from '../src/core/exercises/generators';
import { EXPERIMENTS } from '../src/pages/lab/experiments-meta';
import { ERROR_CATALOG, ask, recommendations, recommendedLevel } from '../src/core/pedagogy/tutor';
import * as S from '../src/core/math/solver';
import * as M from '../src/core/math';
import { runSimulation } from '../src/core/sim/engine';
import { review, newCardState } from '../src/core/pedagogy/srs';
import { migrate, validateBackup, initialState, SCHEMA_VERSION, flush, getState, onSaveStatus, restoreBackup, setState, type SaveStatus } from '../src/storage/store';

describe('Integridad del contenido', () => {
  it('seis módulos obligatorios con lecciones', () => {
    expect(MODULES.map((m) => m.id)).toEqual([1, 2, 3, 4, 5, 6]);
    for (const m of MODULES) expect(m.lessons.filter((l) => !l.extension).length).toBeGreaterThan(2);
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
  });
  it('todas las referencias internas existen', () => {
    const lessonIds = new Set(LESSONS.map((l) => l.id));
    const tplIds = new Set(TEMPLATES.map((t) => t.id));
    const fIds = new Set(FORMULAS.map((f) => f.id));
    for (const t of TEMPLATES) if (t.lesson) expect(lessonIds.has(t.lesson), t.id).toBe(true);
    for (const l of LESSONS) {
      for (const f of l.formulas ?? []) expect(fIds.has(f), `${l.id}→${f}`).toBe(true);
      for (const b of l.blocks) {
        if (b.t === 'practice') for (const t of b.templates) expect(tplIds.has(t), `${l.id}→${t}`).toBe(true);
        if (b.t === 'formula' && b.formulaId) expect(fIds.has(b.formulaId), `${l.id}→${b.formulaId}`).toBe(true);
      }
    }
    for (const f of FORMULAS) if (f.lesson) expect(lessonIds.has(f.lesson), f.id).toBe(true);
    for (const g of GLOSSARY) if (g.lesson) expect(lessonIds.has(g.lesson), g.term).toBe(true);
    for (const e of EXPERIMENTS) expect(lessonIds.has(e.lesson), e.id).toBe(true);
    for (const e of Object.values(ERROR_CATALOG)) {
      expect(lessonIds.has(e.lesson), e.tag).toBe(true);
      for (const p of e.practice) expect(tplIds.has(p), `${e.tag}→${p}`).toBe(true);
    }
  });
  it('diez experimentos con pregunta, predicciones y conclusión', () => {
    expect(EXPERIMENTS.length).toBe(10);
    for (const e of EXPERIMENTS) expect(e.correct).toBeLessThan(e.predictions.length);
  });
  it('los distractores etiquetados apuntan a errores del catálogo', () => {
    // (las etiquetas de los ejercicios deben ser reconocibles por el tutor)
    const tags = new Set(Object.keys(ERROR_CATALOG));
    for (const t of TEMPLATES) for (let i = 0; i < Math.min(3, t.count); i++) {
      const e = t.make(M.createRng(t.id + i), i);
      for (const tr of e.traps ?? []) expect(tags.has(tr.tag), `${t.id}: ${tr.tag}`).toBe(true);
    }
  });
});

describe('La calculadora usa exactamente el motor (resultados idénticos)', () => {
  const xs = [2, 4, 4, 6, 8];
  const val = (r: S.SolveResult) => (r.ok ? Number(r.sol.result.value) : NaN);
  it('media, varianza, desviación', () => {
    expect(val(S.solveMean(xs, 'muestra'))).toBe(M.unwrap(M.mean(xs)));
    expect(val(S.solveVariance(xs, 'muestra'))).toBe(M.unwrap(M.variance(xs, 'muestral')));
    expect(val(S.solveVariance(xs, 'poblacion'))).toBe(M.unwrap(M.variance(xs, 'poblacional')));
    expect(val(S.solveVariance(xs, 'poblacion', true))).toBe(M.unwrap(M.sd(xs, 'poblacional')));
  });
  it('cuantil según convención', () => {
    for (const q of M.QUANTILE_METHODS) expect(val(S.solveQuantile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.25, q.id))).toBe(M.unwrap(M.quantile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.25, q.id)));
  });
  it('rechaza entradas inválidas sin devolver 0', () => {
    expect(S.solveMean([], 'muestra').ok).toBe(false);
    expect(S.solveVariance([5], 'muestra').ok).toBe(false);
    expect(S.solveProbability('union', 1.3, 0.2, 0.1).ok).toBe(false);
    expect(S.solveFrequencyTable([1, 2], [3, -1], 'muestra').ok).toBe(false);
    expect(S.solveCV([-1, 1], 'muestra').ok).toBe(false);
  });
  it('tabla de frecuencias coincide con datos expandidos', () => {
    const r = S.solveFrequencyTable([2, 4, 6, 8], [1, 2, 1, 1], 'muestra');
    expect(r.ok && r.sol.result.value).toBeCloseTo(4.8, 12);
    expect(r.ok && (r.sol.extra![0].value as number)).toBeCloseTo(5.2, 12);
  });
  it('Bayes y combinatoria', () => {
    const b = S.solveBayes([0.01, 0.99], [0.9, 0.09], ['E', 'S']);
    expect(b.ok && b.sol.result.value).toBeCloseTo(0.0917431, 6);
    const c = S.solveCombinatorics('combinaciones', 52, 5);
    expect(c.ok && c.sol.result.value).toBe('2598960');
  });
});

describe('Motor de simulación', () => {
  it('Monty Hall: cambiar gana ≈ 2/3', () => {
    const r = runSimulation({ kind: 'monty', reps: 30000, doors: 3, seed: 'm' });
    if (r.kind !== 'monty') throw 0;
    expect(r.switchWins / 30000).toBeCloseTo(2 / 3, 1);
    expect(r.stayWins + r.switchWins).toBe(30000);
  });
  it('cumpleaños con 23 personas ≈ 0,507', () => {
    const r = runSimulation({ kind: 'cumpleanos', reps: 20000, people: 23, seed: 'c' });
    if (r.kind !== 'cumpleanos') throw 0;
    expect(Math.abs(r.hits / 20000 - 0.5073)).toBeLessThan(0.02);
  });
  it('dos dados: suma 7 ≈ 1/6 y reproducible', () => {
    const a = runSimulation({ kind: 'dados', reps: 60000, dice: 2, faces: 6, weights: null, targetSum: 7, seed: 'd' });
    const b = runSimulation({ kind: 'dados', reps: 60000, dice: 2, faces: 6, weights: null, targetSum: 7, seed: 'd' });
    if (a.kind !== 'dados' || b.kind !== 'dados') throw 0;
    expect(a.hits).toBe(b.hits);
    expect(Math.abs(a.hits / 60000 - 1 / 6)).toBeLessThan(0.01);
  });
  it('cartas sin reemplazo: dos corazones ≈ 13·12/(52·51)', () => {
    const r = runSimulation({ kind: 'cartas', reps: 50000, draws: 2, replace: false, event: 'corazon', seed: 'k' });
    if (r.kind !== 'cartas') throw 0;
    expect(Math.abs(r.hits / 50000 - (13 * 12) / (52 * 51))).toBeLessThan(0.006);
  });
  it('urna hipergeométrica', () => {
    const r = runSimulation({ kind: 'urna', reps: 50000, colors: [{ name: 'R', count: 5 }, { name: 'A', count: 3 }], draws: 2, replace: false, targetColor: 0, targetCount: 2, seed: 'u' });
    if (r.kind !== 'urna') throw 0;
    expect(Math.abs(r.hits / 50000 - (5 * 4) / (8 * 7))).toBeLessThan(0.01);
  });
});

describe('Tutor, repaso espaciado y almacenamiento', () => {
  it('el tutor responde a confusiones y reconoce sus límites', () => {
    expect(ask('diferencia entre media y mediana').best?.id).toBe('c-media-mediana');
    expect(ask('independientes y excluyentes').best?.id).toBe('c-indep-excl');
    expect(ask('¿cuándo divido entre n-1 en la varianza?').confident).toBe(true);
    expect(ask('receta de paella valenciana').confident).toBe(false);
  });
  it('recomendaciones basadas en actividad real', () => {
    const recs = recommendations({ attempts: [], errorLog: [], lessonsCompleted: {}, lessonsVisited: {}, diagnostic: null, dueCards: 3 });
    expect(recs.some((r) => r.kind === 'diagnostico')).toBe(true);
    expect(recs.some((r) => r.kind === 'repaso')).toBe(true);
    const att = Array.from({ length: 6 }, (_, i) => ({ id: 'x' + i, topic: 'media', module: 4, correct: true, ts: i, timeMs: 1, source: 'banco' as const, level: 2 }));
    expect(recommendedLevel(att, 'media')).toBe(3);
  });
  it('SM-2: olvidar reinicia; acertar alarga el intervalo', () => {
    let c = newCardState(0);
    c = review(c, 4, 0); expect(c.interval).toBe(1);
    c = review(c, 4, 0); expect(c.interval).toBe(6);
    c = review(c, 5, 0); expect(c.interval).toBeGreaterThan(6);
    c = review(c, 0, 0); expect(c.interval).toBe(1); expect(c.lapses).toBe(1);
  });
  it('migración de esquema y validación de copias', () => {
    const old = { schemaVersion: 1, progress: { lessonsCompleted: { a: 1 }, attempts: [] }, favorites: { formulas: ['media'] } };
    const m = migrate(old as never);
    expect(m.schemaVersion).toBe(SCHEMA_VERSION);
    expect(m.progress.experimentsDone).toEqual({});
    expect(m.favorites.glossary).toEqual([]);
    expect(m.progress.lessonsCompleted).toEqual({ a: 1 });
    expect(validateBackup('no json').ok).toBe(false);
    expect(validateBackup(JSON.stringify({ app: 'otra' })).ok).toBe(false);
    const invalid = { app: 'statistics-lab', data: { progress: { attempts: null } } };
    expect(validateBackup(JSON.stringify(invalid)).ok).toBe(false);
    expect(validateBackup(JSON.stringify({ app: 'statistics-lab', data: old })).ok).toBe(true);
    const ok = validateBackup(JSON.stringify({ app: 'statistics-lab', data: initialState() }));
    expect(ok.ok).toBe(true);
  });
});

it('conserva cambios pendientes tras un aborto y rechaza una restauración fallida', async () => {
  let abort = true;
  const persisted = new Map<string, unknown>();
  vi.stubGlobal('indexedDB', {
    open() {
      const request = {
        onsuccess: () => {},
        result: {
          transaction() {
            const pending = new Map<string, unknown>();
            const tx = {
              onabort: () => {},
              oncomplete: () => {},
              error: new Error('Transacción abortada'),
              objectStore: () => ({ put: (value: unknown, key: string) => pending.set(key, value) }),
            };
            queueMicrotask(() => {
              if (abort) tx.onabort();
              else {
                pending.forEach((value, key) => persisted.set(key, value));
                tx.oncomplete();
              }
            });
            return tx;
          },
        },
      };
      queueMicrotask(() => request.onsuccess());
      return request;
    },
  });
  const statuses: SaveStatus[] = [];
  const stop = onSaveStatus((status) => statuses.push(status));
  try {
    const notes = { n: { id: 'n', title: 'Dato local', body: '', updated: 1, created: 1 } };
    setState(() => ({ notes }));
    await expect(flush()).rejects.toThrow('Transacción abortada');
    expect(statuses.at(-1)).toBe('error');
    expect(persisted.has('notes')).toBe(false);

    abort = false;
    await flush();
    expect(persisted.get('notes')).toEqual(notes);

    abort = true;
    await expect(restoreBackup(initialState())).rejects.toThrow('Transacción abortada');
    expect(getState().notes).toEqual(notes);
    expect(persisted.get('notes')).toEqual(notes);
  } finally {
    stop();
    vi.unstubAllGlobals();
  }
});
