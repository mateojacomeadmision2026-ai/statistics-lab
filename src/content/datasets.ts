/**
 * Conjuntos de datos educativos precargados. Son DATOS SIMULADOS generados de forma
 * determinista con fines didácticos; no corresponden a personas ni estudios reales.
 */
import { createRng } from '../core/math/rng';

export interface Dataset {
  id: string;
  name: string;
  description: string;
  columns: string[];
  rows: (string | null)[][];
}

const r1 = (x: number) => String(Math.round(x * 10) / 10);

function patients(): Dataset {
  const r = createRng('pacientes-v1');
  const groups = ['O', 'A', 'B', 'AB'];
  const sat = ['Baja', 'Media', 'Alta'];
  const rows: (string | null)[][] = [];
  for (let i = 1; i <= 120; i++) {
    const sexo = r.next() < 0.52 ? 'F' : 'M';
    const edad = Math.round(18 + r.next() * 62);
    const est = sexo === 'F' ? r.normal(160, 6.5) : r.normal(172, 7);
    const peso = Math.max(42, (est - 100) * 0.9 + r.normal(0, 9));
    const fc = Math.round(r.normal(72, 9));
    const pas = Math.round(r.normal(112 + edad * 0.35, 12));
    const glu = Math.round(r.normal(92, 11) + (r.next() < 0.08 ? 40 : 0));
    const fuma = r.next() < 0.22 ? 'Sí' : 'No';
    rows.push([
      String(i), String(edad), sexo, groups[r.categorical([45, 40, 11, 4])], r1(est), r1(peso), String(fc),
      r.next() < 0.04 ? null : String(pas), r.next() < 0.05 ? null : String(glu), fuma, sat[r.categorical([2, 5, 4])],
    ]);
  }
  rows.push([...rows[7]].map((v, j) => (j === 0 ? '121' : v))); // duplicado intencional (salvo el id) para practicar
  return { id: 'pacientes', name: 'Pacientes de una consulta (simulado)', description: 'Datos simulados de 121 pacientes adultos: incluye valores faltantes y un registro duplicado para practicar la limpieza de datos.', columns: ['id', 'edad', 'sexo', 'grupo_sanguineo', 'estatura_cm', 'peso_kg', 'frecuencia_cardiaca', 'presion_sistolica', 'glucosa_mg_dl', 'fumador', 'satisfaccion'], rows };
}

function grades(): Dataset {
  const r = createRng('notas-v1');
  const rows: (string | null)[][] = [];
  for (let i = 1; i <= 60; i++) {
    const curso = ['A', 'B', 'C'][i % 3];
    const base = curso === 'A' ? 14 : curso === 'B' ? 12.5 : 13;
    const horas = Math.max(0, Math.round(r.normal(8, 3)));
    const nota = Math.min(20, Math.max(0, r.normal(base + (horas - 8) * 0.35, 2.4)));
    rows.push([String(i), curso, String(horas), r1(nota), nota >= 10 ? 'Aprobado' : 'Reprobado', String(Math.round(r.next() * 5))]);
  }
  return { id: 'notas', name: 'Notas de tres cursos (simulado)', description: 'Calificaciones sobre 20, horas de estudio semanales y número de faltas de 60 estudiantes simulados.', columns: ['id', 'curso', 'horas_estudio', 'nota', 'resultado', 'faltas'], rows };
}

function waits(): Dataset {
  const r = createRng('esperas-v1');
  const rows: (string | null)[][] = [];
  for (let i = 1; i <= 80; i++) {
    const turno = r.next() < 0.5 ? 'Mañana' : 'Tarde';
    const w = -Math.log(1 - r.next()) * (turno === 'Mañana' ? 12 : 20);
    rows.push([String(i), turno, r1(w), String(r.poisson(3))]);
  }
  return { id: 'esperas', name: 'Tiempos de espera en urgencias (simulado)', description: 'Tiempos de espera (min) con distribución asimétrica y llegadas por hora (Poisson). Datos simulados.', columns: ['id', 'turno', 'espera_min', 'llegadas_hora'], rows };
}

let cache: Dataset[] | null = null;
export function builtinDatasets(): Dataset[] {
  if (!cache) cache = [patients(), grades(), waits()];
  return cache;
}
