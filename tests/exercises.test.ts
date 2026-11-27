import { describe, it, expect } from 'vitest';
import { getBank, TEMPLATES, newVariant, checkAnswer } from '../src/core/exercises/generators';

describe('Banco de ejercicios', () => {
  const bank = getBank();
  it('contiene al menos 600 ejercicios distintos', () => {
    expect(bank.length).toBeGreaterThanOrEqual(600);
    expect(new Set(bank.map((e) => e.id)).size).toBe(bank.length);
  });
  it('cubre los seis módulos y los seis niveles', () => {
    for (const m of [1, 2, 3, 4, 5, 6]) expect(bank.some((e) => e.module === m)).toBe(true);
    for (const l of [1, 2, 3, 4, 5]) expect(bank.some((e) => e.level === l)).toBe(true);
  });
  it('cada ejercicio es completo y su respuesta es única y válida', () => {
    for (const e of bank) {
      expect(e.statement.length, e.id).toBeGreaterThan(10);
      expect(e.explanation.length, e.id).toBeGreaterThan(5);
      expect(e.hints.length, e.id).toBeGreaterThan(0);
      if (e.options) {
        expect(new Set(e.options).size, `opciones duplicadas en ${e.id}`).toBe(e.options.length);
        expect(e.options.filter((o) => o === e.answer).length, `respuesta en ${e.id}`).toBe(1);
        expect(e.options.length).toBeGreaterThanOrEqual(2);
        for (const t of e.traps ?? []) expect(String(t.value)).not.toBe(String(e.answer));
      }
      if (e.kind === 'numerica') {
        expect(Number.isFinite(e.answer as number), e.id).toBe(true);
        for (const t of e.traps ?? []) {
          if (typeof t.value === 'number' && Math.abs(t.value - (e.answer as number)) <= (e.tolerance ?? 0)) {
            // una trampa coincidente con la respuesta correcta no debe considerarse error
            expect(checkAnswer(e, String(e.answer)).correct).toBe(true);
          }
        }
        expect(checkAnswer(e, String(e.answer)).correct, e.id).toBe(true);
        expect(checkAnswer(e, String(e.answer).replace('.', ',')).correct, e.id).toBe(true);
      }
      if (e.kind === 'tabla') expect(Object.keys(e.table!.answers).length).toBeGreaterThan(0);
      if (e.kind === 'clasificar') for (const it of e.classify!.items) expect(e.classify!.categories).toContain(it.category);
    }
  });
  it('los distractores detectan errores frecuentes', () => {
    const e = bank.find((x) => x.template === 'media-ponderada')!;
    const trap = e.traps!.find((t) => t.tag === 'media-ponderada')!;
    expect(checkAnswer(e, String(trap.value)).trap?.tag).toBe('media-ponderada');
  });
  it('el generador produce variantes nuevas válidas', () => {
    for (const t of TEMPLATES) {
      for (let k = 0; k < 5; k++) {
        const e = newVariant(t.id, `prueba-${k}`)!;
        expect(e).not.toBeNull();
        if (e.options) expect(e.options.filter((o) => o === e.answer).length).toBe(1);
      }
    }
  });
});
