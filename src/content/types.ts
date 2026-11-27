export type Block =
  | { t: 'p'; text: string }
  | { t: 'h'; text: string }
  | { t: 'formula'; tex: string; label?: string; symbols?: [string, string][]; formulaId?: string }
  | { t: 'example'; title: string; steps: string[]; result?: string }
  | { t: 'note'; kind: 'info' | 'warning' | 'tip' | 'extension'; text: string }
  | { t: 'list'; items: string[]; ordered?: boolean }
  | { t: 'table'; headers: string[]; rows: string[][]; caption?: string }
  | { t: 'widget'; id: WidgetId; props?: Record<string, unknown> }
  | { t: 'practice'; templates: string[] };

export type WidgetId =
  | 'clasificador'
  | 'simulador-muestreo'
  | 'distribucion-muestral'
  | 'generador-tablas'
  | 'galeria-graficas'
  | 'histograma-intervalos'
  | 'medidas-arrastrables'
  | 'cuantiles-metodos'
  | 'tabla-varianza'
  | 'misma-media'
  | 'transformaciones'
  | 'convergencia'
  | 'venn'
  | 'arbol'
  | 'distribucion'
  | 'tcl'
  | 'espacio-dados';

export interface Lesson {
  id: string;
  module: number;
  title: string;
  summary: string;
  extension?: boolean;
  objectives: string[];
  blocks: Block[];
  formulas?: string[]; // ids del formulario
  lab?: string; // id de experimento del laboratorio
}

export interface Module {
  id: number;
  title: string;
  description: string;
  icon: string;
  lessons: Lesson[];
}
