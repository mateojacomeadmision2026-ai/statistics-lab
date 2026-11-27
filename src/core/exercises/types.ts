export type ExerciseKind = 'opcion-multiple' | 'verdadero-falso' | 'numerica' | 'clasificar' | 'tabla' | 'identificar-error' | 'grafica';

export interface ChartSpec {
  type: 'barras' | 'histograma' | 'circular' | 'caja' | 'puntos';
  labels?: string[];
  values: number[];
  title?: string;
  xLabel?: string;
  yLabel?: string;
}

export interface Trap {
  /** Valor (numérico) o texto de opción que delata un error concreto. */
  value: number | string;
  tag: string; // etiqueta del error frecuente
  why: string; // explicación del error
}

export interface TableTask {
  headers: string[];
  rows: (string | number | null)[][]; // null = celda a completar
  answers: Record<string, number>; // clave "fila,columna"
  tolerance: number;
}

export interface ClassifyTask {
  categories: string[];
  items: { label: string; category: string; why: string }[];
}

export interface Exercise {
  id: string;
  template: string;
  module: 1 | 2 | 3 | 4 | 5 | 6;
  topic: string;
  level: 1 | 2 | 3 | 4 | 5 | 6;
  kind: ExerciseKind;
  statement: string; // puede contener $…$ (LaTeX en línea)
  chart?: ChartSpec;
  options?: string[];
  answer: string | number;
  tolerance?: number; // absoluta, para respuestas numéricas
  unit?: string;
  traps?: Trap[];
  table?: TableTask;
  classify?: ClassifyTask;
  explanation: string;
  hints: string[];
  formulas: string[]; // LaTeX
  commonErrors: string[];
  extension?: boolean; // ampliación fuera del temario original
  lesson?: string; // lección relacionada
}

export const LEVEL_NAMES: Record<number, string> = {
  1: 'Fundamentos',
  2: 'Básico',
  3: 'Intermedio',
  4: 'Avanzado',
  5: 'Preparación para admisión',
  6: 'Desafío matemático',
};

export const MODULE_NAMES: Record<number, string> = {
  1: 'Variables estadísticas',
  2: 'Población y muestra',
  3: 'Frecuencias y gráficas',
  4: 'Tendencia central y posición',
  5: 'Medidas de dispersión',
  6: 'Probabilidad',
};
