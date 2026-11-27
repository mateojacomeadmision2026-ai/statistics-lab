/** Catálogo de variables reales para clasificación (Módulo 1). */
export type VarType = 'cualitativa-nominal' | 'cualitativa-ordinal' | 'cuantitativa-discreta' | 'cuantitativa-continua';
export type Scale = 'nominal' | 'ordinal' | 'intervalo' | 'razon';

export interface VariableExample {
  name: string;
  type: VarType;
  scale: Scale;
  dichotomous?: boolean;
  why: string;
  context?: 'salud' | 'educacion' | 'general';
}

export const TYPE_LABEL: Record<VarType, string> = {
  'cualitativa-nominal': 'Cualitativa nominal',
  'cualitativa-ordinal': 'Cualitativa ordinal',
  'cuantitativa-discreta': 'Cuantitativa discreta',
  'cuantitativa-continua': 'Cuantitativa continua',
};
export const SCALE_LABEL: Record<Scale, string> = { nominal: 'Nominal', ordinal: 'Ordinal', intervalo: 'De intervalo', razon: 'De razón' };

export const VARIABLES: VariableExample[] = [
  { name: 'Edad (en años cumplidos)', type: 'cuantitativa-discreta', scale: 'razon', why: 'Se cuenta en años enteros cumplidos; el 0 indica ausencia de edad y tiene sentido decir "el doble de edad". (La edad exacta, medida con decimales, sería continua.)', context: 'general' },
  { name: 'Estatura de un estudiante', type: 'cuantitativa-continua', scale: 'razon', why: 'Se mide; entre dos estaturas siempre existe otra posible (172,3 cm, 172,35 cm…). Tiene cero absoluto.', context: 'salud' },
  { name: 'Peso corporal', type: 'cuantitativa-continua', scale: 'razon', why: 'Es una medición que puede tomar cualquier valor en un intervalo; 0 kg significa ausencia de masa.', context: 'salud' },
  { name: 'Grupo sanguíneo (A, B, AB, O)', type: 'cualitativa-nominal', scale: 'nominal', why: 'Son categorías sin orden natural: ningún grupo es "mayor" que otro.', context: 'salud' },
  { name: 'Frecuencia cardíaca (latidos por minuto)', type: 'cuantitativa-discreta', scale: 'razon', why: 'Se obtiene contando latidos en un minuto, por lo que toma valores enteros. (Si se promedia en el tiempo puede tratarse como continua.)', context: 'salud' },
  { name: 'Temperatura corporal en °C', type: 'cuantitativa-continua', scale: 'intervalo', why: 'Es una medición continua; 0 °C no significa "ausencia de temperatura", por eso no tiene sentido decir que 40 °C es el doble de 20 °C: escala de intervalo.', context: 'salud' },
  { name: 'Número de pacientes atendidos en un día', type: 'cuantitativa-discreta', scale: 'razon', why: 'Es un conteo: solo puede tomar valores enteros 0, 1, 2…', context: 'salud' },
  { name: 'Nivel de satisfacción (bajo, medio, alto)', type: 'cualitativa-ordinal', scale: 'ordinal', why: 'Son categorías con un orden natural, pero la "distancia" entre ellas no está definida.', context: 'general' },
  { name: 'Calificación en un examen (0 a 10, con decimales)', type: 'cuantitativa-continua', scale: 'razon', why: 'Representa una cantidad de puntos que puede tener decimales; habitualmente se trata como cuantitativa.', context: 'educacion' },
  { name: 'Resultado académico (aprobado / reprobado)', type: 'cualitativa-nominal', scale: 'nominal', dichotomous: true, why: 'Solo tiene dos categorías: es una variable dicotómica.', context: 'educacion' },
  { name: 'Sexo biológico registrado (femenino / masculino)', type: 'cualitativa-nominal', scale: 'nominal', dichotomous: true, why: 'Variable de dos categorías sin orden: dicotómica nominal.', context: 'salud' },
  { name: 'Estado civil', type: 'cualitativa-nominal', scale: 'nominal', why: 'Categorías (soltero, casado, viudo…) sin orden natural.', context: 'general' },
  { name: 'Nivel educativo (primaria, secundaria, universitaria)', type: 'cualitativa-ordinal', scale: 'ordinal', why: 'Las categorías tienen un orden jerárquico.', context: 'educacion' },
  { name: 'Número de hermanos', type: 'cuantitativa-discreta', scale: 'razon', why: 'Es un conteo de valores enteros.', context: 'general' },
  { name: 'Tiempo de espera en urgencias (minutos)', type: 'cuantitativa-continua', scale: 'razon', why: 'El tiempo se mide y puede tomar cualquier valor real no negativo.', context: 'salud' },
  { name: 'Presión arterial sistólica (mmHg)', type: 'cuantitativa-continua', scale: 'razon', why: 'Es una magnitud física medida; aunque se registre redondeada, la variable es continua.', context: 'salud' },
  { name: 'Concentración de glucosa en sangre (mg/dL)', type: 'cuantitativa-continua', scale: 'razon', why: 'Es una medición de concentración que admite cualquier valor en un intervalo.', context: 'salud' },
  { name: 'Color de ojos', type: 'cualitativa-nominal', scale: 'nominal', why: 'Categorías sin orden.', context: 'general' },
  { name: 'Número de camiseta de un jugador', type: 'cualitativa-nominal', scale: 'nominal', why: 'Aunque es un número, solo identifica al jugador: no representa una cantidad. Promediarlos no tiene sentido.', context: 'general' },
  { name: 'Código postal', type: 'cualitativa-nominal', scale: 'nominal', why: 'Es un número que funciona como etiqueta de una zona; no expresa cantidad.', context: 'general' },
  { name: 'Estadio de un cáncer (I, II, III, IV)', type: 'cualitativa-ordinal', scale: 'ordinal', why: 'Los estadios están ordenados por gravedad, pero la diferencia entre I y II no equivale a la de III y IV.', context: 'salud' },
  { name: 'Posición de llegada en una carrera (1.º, 2.º, 3.º…)', type: 'cualitativa-ordinal', scale: 'ordinal', why: 'Indica orden, no cantidad: la distancia entre el 1.º y el 2.º puede ser de 1 segundo o de 1 minuto.', context: 'general' },
  { name: 'Número de caries de un paciente', type: 'cuantitativa-discreta', scale: 'razon', why: 'Conteo de valores enteros.', context: 'salud' },
  { name: 'Ingreso mensual familiar', type: 'cuantitativa-continua', scale: 'razon', why: 'Cantidad monetaria que se trata como continua; 0 significa ausencia de ingreso.', context: 'general' },
  { name: 'Año de nacimiento', type: 'cuantitativa-discreta', scale: 'intervalo', why: 'El año 0 del calendario es una convención: tiene diferencias con sentido, pero no razones. Escala de intervalo.', context: 'general' },
  { name: 'Coeficiente intelectual (puntuación CI)', type: 'cuantitativa-discreta', scale: 'intervalo', why: 'Puntuación entera tipificada sin cero absoluto: escala de intervalo.', context: 'educacion' },
  { name: '¿Fuma? (sí / no)', type: 'cualitativa-nominal', scale: 'nominal', dichotomous: true, why: 'Dos categorías sin orden: dicotómica.', context: 'salud' },
  { name: 'Tipo de sangre Rh (positivo / negativo)', type: 'cualitativa-nominal', scale: 'nominal', dichotomous: true, why: 'Dos categorías: variable dicotómica.', context: 'salud' },
  { name: 'Intensidad del dolor (leve, moderado, intenso)', type: 'cualitativa-ordinal', scale: 'ordinal', why: 'Categorías ordenadas de menor a mayor intensidad.', context: 'salud' },
  { name: 'Número de hospitalizaciones en el último año', type: 'cuantitativa-discreta', scale: 'razon', why: 'Conteo entero.', context: 'salud' },
  { name: 'Distancia recorrida al colegio (km)', type: 'cuantitativa-continua', scale: 'razon', why: 'Medición continua con cero absoluto.', context: 'educacion' },
  { name: 'Carrera universitaria elegida', type: 'cualitativa-nominal', scale: 'nominal', why: 'Categorías sin orden.', context: 'educacion' },
  { name: 'Número de asignaturas aprobadas', type: 'cuantitativa-discreta', scale: 'razon', why: 'Conteo entero.', context: 'educacion' },
  { name: 'Temperatura ambiente en grados Kelvin', type: 'cuantitativa-continua', scale: 'razon', why: 'En Kelvin el 0 es absoluto (ausencia de energía térmica): escala de razón, a diferencia de °C.', context: 'general' },
  { name: 'Talla de ropa (S, M, L, XL)', type: 'cualitativa-ordinal', scale: 'ordinal', why: 'Las tallas tienen un orden natural.', context: 'general' },
  { name: 'Índice de masa corporal (kg/m²)', type: 'cuantitativa-continua', scale: 'razon', why: 'Cociente de dos magnitudes continuas.', context: 'salud' },
];
