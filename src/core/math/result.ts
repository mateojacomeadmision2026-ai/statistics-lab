/**
 * Tipo de resultado para operaciones que pueden estar matemáticamente indefinidas.
 * Una operación indefinida NUNCA se representa como 0: se devuelve { ok: false, reason }.
 */
export type Res<T = number> = { ok: true; value: T; warnings?: string[] } | { ok: false; reason: string };

export const ok = <T>(value: T, warnings?: string[]): Res<T> =>
  warnings && warnings.length ? { ok: true, value, warnings } : { ok: true, value };
export const fail = (reason: string): Res<never> => ({ ok: false, reason });

/** Extrae el valor o lanza (solo para pruebas y casos ya validados). */
export function unwrap<T>(r: Res<T>): T {
  if (!r.ok) throw new Error(r.reason);
  return r.value;
}

/** Valor o undefined, útil en la interfaz. */
export function valueOr<T, D>(r: Res<T>, d: D): T | D {
  return r.ok ? r.value : d;
}

export const EPS = 1e-9;
