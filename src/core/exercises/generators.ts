/**
 * Generador paramétrico de ejercicios. Cada plantilla produce variantes deterministas a
 * partir de una semilla; las respuestas se calculan con el motor matemático (no se escriben
 * a mano) y los distractores representan errores reales identificados por una etiqueta.
 */
import { createRng, Rng } from '../math/rng';
import * as M from '../math';
import { fmt } from '../math/format';
import { Exercise, Trap } from './types';
import { VARIABLES, TYPE_LABEL, SCALE_LABEL, VarType } from '../../content/variables';

const F = (x: number, d = 2) => fmt(x, d);

export interface Template {
  id: string;
  module: Exercise['module'];
  topic: string;
  level: Exercise['level'];
  count: number; // variantes incluidas en el banco fijo
  extension?: boolean;
  lesson?: string;
  make: (rng: Rng, i: number) => Omit<Exercise, 'id' | 'template' | 'module' | 'topic' | 'level' | 'extension' | 'lesson'> & { level?: Exercise['level'] };
}

/**
 * Construye opciones de selección múltiple: respuesta correcta + distractores (trampas)
 * sin duplicados tras el formateo. Si faltan opciones se completan con variaciones plausibles.
 */
function options(rng: Rng, correct: string, traps: Trap[], extra: string[] = [], n = 4): { options: string[]; traps: Trap[] } {
  const seen = new Set([correct]);
  const used: Trap[] = [];
  for (const t of traps) {
    const s = String(t.value);
    if (!seen.has(s) && used.length < n - 1) {
      seen.add(s);
      used.push({ ...t, value: s });
    }
  }
  const out = [correct, ...used.map((t) => String(t.value))];
  for (const e of extra) if (out.length < n && !seen.has(e)) {
    seen.add(e);
    out.push(e);
  }
  return { options: rng.shuffle(out), traps: used };
}

/** Distractores numéricos de respaldo (error aritmético genérico). */
function numericExtras(x: number, d = 2): string[] {
  return [F(x + 1, d), F(x * 1.1, d), F(x - 1, d), F(x * 0.9, d), F(x + 2, d)];
}

const dataStr = (xs: number[], d = 2) => xs.map((x) => F(x, d)).join('; ');

function randData(rng: Rng, n: number, lo: number, hi: number): number[] {
  return Array.from({ length: n }, () => rng.int(lo, hi));
}

const CTX_NUM = [
  { what: 'las calificaciones (sobre 20) de un grupo de estudiantes', lo: 8, hi: 20, unit: 'puntos' },
  { what: 'la frecuencia cardíaca en reposo (lpm) de varios pacientes', lo: 58, hi: 92, unit: 'lpm' },
  { what: 'el número de horas de estudio semanales de varios estudiantes', lo: 2, hi: 18, unit: 'h' },
  { what: 'las edades de los integrantes de un club', lo: 15, hi: 40, unit: 'años' },
  { what: 'el número de pacientes atendidos por día en un consultorio', lo: 5, hi: 25, unit: 'pacientes' },
  { what: 'los minutos de espera de varios usuarios en una farmacia', lo: 1, hi: 30, unit: 'min' },
];

// ═════════════════════════ MÓDULO 1 ═════════════════════════

const M1_TF: [string, boolean, string, string?][] = [
  ['Una variable cualitativa puede representarse con números.', true, 'Sí: un código (1 = soltero, 2 = casado) sigue siendo cualitativo. Los números solo etiquetan.', 'clasificacion-variable'],
  ['Toda variable que se expresa con números es cuantitativa.', false, 'Falso: el código postal o el número de camiseta son números que representan categorías.', 'clasificacion-variable'],
  ['Una variable discreta solo puede tomar valores enteros o un conjunto contable de valores.', true, 'Las discretas toman valores aislados (habitualmente conteos).'],
  ['Entre dos valores cualesquiera de una variable continua siempre existe otro valor posible.', true, 'Esa es precisamente la idea de continuidad.'],
  ['La temperatura en °C está en una escala de razón.', false, 'Está en escala de intervalo: 0 °C no indica ausencia de temperatura.', 'escala'],
  ['Una constante es una característica que no varía entre los individuos estudiados.', true, 'Por ejemplo, si todos los encuestados son estudiantes de 5.º año, "curso" es constante.'],
  ['En la escala ordinal tiene sentido calcular diferencias exactas entre categorías.', false, 'En la escala ordinal solo importa el orden, no la distancia.', 'escala'],
  ['Una variable dicotómica tiene exactamente dos categorías posibles.', true, 'Por ejemplo, sí/no o positivo/negativo.'],
  ['El "dato" es el valor concreto que toma una variable en un individuo.', true, 'Ejemplo: la estatura (variable) de Ana es 162 cm (dato).'],
  ['La estadística inferencial describe únicamente los datos observados sin sacar conclusiones sobre la población.', false, 'Eso es la estadística descriptiva; la inferencial generaliza de la muestra a la población.'],
  ['En la escala de razón tiene sentido decir que un valor es el doble de otro.', true, 'Porque existe un cero absoluto (p. ej. 20 kg es el doble de 10 kg).'],
  ['El nivel de satisfacción "bajo, medio, alto" es una variable cualitativa nominal.', false, 'Es ordinal: sus categorías tienen orden.', 'clasificacion-variable'],
  ['Una observación es el registro de una o varias variables en un individuo.', true, 'Cada fila de una tabla de datos suele ser una observación.'],
  ['El número de hijos es una variable cuantitativa continua.', false, 'Es discreta: se cuenta en enteros.', 'clasificacion-variable'],
  ['El individuo estadístico es siempre una persona.', false, 'Puede ser una persona, un hospital, un lote de medicamentos, un día, etc.'],
  ['La estadística descriptiva organiza, resume y representa datos mediante tablas, gráficas y medidas.', true, 'Ese es su objetivo.'],
];

const m1Templates: Template[] = [
  {
    id: 'clasificar-variable', module: 1, topic: 'tipos-variables', level: 1, count: VARIABLES.length, lesson: 'm1-cualitativas',
    make: (rng, i) => {
      const v = VARIABLES[i % VARIABLES.length];
      const correct = TYPE_LABEL[v.type];
      const others = (Object.keys(TYPE_LABEL) as VarType[]).filter((t) => t !== v.type);
      const traps: Trap[] = others.map((t) => ({ value: TYPE_LABEL[t], tag: 'clasificacion-variable', why: `No es ${TYPE_LABEL[t].toLowerCase()}: ${v.why}` }));
      const o = options(rng, correct, traps);
      return {
        kind: 'opcion-multiple', level: v.name.includes('camiseta') || v.name.includes('postal') || v.name.includes('Año') ? 3 : 1,
        statement: `Clasifica la variable: **${v.name}**.`, ...o, answer: correct,
        explanation: v.why,
        hints: ['Pregúntate primero: ¿el valor expresa una cantidad o una categoría?', 'Si es cantidad: ¿se cuenta (discreta) o se mide (continua)? Si es categoría: ¿tiene orden (ordinal) o no (nominal)?'],
        formulas: [], commonErrors: ['Creer que todo número es cuantitativo.', 'Confundir medir con contar.'],
      };
    },
  },
  {
    id: 'escala-medicion', module: 1, topic: 'escalas', level: 2, count: 24, lesson: 'm1-escalas',
    make: (rng, i) => {
      const v = VARIABLES[(i * 7 + 3) % VARIABLES.length];
      const correct = SCALE_LABEL[v.scale];
      const traps = (Object.keys(SCALE_LABEL) as (keyof typeof SCALE_LABEL)[]).filter((s) => s !== v.scale).map((s) => ({ value: SCALE_LABEL[s], tag: 'escala', why: 'Revisa si existe orden, si las diferencias tienen sentido y si hay un cero absoluto.' }));
      const o = options(rng, correct, traps);
      return {
        kind: 'opcion-multiple', level: v.scale === 'intervalo' ? 3 : 2,
        statement: `¿En qué escala de medición se encuentra la variable **${v.name}**?`, ...o, answer: correct,
        explanation: `${v.why} Recuerda: nominal (solo categorías), ordinal (categorías con orden), intervalo (diferencias con sentido, cero arbitrario), razón (cero absoluto: tienen sentido los cocientes).`,
        hints: ['¿Tiene orden? ¿Las diferencias son iguales a lo largo de la escala?', '¿El cero significa "ausencia" de la característica?'],
        formulas: [], commonErrors: ['Confundir intervalo con razón en temperaturas en °C.'],
      };
    },
  },
  {
    id: 'clasificar-arrastrar', module: 1, topic: 'tipos-variables', level: 2, count: 15, lesson: 'm1-cuantitativas',
    make: (rng) => {
      const pool = rng.shuffle([...VARIABLES]).slice(0, 6);
      const cats = Object.values(TYPE_LABEL);
      return {
        kind: 'clasificar',
        statement: 'Arrastra (o asigna) cada variable a su categoría.',
        classify: { categories: cats, items: pool.map((v) => ({ label: v.name, category: TYPE_LABEL[v.type], why: v.why })) },
        answer: 'clasificacion',
        explanation: pool.map((v) => `• ${v.name}: ${TYPE_LABEL[v.type]}. ${v.why}`).join('\n'),
        hints: ['Separa primero lo que se cuenta, lo que se mide y lo que nombra categorías.'],
        formulas: [], commonErrors: ['Clasificar como cuantitativo un código numérico.'],
      };
    },
  },
  {
    id: 'conceptos-m1', module: 1, topic: 'conceptos-basicos', level: 1, count: M1_TF.length, lesson: 'm1-introduccion',
    make: (_rng, i) => {
      const [st, val, why, tag] = M1_TF[i % M1_TF.length];
      return {
        kind: 'verdadero-falso', statement: st, options: ['Verdadero', 'Falso'], answer: val ? 'Verdadero' : 'Falso',
        traps: tag ? [{ value: val ? 'Falso' : 'Verdadero', tag, why }] : [],
        explanation: why, hints: ['Piensa en un contraejemplo concreto.'], formulas: [], commonErrors: [],
      };
    },
  },
];

// ═════════════════════════ MÓDULO 2 ═════════════════════════

const M2_SCEN: { text: string; pop: string; sample: string; param: string; stat: string }[] = [
  { text: 'Para conocer el peso medio de los recién nacidos en un hospital durante 2025, se registró el peso de 120 recién nacidos elegidos al azar entre los 1 450 nacidos ese año.', pop: 'Los 1 450 recién nacidos del hospital en 2025', sample: 'Los 120 recién nacidos seleccionados', param: 'El peso medio de los 1 450 recién nacidos', stat: 'El peso medio de los 120 recién nacidos' },
  { text: 'Una universidad quiere saber qué proporción de sus 8 000 estudiantes usa la biblioteca. Encuesta a 400 estudiantes.', pop: 'Los 8 000 estudiantes de la universidad', sample: 'Los 400 estudiantes encuestados', param: 'La proporción de los 8 000 estudiantes que usa la biblioteca', stat: 'La proporción de los 400 encuestados que usa la biblioteca' },
  { text: 'Un laboratorio analiza 50 tabletas de un lote de 20 000 para estimar la cantidad media de principio activo.', pop: 'Las 20 000 tabletas del lote', sample: 'Las 50 tabletas analizadas', param: 'La cantidad media de principio activo de las 20 000 tabletas', stat: 'La cantidad media de principio activo de las 50 tabletas' },
  { text: 'Para estimar la presión arterial media de los adultos de una ciudad, se mide a 600 adultos seleccionados aleatoriamente.', pop: 'Todos los adultos de la ciudad', sample: 'Los 600 adultos medidos', param: 'La presión arterial media de todos los adultos de la ciudad', stat: 'La presión arterial media de los 600 adultos' },
  { text: 'Un colegio con 900 estudiantes elige a 90 al azar para medir cuántas horas duermen en promedio.', pop: 'Los 900 estudiantes del colegio', sample: 'Los 90 estudiantes elegidos', param: 'Las horas medias de sueño de los 900 estudiantes', stat: 'Las horas medias de sueño de los 90 estudiantes' },
  { text: 'Una empresa revisa 30 de los 1 200 envíos de la semana para estimar el porcentaje de paquetes con retraso.', pop: 'Los 1 200 envíos de la semana', sample: 'Los 30 envíos revisados', param: 'El porcentaje de los 1 200 envíos con retraso', stat: 'El porcentaje de los 30 envíos revisados con retraso' },
  { text: 'Se quiere conocer el nivel medio de glucosa en ayunas de los 5 000 trabajadores de una empresa; se analiza a 250.', pop: 'Los 5 000 trabajadores', sample: 'Los 250 trabajadores analizados', param: 'La glucosa media de los 5 000 trabajadores', stat: 'La glucosa media de los 250 trabajadores' },
  { text: 'Un servicio de urgencias registra el tiempo de espera de 80 de los 2 300 pacientes atendidos en un mes.', pop: 'Los 2 300 pacientes atendidos en el mes', sample: 'Los 80 pacientes registrados', param: 'El tiempo medio de espera de los 2 300 pacientes', stat: 'El tiempo medio de espera de los 80 pacientes' },
  { text: 'Para estimar qué proporción de los 40 000 votantes de un municipio apoya un proyecto, se pregunta a 1 000 votantes.', pop: 'Los 40 000 votantes del municipio', sample: 'Los 1 000 votantes consultados', param: 'La proporción de los 40 000 votantes que apoya el proyecto', stat: 'La proporción de los 1 000 consultados que apoya el proyecto' },
  { text: 'Una fábrica prueba la duración de 25 de las 3 000 baterías producidas hoy.', pop: 'Las 3 000 baterías producidas hoy', sample: 'Las 25 baterías probadas', param: 'La duración media de las 3 000 baterías', stat: 'La duración media de las 25 baterías' },
  { text: 'Un nutricionista mide el IMC de 150 de los 1 800 deportistas federados de una provincia.', pop: 'Los 1 800 deportistas federados', sample: 'Los 150 deportistas medidos', param: 'El IMC medio de los 1 800 deportistas', stat: 'El IMC medio de los 150 deportistas' },
  { text: 'Se seleccionan 60 de los 720 árboles de un parque para medir su altura media.', pop: 'Los 720 árboles del parque', sample: 'Los 60 árboles medidos', param: 'La altura media de los 720 árboles', stat: 'La altura media de los 60 árboles' },
  { text: 'Un hospital revisa 200 de las 9 500 historias clínicas del año para estimar la proporción con diagnóstico de hipertensión.', pop: 'Las 9 500 historias clínicas del año', sample: 'Las 200 historias revisadas', param: 'La proporción de las 9 500 historias con hipertensión', stat: 'La proporción de las 200 historias con hipertensión' },
  { text: 'Una aplicación de transporte analiza 500 de los 60 000 viajes del mes para estimar la duración media de un viaje.', pop: 'Los 60 000 viajes del mes', sample: 'Los 500 viajes analizados', param: 'La duración media de los 60 000 viajes', stat: 'La duración media de los 500 viajes' },
  { text: 'Para conocer el número medio de horas de pantalla de los 2 400 adolescentes de un distrito, se encuesta a 300.', pop: 'Los 2 400 adolescentes del distrito', sample: 'Los 300 adolescentes encuestados', param: 'Las horas medias de pantalla de los 2 400 adolescentes', stat: 'Las horas medias de pantalla de los 300 encuestados' },
  { text: 'Un banco de sangre analiza 100 de las 4 000 donaciones del trimestre para estimar la proporción del grupo O.', pop: 'Las 4 000 donaciones del trimestre', sample: 'Las 100 donaciones analizadas', param: 'La proporción de grupo O en las 4 000 donaciones', stat: 'La proporción de grupo O en las 100 donaciones' },
];

const M2_SAMPLING: { text: string; method: string }[] = [
  { text: 'Se numeran los 500 estudiantes y se eligen 50 mediante un generador de números aleatorios.', method: 'Aleatorio simple' },
  { text: 'De una lista de 1 000 pacientes se elige al azar uno entre los 10 primeros y luego cada décimo paciente.', method: 'Sistemático' },
  { text: 'Se divide la población por grupos de edad y se toma al azar una muestra de cada grupo proporcional a su tamaño.', method: 'Estratificado' },
  { text: 'Se eligen al azar 5 de los 40 colegios de una ciudad y se encuesta a todos los estudiantes de esos colegios.', method: 'Por conglomerados' },
  { text: 'Un investigador encuesta a las primeras 30 personas que pasan por la puerta de su facultad.', method: 'Por conveniencia' },
  { text: 'Se sortean 200 historias clínicas del archivo del hospital, todas con la misma probabilidad de salir.', method: 'Aleatorio simple' },
  { text: 'En una línea de producción se inspecciona una pieza de cada 25, empezando por una elegida al azar entre las 25 primeras.', method: 'Sistemático' },
  { text: 'Se separa a los trabajadores en "administrativos", "operarios" y "directivos" y se sortea un número de cada grupo.', method: 'Estratificado' },
  { text: 'Se eligen al azar 8 manzanas de un barrio y se entrevista a todas las familias que viven en ellas.', method: 'Por conglomerados' },
  { text: 'Un periodista publica los resultados de una encuesta que respondieron voluntariamente sus seguidores en redes sociales.', method: 'Por conveniencia' },
  { text: 'Se asigna un número a cada uno de los 3 000 socios de un club y se extraen 150 números de una urna.', method: 'Aleatorio simple' },
  { text: 'Se divide un país en provincias, se sortean 4 provincias y se estudia a toda su población escolar.', method: 'Por conglomerados' },
  { text: 'Se clasifica a los pacientes según su grupo sanguíneo y se selecciona al azar una cantidad de cada grupo.', method: 'Estratificado' },
  { text: 'En un registro ordenado alfabéticamente se toma cada 20.º nombre, empezando en el 7.º.', method: 'Sistemático' },
  { text: 'Un estudiante entrevista solo a sus amigos para estimar las horas de estudio de su curso.', method: 'Por conveniencia' },
];
const METHODS = ['Aleatorio simple', 'Sistemático', 'Estratificado', 'Por conglomerados', 'Por conveniencia'];
const METHOD_WHY: Record<string, string> = {
  'Aleatorio simple': 'Cada individuo (y cada muestra del mismo tamaño) tiene la misma probabilidad de ser elegido.',
  Sistemático: 'Se elige un punto de partida aleatorio y después se toma cada k-ésimo elemento de una lista.',
  Estratificado: 'La población se divide en grupos homogéneos (estratos) y se muestrea dentro de cada uno.',
  'Por conglomerados': 'Se seleccionan grupos completos (conglomerados) al azar y se estudia a todos sus miembros.',
  'Por conveniencia': 'Se elige a quien es fácil de alcanzar: no es probabilístico y suele producir sesgo.',
};

const M2_BIAS: { text: string; answer: string; why: string }[] = [
  { text: 'Para estimar el ejercicio que hacen los adultos de una ciudad, se encuesta a personas a la salida de un gimnasio.', answer: 'Sesgo de selección', why: 'Las personas del gimnasio hacen más ejercicio que la población general: la muestra no es representativa.' },
  { text: 'En una encuesta cara a cara sobre consumo de alcohol, muchos encuestados declaran beber menos de lo que realmente beben.', answer: 'Sesgo de respuesta', why: 'Los encuestados dan respuestas socialmente deseables: el error está en las respuestas, no en la selección.' },
  { text: 'Se elige al azar una muestra de 40 estudiantes y su estatura media difiere ligeramente de la media de todo el colegio.', answer: 'Error de muestreo (aleatorio)', why: 'Una muestra aleatoria no reproduce exactamente la población; esa diferencia aleatoria es el error de muestreo y disminuye al aumentar n.' },
  { text: 'Una encuesta telefónica a teléfonos fijos para estimar el uso de internet en jóvenes.', answer: 'Sesgo de selección', why: 'Muchos jóvenes no tienen teléfono fijo: se excluye sistemáticamente a una parte de la población.' },
  { text: 'Una pregunta dice: "¿No cree usted que el nuevo hospital es una excelente idea?"', answer: 'Sesgo de respuesta', why: 'La redacción sugiere la respuesta (pregunta inductiva).' },
  { text: 'Dos muestras aleatorias del mismo tamaño, tomadas de la misma población, dan medias de 63,2 y 64,0.', answer: 'Error de muestreo (aleatorio)', why: 'La variación entre muestras aleatorias es natural y no implica sesgo.' },
  { text: 'Para medir la satisfacción con un servicio médico solo se analizan las opiniones de quienes escribieron voluntariamente una reseña.', answer: 'Sesgo de selección', why: 'Responden sobre todo personas muy satisfechas o muy insatisfechas (autoselección).' },
  { text: 'Pacientes sobreestiman cuántas horas de sueño tienen porque recuerdan mal.', answer: 'Sesgo de respuesta', why: 'Error de memoria en la información reportada (sesgo de recuerdo).' },
  { text: 'Se estudia la salud de los trabajadores de una fábrica entrevistando solo a quienes siguen trabajando, no a quienes se retiraron por enfermedad.', answer: 'Sesgo de selección', why: 'Se excluye a los más enfermos ("efecto del trabajador sano").' },
  { text: 'Una muestra aleatoria simple de 10 personas estima con mucha imprecisión el ingreso medio de un país.', answer: 'Error de muestreo (aleatorio)', why: 'Con n pequeño la variabilidad de la estimación es grande, aunque no haya sesgo.' },
];
const BIASES = ['Sesgo de selección', 'Sesgo de respuesta', 'Error de muestreo (aleatorio)', 'No hay ningún error posible'];

const M2_TF: [string, boolean, string, string?][] = [
  ['Un parámetro describe a la población y un estadístico describe a la muestra.', true, 'Ejemplos: μ (parámetro) y x̄ (estadístico).', 'parametro-estadistico'],
  ['Un censo estudia a todos los individuos de la población.', true, 'Por eso no tiene error de muestreo (aunque puede tener otros errores).'],
  ['Una muestra más grande elimina cualquier sesgo de selección.', false, 'Aumentar n reduce el error aleatorio, pero no corrige un procedimiento sesgado.', 'poblacion-muestra'],
  ['El muestreo por conveniencia es un método probabilístico.', false, 'No lo es: no todos tienen una probabilidad conocida de ser elegidos.'],
  ['En el muestreo estratificado, los estratos deben ser internamente homogéneos.', true, 'Y distintos entre sí; en los conglomerados ocurre lo contrario (cada conglomerado es heterogéneo, como una mini-población).'],
  ['La media de una muestra siempre es igual a la media de la población.', false, 'Varía de una muestra a otra: esa variación es el error de muestreo.', 'parametro-estadistico'],
  ['Una población puede ser infinita, por ejemplo, todos los lanzamientos posibles de un dado.', true, 'Las poblaciones teóricas o de procesos pueden considerarse infinitas.'],
  ['La muestra es un subconjunto de la población.', true, 'Por definición.', 'poblacion-muestra'],
  ['Si la muestra es representativa, sus características reflejan razonablemente las de la población.', true, 'Ese es el objetivo de un buen diseño muestral.'],
  ['El error de muestreo puede reducirse aumentando el tamaño de una muestra aleatoria.', true, 'La variabilidad de x̄ disminuye aproximadamente como σ/√n.'],
  ['En un estudio, la unidad estadística siempre coincide con una persona.', false, 'Puede ser una familia, un hospital, una muestra de sangre, etc.'],
  ['Si se encuesta a todos los médicos de un hospital, ese grupo puede ser la población del estudio.', true, 'Depende de la pregunta: si el interés es ese hospital, sus médicos son la población.', 'poblacion-muestra'],
];

const m2Templates: Template[] = [
  {
    id: 'poblacion-muestra', module: 2, topic: 'poblacion-muestra', level: 1, count: M2_SCEN.length * 2, lesson: 'm2-poblacion',
    make: (rng, i) => {
      const s = M2_SCEN[Math.floor(i / 2) % M2_SCEN.length];
      const askPop = i % 2 === 0;
      const correct = askPop ? s.pop : s.sample;
      const o = options(rng, correct, [
        { value: askPop ? s.sample : s.pop, tag: 'poblacion-muestra', why: 'Confundes población (todo el conjunto de interés) con muestra (la parte observada).' },
        { value: askPop ? s.param : s.stat, tag: 'parametro-estadistico', why: 'Eso es una medida numérica (parámetro o estadístico), no un conjunto de individuos.' },
        { value: askPop ? s.stat : s.param, tag: 'parametro-estadistico', why: 'Eso es una medida, no un conjunto de individuos.' },
      ]);
      return {
        kind: 'opcion-multiple', level: 1,
        statement: `${s.text}\n\n¿Cuál es la **${askPop ? 'población' : 'muestra'}**?`, ...o, answer: correct,
        explanation: `Población: ${s.pop}. Muestra: ${s.sample}. Parámetro: ${s.param}. Estadístico: ${s.stat}.`,
        hints: ['La población es el conjunto completo sobre el que se quiere concluir.', 'La muestra es la parte que realmente se observa.'],
        formulas: [], commonErrors: ['Confundir población con muestra.', 'Confundir un conjunto de individuos con una medida.'],
      };
    },
  },
  {
    id: 'parametro-estadistico', module: 2, topic: 'poblacion-muestra', level: 2, count: M2_SCEN.length, lesson: 'm2-parametros',
    make: (rng, i) => {
      const s = M2_SCEN[(i + 5) % M2_SCEN.length];
      const correct = s.param;
      const o = options(rng, correct, [
        { value: s.stat, tag: 'parametro-estadistico', why: 'Eso es un estadístico: se calcula con la muestra.' },
        { value: s.pop, tag: 'poblacion-muestra', why: 'Eso es la población, no una medida.' },
        { value: s.sample, tag: 'poblacion-muestra', why: 'Eso es la muestra, no una medida.' },
      ]);
      return {
        kind: 'opcion-multiple', statement: `${s.text}\n\n¿Cuál es el **parámetro** de interés?`, ...o, answer: correct,
        explanation: `El parámetro es una característica numérica de la población (${s.param}); normalmente es desconocido y se estima con el estadístico (${s.stat}).`,
        hints: ['Parámetro ↔ Población; Estadístico ↔ Muestra (misma inicial "P" y "E/M" ayuda a recordarlo).'], formulas: ['\\mu \\text{ (parámetro) frente a } \\bar{x} \\text{ (estadístico)}'], commonErrors: ['Creer que el parámetro se calcula con la muestra.'],
      };
    },
  },
  {
    id: 'tipo-muestreo', module: 2, topic: 'muestreo', level: 2, count: M2_SAMPLING.length, lesson: 'm2-muestreo',
    make: (rng, i) => {
      const s = M2_SAMPLING[i % M2_SAMPLING.length];
      const o = options(rng, s.method, METHODS.filter((m) => m !== s.method).map((m) => ({ value: m, tag: 'muestreo', why: METHOD_WHY[m] })));
      return {
        kind: 'opcion-multiple', statement: `${s.text}\n\n¿Qué tipo de muestreo se utiliza?`, ...o, answer: s.method,
        explanation: `${s.method}: ${METHOD_WHY[s.method]}`,
        hints: ['¿Se eligen individuos o grupos completos?', '¿Interviene el azar? ¿Hay un patrón fijo "cada k"?'], formulas: [], commonErrors: ['Confundir estratos con conglomerados.'],
      };
    },
  },
  {
    id: 'sesgos', module: 2, topic: 'sesgos', level: 3, count: M2_BIAS.length, lesson: 'm2-sesgos',
    make: (rng, i) => {
      const s = M2_BIAS[i % M2_BIAS.length];
      const o = options(rng, s.answer, BIASES.filter((b) => b !== s.answer).map((b) => ({ value: b, tag: 'sesgo', why: s.why })));
      return { kind: 'opcion-multiple', statement: `${s.text}\n\n¿Qué tipo de error se describe principalmente?`, ...o, answer: s.answer, explanation: s.why, hints: ['¿El problema está en a quién se elige, en lo que responden, o es simple azar?'], formulas: [], commonErrors: ['Pensar que todo error es sesgo.'] };
    },
  },
  {
    id: 'muestreo-sistematico', module: 2, topic: 'muestreo', level: 2, count: 15, lesson: 'm2-muestreo',
    make: (rng) => {
      const n = rng.pick([10, 20, 25, 40, 50]);
      const k = rng.pick([4, 5, 8, 10, 12, 20]);
      const N = n * k;
      const r = rng.int(1, k);
      const pos = rng.int(3, Math.min(6, n));
      const ans = r + (pos - 1) * k;
      return {
        kind: 'numerica', level: 2,
        statement: `De una lista de N = ${N} pacientes se quiere una muestra sistemática de n = ${n}. El arranque aleatorio es r = ${r}. ¿Qué número de lista tiene el paciente ${pos}.º de la muestra?`,
        answer: ans, tolerance: 0,
        traps: [{ value: r + pos * k, tag: 'calculo', why: 'El primer elemento es r; el elemento j-ésimo es r + (j − 1)·k.' }, { value: pos * k, tag: 'calculo', why: 'Olvidaste el arranque aleatorio r.' }],
        explanation: `Intervalo k = N/n = ${N}/${n} = ${k}. Elementos: r, r + k, r + 2k… El ${pos}.º es r + (${pos} − 1)·k = ${r} + ${pos - 1}·${k} = ${ans}.`,
        hints: ['Calcula primero k = N/n.', 'El elemento j-ésimo es r + (j − 1)k.'], formulas: ['k = \\dfrac{N}{n}', 'x_j = r + (j-1)k'], commonErrors: ['Empezar a contar desde k en vez de desde r.'],
      };
    },
  },
  {
    id: 'estratificado', module: 2, topic: 'muestreo', level: 3, count: 15, lesson: 'm2-muestreo',
    make: (rng) => {
      const sizes = [rng.int(2, 9) * 100, rng.int(2, 9) * 100, rng.int(1, 6) * 100];
      const N = sizes.reduce((a, b) => a + b, 0);
      const n = N / rng.pick([10, 20, 25, 50].filter((d) => sizes.every((s) => (s % d === 0))));
      const j = rng.int(0, 2);
      const names = ['primer año', 'segundo año', 'tercer año'];
      const ans = (sizes[j] * n) / N;
      return {
        kind: 'numerica', level: 3,
        statement: `Una facultad tiene ${sizes[0]} estudiantes de primer año, ${sizes[1]} de segundo y ${sizes[2]} de tercero. Se toma una muestra estratificada proporcional de n = ${F(n)}. ¿Cuántos estudiantes de ${names[j]} deben incluirse?`,
        answer: Math.round(ans * 1000) / 1000, tolerance: 0.01,
        traps: [{ value: Math.round(n / 3), tag: 'calculo', why: 'Repartir por igual no es proporcional al tamaño del estrato.' }],
        explanation: `nᵢ = n·Nᵢ/N = ${F(n)}·${sizes[j]}/${N} = ${F(ans)}.`,
        hints: ['La fracción de muestreo n/N debe ser la misma en cada estrato.'], formulas: ['n_i = n \\cdot \\dfrac{N_i}{N}'], commonErrors: ['Asignar el mismo número a cada estrato.'],
      };
    },
  },
  {
    id: 'conceptos-m2', module: 2, topic: 'poblacion-muestra', level: 1, count: M2_TF.length, lesson: 'm2-poblacion',
    make: (_rng, i) => {
      const [st, val, why, tag] = M2_TF[i % M2_TF.length];
      return { kind: 'verdadero-falso', statement: st, options: ['Verdadero', 'Falso'], answer: val ? 'Verdadero' : 'Falso', traps: tag ? [{ value: val ? 'Falso' : 'Verdadero', tag, why }] : [], explanation: why, hints: ['Recuerda las definiciones de población, muestra, parámetro y estadístico.'], formulas: [], commonErrors: [] };
    },
  },
];

// ═════════════════════════ MÓDULO 3 ═════════════════════════

const CATS = [
  { what: 'el grupo sanguíneo de los donantes de un día', cats: ['A', 'B', 'AB', 'O'] },
  { what: 'el medio de transporte de los estudiantes', cats: ['Autobús', 'Caminando', 'Bicicleta', 'Automóvil'] },
  { what: 'la especialidad médica preferida por estudiantes de Medicina', cats: ['Pediatría', 'Cirugía', 'Cardiología', 'Neurología'] },
  { what: 'el deporte favorito de un curso', cats: ['Fútbol', 'Baloncesto', 'Natación', 'Voleibol'] },
];

function smallFreqTable(rng: Rng) {
  const c = rng.pick(CATS);
  const f = c.cats.map(() => rng.int(2, 15));
  return { ...c, f, n: f.reduce((a, b) => a + b, 0) };
}

const CHART_Q: { q: string; a: string; others: string[]; why: string; tag?: string }[] = [
  { q: 'Quieres mostrar la distribución de las estaturas (variable continua) de 200 estudiantes agrupadas en intervalos.', a: 'Histograma', others: ['Diagrama de barras', 'Gráfico circular', 'Diagrama de Pareto'], why: 'Para variables continuas agrupadas en intervalos contiguos se usa el histograma: las barras se tocan y el área representa la frecuencia.', tag: 'histograma-barras' },
  { q: 'Quieres comparar cuántos pacientes hay de cada grupo sanguíneo.', a: 'Diagrama de barras', others: ['Histograma', 'Ojiva', 'Polígono de frecuencias'], why: 'Para una variable cualitativa se usa el diagrama de barras (barras separadas, el orden de las categorías es arbitrario).', tag: 'histograma-barras' },
  { q: 'Quieres mostrar qué porcentaje del presupuesto de un hospital se destina a cada área (las partes forman un todo).', a: 'Gráfico circular', others: ['Ojiva', 'Diagrama de dispersión', 'Histograma'], why: 'El gráfico circular muestra partes de un todo; funciona bien con pocas categorías.' },
  { q: 'Quieres estudiar si existe relación entre la estatura y el peso de 50 personas.', a: 'Diagrama de dispersión', others: ['Gráfico circular', 'Diagrama de barras', 'Diagrama de tallo y hojas'], why: 'El diagrama de dispersión representa pares (x, y) de dos variables cuantitativas.' },
  { q: 'Quieres leer fácilmente cuántos estudiantes obtuvieron una nota menor o igual que cierto valor.', a: 'Ojiva', others: ['Gráfico circular', 'Diagrama de barras', 'Diagrama de dispersión'], why: 'La ojiva representa frecuencias acumuladas.' },
  { q: 'Quieres mostrar la evolución mensual del número de casos de gripe durante un año.', a: 'Gráfico de líneas', others: ['Gráfico circular', 'Histograma', 'Diagrama de caja'], why: 'El gráfico de líneas muestra la evolución de una variable a lo largo del tiempo.' },
  { q: 'Quieres identificar las pocas causas que provocan la mayoría de las quejas de un servicio.', a: 'Diagrama de Pareto', others: ['Ojiva', 'Diagrama de dispersión', 'Gráfico de líneas'], why: 'El diagrama de Pareto ordena las categorías de mayor a menor y añade la línea acumulada.' },
  { q: 'Quieres comparar la mediana, los cuartiles y los valores atípicos de las notas de tres cursos.', a: 'Diagrama de caja y bigotes', others: ['Gráfico circular', 'Diagrama de barras', 'Diagrama de Pareto'], why: 'El diagrama de caja resume la distribución con cinco números y señala atípicos; permite comparar grupos.' },
  { q: 'Con 25 datos, quieres una gráfica que conserve los valores originales y muestre la forma de la distribución.', a: 'Diagrama de tallo y hojas', others: ['Gráfico circular', 'Ojiva', 'Gráfico de líneas'], why: 'El tallo y hojas conserva cada dato y a la vez muestra la forma.' },
  { q: 'Quieres comparar, para tres colegios, cuántos estudiantes eligen cada una de cuatro carreras.', a: 'Barras agrupadas', others: ['Histograma', 'Ojiva', 'Gráfico circular'], why: 'Las barras agrupadas comparan una variable categórica entre varios grupos.' },
  { q: 'Las barras de esta gráfica deben dibujarse sin separación porque representan intervalos contiguos de una variable continua.', a: 'Histograma', others: ['Diagrama de barras', 'Diagrama de Pareto', 'Barras apiladas'], why: 'En el histograma las barras son contiguas; en el diagrama de barras están separadas.', tag: 'histograma-barras' },
  { q: 'Quieres mostrar la forma de la distribución uniendo los puntos medios de las barras de un histograma.', a: 'Polígono de frecuencias', others: ['Ojiva', 'Gráfico circular', 'Diagrama de dispersión'], why: 'El polígono de frecuencias une las marcas de clase a la altura de su frecuencia.' },
];

const m3Templates: Template[] = [
  {
    id: 'frecuencia-relativa', module: 3, topic: 'frecuencias', level: 1, count: 15, lesson: 'm3-frecuencias',
    make: (rng) => {
      const t = smallFreqTable(rng);
      const j = rng.int(0, t.cats.length - 1);
      const ans = t.f[j] / t.n;
      const o = options(rng, F(ans, 4), [
        { value: F(t.f[j], 4), tag: 'frec-abs-rel', why: 'Eso es la frecuencia absoluta; la relativa es fᵢ/n.' },
        { value: F(ans * 100, 4), tag: 'frec-abs-rel', why: 'Eso es el porcentaje; la frecuencia relativa es un número entre 0 y 1.' },
        { value: F(t.f[j] / (t.n - t.f[j]), 4), tag: 'calculo', why: 'Dividiste entre los demás en lugar de entre el total n.' },
      ], numericExtras(ans, 4));
      return {
        kind: 'opcion-multiple',
        statement: `Se registró ${t.what}: ${t.cats.map((c, i) => `${c}: ${t.f[i]}`).join(', ')}. ¿Cuál es la frecuencia relativa de «${t.cats[j]}»?`,
        ...o, answer: F(ans, 4),
        explanation: `n = ${t.f.join(' + ')} = ${t.n}. hᵢ = fᵢ/n = ${t.f[j]}/${t.n} ≈ ${F(ans, 4)} (es decir, ${F(ans * 100, 2)} %).`,
        hints: ['Suma todas las frecuencias para obtener n.', 'Frecuencia relativa = frecuencia absoluta / n.'], formulas: ['h_i = \\dfrac{f_i}{n}'], commonErrors: ['Confundir frecuencia absoluta y relativa.'],
      };
    },
  },
  {
    id: 'frecuencia-acumulada', module: 3, topic: 'frecuencias', level: 2, count: 15, lesson: 'm3-frecuencias',
    make: (rng) => {
      const vals = [0, 1, 2, 3, 4, 5];
      const f = vals.map(() => rng.int(1, 12));
      const j = rng.int(1, 4);
      const Fj = f.slice(0, j + 1).reduce((a, b) => a + b, 0);
      const o = options(rng, String(Fj), [
        { value: String(f[j]), tag: 'acumulada', why: 'Eso es la frecuencia absoluta de ese valor, no la acumulada.' },
        { value: String(f.slice(0, j).reduce((a, b) => a + b, 0)), tag: 'acumulada', why: 'Falta sumar la frecuencia del propio valor.' },
        { value: String(f.slice(j).reduce((a, b) => a + b, 0)), tag: 'acumulada', why: 'Acumulaste desde arriba: Fᵢ suma desde el primer valor hasta el actual.' },
      ], [String(Fj + 1), String(Fj - 1)]);
      return {
        kind: 'opcion-multiple',
        statement: `Número de consultas médicas en un mes de un grupo de personas:\n\n| Consultas | ${vals.join(' | ')} |\n|---|${vals.map(() => '---').join('|')}|\n| fᵢ | ${f.join(' | ')} |\n\n¿Cuál es la frecuencia absoluta acumulada F para ${vals[j]} consultas?`,
        ...o, answer: String(Fj),
        explanation: `F₍${vals[j]}₎ = ${f.slice(0, j + 1).join(' + ')} = ${Fj}: personas con ${vals[j]} consultas o menos.`,
        hints: ['La acumulada suma todas las frecuencias hasta ese valor (incluido).'], formulas: ['F_i = \\sum_{j \\le i} f_j'], commonErrors: ['Olvidar incluir la frecuencia del propio valor.'],
      };
    },
  },
  {
    id: 'completar-tabla', module: 3, topic: 'tablas', level: 3, count: 15, lesson: 'm3-tablas',
    make: (rng) => {
      const vals = [1, 2, 3, 4];
      let f = vals.map(() => rng.int(1, 10));
      const s = f.reduce((a, b) => a + b, 0);
      // Escalar para que n sea 20, 25, 40 o 50 y las relativas sean exactas.
      const target = [20, 25, 40, 50].find((t) => t >= s) ?? 50;
      f[f.length - 1] += target - s;
      if (f[f.length - 1] <= 0) f = [5, 5, 5, 5].map((x, i) => (i === 3 ? target - 15 : x));
      const rows = M.unwrap(M.tableFromFrequencies(vals, f));
      const blanks: [number, number][] = [[rng.int(0, 3), 2], [rng.int(0, 3), 3], [rng.int(1, 3), 4]];
      const answers: Record<string, number> = {};
      const tableRows: (string | number | null)[][] = rows.map((r) => [r.value, r.fi, r.Fi, r.hi, r.Hi]);
      for (const [ri, ci] of blanks) {
        answers[`${ri},${ci}`] = tableRows[ri][ci] as number;
        tableRows[ri][ci] = null;
      }
      return {
        kind: 'tabla',
        statement: `Completa las celdas vacías de la tabla de frecuencias (n = ${target}). Escribe las frecuencias relativas como decimales.`,
        table: { headers: ['xᵢ', 'fᵢ', 'Fᵢ', 'hᵢ', 'Hᵢ'], rows: tableRows, answers, tolerance: 0.005 },
        answer: 'tabla',
        explanation: rows.map((r) => `x = ${r.value}: f = ${r.fi}, F = ${r.Fi}, h = ${r.fi}/${target} = ${F(r.hi, 4)}, H = ${r.Fi}/${target} = ${F(r.Hi, 4)}`).join('\n'),
        hints: ['Fᵢ = Fᵢ₋₁ + fᵢ', 'hᵢ = fᵢ/n y Hᵢ = Fᵢ/n'], formulas: ['F_i = F_{i-1} + f_i', 'h_i = \\dfrac{f_i}{n}', 'H_i = \\dfrac{F_i}{n}'], commonErrors: ['Dividir entre un número distinto de n.'],
      };
    },
  },
  {
    id: 'sturges', module: 3, topic: 'intervalos', level: 2, count: 12, lesson: 'm3-intervalos',
    make: (rng) => {
      const n = rng.pick([20, 30, 40, 50, 64, 80, 100, 120, 150, 200, 250, 500]);
      const raw = M.sturges(n);
      const k = Math.round(raw);
      return {
        kind: 'numerica', statement: `Con n = ${n} datos, ¿cuántos intervalos recomienda la regla de Sturges (redondeando al entero más próximo)?`, answer: k, tolerance: 0,
        traps: [{ value: Math.round(Math.sqrt(n)), tag: 'calculo', why: 'Eso corresponde a la regla de la raíz, no a la de Sturges.' }, { value: Math.round(1 + Math.log10(n)), tag: 'calculo', why: 'Falta multiplicar log₁₀(n) por 3,322.' }],
        explanation: `k = 1 + 3,322·log₁₀(${n}) = 1 + 3,322·${F(Math.log10(n), 4)} ≈ ${F(raw, 3)} → ${k}.`,
        hints: ['k = 1 + 3,322·log₁₀ n (equivale a 1 + log₂ n).'], formulas: ['k = 1 + \\log_2 n \\approx 1 + 3{,}322\\log_{10} n'], commonErrors: ['Olvidar el factor 3,322.'],
      };
    },
  },
  {
    id: 'amplitud', module: 3, topic: 'intervalos', level: 2, count: 12, lesson: 'm3-intervalos',
    make: (rng) => {
      const mn = rng.int(10, 60);
      const k = rng.int(4, 8);
      const R = rng.int(k * 3, k * 9);
      const mx = mn + R;
      const A = Math.ceil(R / k);
      return {
        kind: 'numerica', statement: `Unos datos enteros tienen mínimo ${mn} y máximo ${mx}. Si se usan k = ${k} intervalos de igual amplitud, ¿cuál es la amplitud A (redondeada hacia arriba a un entero)?`, answer: A, tolerance: 0,
        traps: [{ value: R, tag: 'calculo', why: 'Eso es el rango; falta dividir entre k.' }, { value: Math.floor(R / k), tag: 'calculo', why: 'Si se redondea hacia abajo, los intervalos no alcanzan a cubrir el máximo.' }],
        explanation: `R = ${mx} − ${mn} = ${R}. A = R/k = ${R}/${k} ≈ ${F(R / k, 3)} → se redondea hacia arriba: A = ${A}.`,
        hints: ['Rango = máximo − mínimo.', 'A = R/k, redondeando hacia arriba.'], formulas: ['A = \\dfrac{R}{k}'], commonErrors: ['Redondear hacia abajo.'],
      };
    },
  },
  {
    id: 'marca-clase', module: 3, topic: 'intervalos', level: 1, count: 12, lesson: 'm3-intervalos',
    make: (rng) => {
      const L = rng.int(1, 40) * 5;
      const A = rng.pick([4, 5, 6, 10, 15]);
      const x = (L + L + A) / 2;
      return {
        kind: 'numerica', statement: `¿Cuál es la marca de clase del intervalo [${L}; ${L + A})?`, answer: x, tolerance: 1e-9,
        traps: [{ value: A, tag: 'calculo', why: 'Eso es la amplitud.' }, { value: L + A, tag: 'calculo', why: 'Eso es el límite superior.' }],
        explanation: `xᵢ = (${L} + ${L + A})/2 = ${F(x)}.`, hints: ['Es el punto medio del intervalo.'], formulas: ['x_i = \\dfrac{L_i + L_s}{2}'], commonErrors: [],
      };
    },
  },
  {
    id: 'interpretar-grafico', module: 3, topic: 'graficas', level: 2, count: 15, lesson: 'm3-graficas',
    make: (rng) => {
      const t = smallFreqTable(rng);
      const j = rng.int(0, t.cats.length - 1);
      const p = (t.f[j] / t.n) * 100;
      const o = options(rng, F(p, 1) + ' %', [
        { value: F(t.f[j], 1) + ' %', tag: 'frec-abs-rel', why: 'Leíste la frecuencia absoluta como si fuera un porcentaje.' },
        { value: F(100 / t.cats.length, 1) + ' %', tag: 'calculo', why: 'Supusiste que todas las categorías tienen el mismo peso.' },
        { value: F((t.f[j] / Math.max(...t.f)) * 100, 1) + ' %', tag: 'calculo', why: 'Comparaste con la barra más alta, no con el total.' },
      ], [F(p + 5, 1) + ' %', F(p - 3, 1) + ' %']);
      return {
        kind: 'grafica', chart: { type: 'barras', labels: t.cats, values: t.f, title: `Frecuencias: ${t.what}`, yLabel: 'Frecuencia absoluta' },
        statement: `El diagrama de barras muestra ${t.what}. ¿Qué porcentaje del total corresponde a «${t.cats[j]}»?`, ...o, answer: F(p, 1) + ' %',
        explanation: `n = ${t.n}. Porcentaje = ${t.f[j]}/${t.n}·100 ≈ ${F(p, 1)} %.`, hints: ['Lee la altura de cada barra y súmalas para obtener n.'], formulas: ['p_i = \\dfrac{f_i}{n}\\cdot 100'], commonErrors: ['Confundir frecuencia absoluta con porcentaje.'],
      };
    },
  },
  {
    id: 'tipo-grafico', module: 3, topic: 'graficas', level: 2, count: CHART_Q.length, lesson: 'm3-graficas',
    make: (rng, i) => {
      const q = CHART_Q[i % CHART_Q.length];
      const o = options(rng, q.a, q.others.map((x) => ({ value: x, tag: q.tag ?? 'grafica', why: q.why })));
      return { kind: 'opcion-multiple', statement: `${q.q} ¿Qué gráfica es la más adecuada?`, ...o, answer: q.a, explanation: q.why, hints: ['¿La variable es cualitativa o cuantitativa? ¿Discreta o continua? ¿Interesa el tiempo, la relación o lo acumulado?'], formulas: [], commonErrors: ['Confundir histograma y diagrama de barras.'] };
    },
  },
  {
    id: 'histograma-densidad', module: 3, topic: 'graficas', level: 4, count: 10, lesson: 'm3-histograma',
    make: (rng) => {
      const a = rng.pick([5, 10]);
      const b = rng.pick([10, 15, 20]);
      const f1 = rng.int(4, 20);
      const f2 = rng.int(4, 20);
      const d2 = f2 / b;
      return {
        kind: 'numerica', statement: `Un histograma tiene dos clases: [0; ${a}) con f = ${f1} y [${a}; ${a + b}) con f = ${f2}. Como las amplitudes son distintas, la altura de cada barra debe ser la densidad de frecuencia. ¿Cuál es la altura de la segunda barra?`, answer: Math.round(d2 * 1e6) / 1e6, tolerance: 0.005,
        traps: [{ value: f2, tag: 'histograma-barras', why: 'Con amplitudes desiguales, usar la frecuencia como altura exagera las clases anchas: el área debe ser proporcional a la frecuencia.' }],
        explanation: `Densidad = fᵢ/Aᵢ = ${f2}/${b} = ${F(d2, 4)}. Así, área = densidad × amplitud = ${f2}.`, hints: ['En un histograma lo que representa la frecuencia es el área de la barra.'], formulas: ['d_i = \\dfrac{f_i}{A_i}'], commonErrors: ['Usar fᵢ como altura con amplitudes desiguales.'],
      };
    },
  },
  {
    id: 'porcentaje-acumulado', module: 3, topic: 'frecuencias', level: 3, count: 12, lesson: 'm3-frecuencias',
    make: (rng) => {
      const f = [rng.int(2, 9), rng.int(5, 15), rng.int(5, 15), rng.int(2, 9)];
      const n = f.reduce((a, b) => a + b, 0);
      const j = rng.int(1, 2);
      const P = (f.slice(0, j + 1).reduce((a, b) => a + b, 0) / n) * 100;
      const labels = ['[50; 60)', '[60; 70)', '[70; 80)', '[80; 90]'];
      return {
        kind: 'numerica', statement: `Glucosa en ayunas (mg/dL) de ${n} personas: ${labels.map((l, i) => `${l}: ${f[i]}`).join(', ')}. ¿Qué porcentaje de personas tiene glucosa menor que ${60 + 10 * j + 10} mg/dL? (redondea a 2 decimales)`,
        answer: Math.round(P * 100) / 100, tolerance: 0.011, unit: '%',
        traps: [{ value: Math.round((f[j] / n) * 10000) / 100, tag: 'acumulada', why: 'Calculaste solo el porcentaje de esa clase, no el acumulado.' }],
        explanation: `Pᵢ = Fᵢ/n·100 = ${f.slice(0, j + 1).join(' + ')} / ${n} · 100 ≈ ${F(P, 2)} %.`, hints: ['Necesitas la frecuencia acumulada hasta esa clase.'], formulas: ['P_i = \\dfrac{F_i}{n}\\cdot 100'], commonErrors: ['Usar la frecuencia simple en lugar de la acumulada.'],
      };
    },
  },
];

// ═════════════════════════ MÓDULO 4 ═════════════════════════

const m4Templates: Template[] = [
  {
    id: 'media-simple', module: 4, topic: 'media', level: 1, count: 20, lesson: 'm4-media',
    make: (rng, i) => {
      const c = CTX_NUM[i % CTX_NUM.length];
      const n = rng.int(5, 9);
      const xs = randData(rng, n, c.lo, c.hi);
      const m = M.unwrap(M.mean(xs));
      const med = M.unwrap(M.median(xs));
      const o = options(rng, F(m), [
        { value: F(M.sum(xs) / (n - 1)), tag: 'n-vs-n1', why: 'Dividiste entre n − 1; la media se divide entre n.' },
        { value: F(med), tag: 'media-mediana', why: 'Ese valor es la mediana, no la media.' },
        { value: F(M.sum(xs.slice(1)) / n), tag: 'calculo', why: 'Olvidaste sumar un dato.' },
      ], numericExtras(m));
      return {
        kind: 'opcion-multiple', level: i < 14 ? 1 : 2, statement: `Estos son ${c.what}: ${dataStr(xs)}. Calcula la media aritmética.`, ...o, answer: F(m),
        explanation: `x̄ = Σxᵢ/n = (${xs.join(' + ')})/${n} = ${M.sum(xs)}/${n} ≈ ${F(m)} ${c.unit}.`,
        hints: ['Suma todos los datos.', `Divide entre el número de datos n = ${n}.`], formulas: ['\\bar{x} = \\dfrac{\\sum_{i=1}^{n} x_i}{n}'], commonErrors: ['Dividir entre n − 1.', 'Confundir media con mediana.'],
      };
    },
  },
  {
    id: 'mediana', module: 4, topic: 'mediana', level: 1, count: 20, lesson: 'm4-mediana',
    make: (rng, i) => {
      const n = i % 2 === 0 ? rng.int(3, 4) * 2 + 1 : rng.int(3, 4) * 2;
      let xs = randData(rng, n, 1, 40);
      // Garantizar que el centro sin ordenar difiera de la mediana correcta.
      let tries = 0;
      while (tries++ < 20) {
        const unsortedMid = n % 2 ? xs[(n - 1) / 2] : (xs[n / 2 - 1] + xs[n / 2]) / 2;
        if (unsortedMid !== M.unwrap(M.median(xs))) break;
        xs = rng.shuffle(xs);
      }
      const med = M.unwrap(M.median(xs));
      const unsortedMid = n % 2 ? xs[(n - 1) / 2] : (xs[n / 2 - 1] + xs[n / 2]) / 2;
      const s = M.sorted(xs);
      const traps: Trap[] = [
        { value: F(unsortedMid), tag: 'olvidar-ordenar', why: 'Tomaste el dato central sin ordenar los datos primero.' },
        { value: F(M.unwrap(M.mean(xs))), tag: 'media-mediana', why: 'Ese valor es la media.' },
      ];
      if (n % 2 === 0) traps.push({ value: F(s[n / 2]), tag: 'mediana-par', why: 'Con n par, la mediana es el promedio de los dos valores centrales.' });
      else traps.push({ value: F(s[(n - 1) / 2 + 1]), tag: 'calculo', why: 'La posición central es (n + 1)/2.' });
      const o = options(rng, F(med), traps, numericExtras(med));
      return {
        kind: 'opcion-multiple', level: n % 2 === 0 ? 2 : 1, statement: `Calcula la mediana de: ${dataStr(xs)}.`, ...o, answer: F(med),
        explanation: `Ordenados: ${dataStr(s)}. n = ${n} (${n % 2 ? 'impar' : 'par'}). ${n % 2 ? `La mediana es el dato en la posición (n + 1)/2 = ${(n + 1) / 2}: ${F(med)}.` : `Es el promedio de las posiciones ${n / 2} y ${n / 2 + 1}: (${s[n / 2 - 1]} + ${s[n / 2]})/2 = ${F(med)}.`}`,
        hints: ['¡Primero ordena los datos!', 'Con n par, promedia los dos centrales.'], formulas: ['Me = x_{((n+1)/2)} \\text{ si } n \\text{ impar}', 'Me = \\dfrac{x_{(n/2)} + x_{(n/2+1)}}{2} \\text{ si } n \\text{ par}'], commonErrors: ['Olvidar ordenar los datos.'],
      };
    },
  },
  {
    id: 'moda', module: 4, topic: 'moda', level: 1, count: 15, lesson: 'm4-moda',
    make: (rng, i) => {
      const kind = i % 3;
      const base = rng.shuffle([2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 5);
      let xs: number[];
      if (kind === 0) xs = [...base, base[0], base[0]];
      else if (kind === 1) xs = [...base, base[0], base[1]];
      else xs = [...base];
      xs = rng.shuffle(xs);
      const r = M.unwrap(M.mode(xs));
      const correct = r.kind === 'sin-moda' ? 'No tiene moda' : r.modes.join(' y ');
      const o = options(rng, correct, [
        { value: 'No tiene moda', tag: 'moda', why: 'Sí hay valores que se repiten más que los demás.' },
        { value: String(M.sorted(xs)[Math.floor(xs.length / 2)]), tag: 'media-mediana', why: 'Ese es el dato central (mediana aproximada), no el más frecuente.' },
        { value: String(r.frequency), tag: 'moda', why: 'Esa es la frecuencia de la moda, no el valor modal.' },
        { value: String(base[2]), tag: 'moda', why: 'Ese valor aparece una sola vez.' },
      ]);
      return {
        kind: 'opcion-multiple', statement: `Determina la moda de: ${xs.join('; ')}.`, ...o, answer: correct,
        explanation: r.kind === 'sin-moda' ? 'Todos los valores aparecen el mismo número de veces; según la convención adoptada, el conjunto no tiene moda.' : `${r.modes.join(' y ')} aparece${r.modes.length > 1 ? 'n' : ''} ${r.frequency} veces, más que cualquier otro valor (${r.kind}).`,
        hints: ['Cuenta cuántas veces aparece cada valor.'], formulas: [], commonErrors: ['Dar la frecuencia en lugar del valor.'],
      };
    },
  },
  {
    id: 'media-ponderada', module: 4, topic: 'media', level: 2, count: 15, lesson: 'm4-media',
    make: (rng) => {
      const notes = [rng.int(10, 20), rng.int(8, 20), rng.int(10, 20)];
      const w = rng.pick([[20, 30, 50], [25, 25, 50], [30, 30, 40], [10, 40, 50], [40, 20, 40]]);
      const wm = M.unwrap(M.weightedMean(notes, w));
      const sm = M.unwrap(M.mean(notes));
      const o = options(rng, F(wm), [
        { value: F(sm), tag: 'media-ponderada', why: 'Calculaste la media simple ignorando los pesos.' },
        { value: F(M.sum(notes.map((x, i) => x * w[i]))), tag: 'media-ponderada', why: 'Falta dividir entre la suma de los pesos.' },
        { value: F(M.sum(notes.map((x, i) => x * w[i])) / 3), tag: 'media-ponderada', why: 'Dividiste entre el número de notas en lugar de entre Σwᵢ.' },
      ], numericExtras(wm));
      return {
        kind: 'opcion-multiple', level: 2,
        statement: `Un estudiante obtuvo ${notes[0]} en tareas (${w[0]} %), ${notes[1]} en el examen parcial (${w[1]} %) y ${notes[2]} en el examen final (${w[2]} %). ¿Cuál es su nota final?`, ...o, answer: F(wm),
        explanation: `x̄_w = Σwᵢxᵢ/Σwᵢ = (${notes.map((x, i) => `${w[i]}·${x}`).join(' + ')})/${M.sum(w)} = ${M.sum(notes.map((x, i) => x * w[i]))}/${M.sum(w)} ≈ ${F(wm)}.`,
        hints: ['Multiplica cada nota por su peso.', 'Divide entre la suma de los pesos.'], formulas: ['\\bar{x}_w = \\dfrac{\\sum w_i x_i}{\\sum w_i}'], commonErrors: ['Calcular la media simple.'],
      };
    },
  },
  {
    id: 'media-agrupada', module: 4, topic: 'agrupados', level: 3, count: 12, lesson: 'm4-agrupados',
    make: (rng) => {
      const L0 = rng.pick([0, 10, 20, 40, 150]);
      const A = rng.pick([5, 10, 20]);
      const f = [rng.int(2, 10), rng.int(5, 15), rng.int(5, 15), rng.int(1, 8)];
      const g = M.unwrap(M.groupedFromFrequencies(f.map((_, i) => L0 + i * A), f.map((_, i) => L0 + (i + 1) * A), f));
      const m = M.unwrap(M.groupedMean(g.rows));
      return {
        kind: 'numerica', statement: `Calcula la media aproximada de la distribución agrupada:\n\n| Intervalo | fᵢ |\n|---|---|\n${g.rows.map((r) => `| ${r.value} | ${r.fi} |`).join('\n')}\n\n(Redondea a 2 decimales.)`,
        answer: Math.round(m * 100) / 100, tolerance: 0.011,
        traps: [{ value: Math.round(M.unwrap(M.mean(g.rows.map((r) => r.mark))) * 100) / 100, tag: 'media-ponderada', why: 'Promediaste las marcas de clase sin ponderar por las frecuencias.' }, { value: Math.round((M.sum(g.rows.map((r) => r.lower * r.fi)) / g.n) * 100) / 100, tag: 'agrupados', why: 'Usaste el límite inferior en lugar de la marca de clase.' }],
        explanation: `Marcas: ${g.rows.map((r) => F(r.mark)).join(', ')}. x̄ ≈ Σfᵢxᵢ/n = ${F(M.sum(g.rows.map((r) => r.fi * r.mark)))}/${g.n} ≈ ${F(m)}. Es una aproximación: se supone que cada dato vale la marca de su clase.`,
        hints: ['Calcula la marca de clase de cada intervalo.', 'Multiplica por fᵢ, suma y divide entre n.'], formulas: ['\\bar{x} \\approx \\dfrac{\\sum f_i x_i}{n}'], commonErrors: ['No ponderar por fᵢ.'],
      };
    },
  },
  {
    id: 'mediana-agrupada', module: 4, topic: 'agrupados', level: 4, count: 12, lesson: 'm4-agrupados',
    make: (rng) => {
      const L0 = rng.pick([0, 20, 50, 100]);
      const A = rng.pick([10, 20]);
      const f = [rng.int(2, 10), rng.int(5, 15), rng.int(5, 15), rng.int(1, 8)];
      const g = M.unwrap(M.groupedFromFrequencies(f.map((_, i) => L0 + i * A), f.map((_, i) => L0 + (i + 1) * A), f));
      const q = M.unwrap(M.groupedQuantile(g.rows, 0.5));
      return {
        kind: 'numerica', statement: `Calcula la mediana (por interpolación) de la distribución:\n\n| Intervalo | fᵢ |\n|---|---|\n${g.rows.map((r) => `| ${r.value} | ${r.fi} |`).join('\n')}\n\n(Redondea a 2 decimales.)`,
        answer: Math.round(q.value * 100) / 100, tolerance: 0.011,
        traps: [{ value: g.rows[q.classIndex].mark, tag: 'agrupados', why: 'La marca de la clase mediana no es la mediana: hay que interpolar.' }],
        explanation: `${q.explanation} Es una aproximación que supone los datos uniformemente repartidos dentro de la clase.`,
        hints: ['Calcula n/2 y busca la primera clase con Fᵢ ≥ n/2.', 'Aplica Me = Lᵢ + ((n/2 − Fᵢ₋₁)/fᵢ)·A.'], formulas: ['Me = L_i + \\dfrac{\\frac{n}{2} - F_{i-1}}{f_i}\\,A'], commonErrors: ['Usar Fᵢ en lugar de Fᵢ₋₁.'],
      };
    },
  },
  {
    id: 'cuartiles', module: 4, topic: 'posicion', level: 3, count: 15, lesson: 'm4-cuantiles',
    make: (rng, i) => {
      const n = rng.int(7, 12);
      const xs = randData(rng, n, 1, 50);
      const which = i % 2 === 0 ? 0.25 : 0.75;
      const name = which === 0.25 ? 'Q₁' : 'Q₃';
      const q6 = M.unwrap(M.quantile(xs, which, 'tipo6'));
      const q7 = M.unwrap(M.quantile(xs, which, 'tipo7'));
      const o = options(rng, F(q6), [
        { value: F(q7), tag: 'cuantil-metodo', why: 'Ese resultado usa la posición 1 + (n − 1)p (otra convención), no (n + 1)p.' },
        { value: F(M.unwrap(M.quantile(xs, 0.5, 'tipo6'))), tag: 'calculo', why: 'Esa es la mediana (Q₂).' },
        { value: F(xs[Math.min(n - 1, Math.round((n + 1) * which) - 1)]), tag: 'olvidar-ordenar', why: 'Usaste la posición sobre los datos sin ordenar.' },
      ], numericExtras(q6));
      return {
        kind: 'opcion-multiple', statement: `Datos: ${dataStr(xs)}. Calcula ${name} usando la convención de posición h = (n + 1)p con interpolación lineal.`, ...o, answer: F(q6),
        explanation: `Ordenados: ${dataStr(M.sorted(xs))}. ${M.unwrap(M.quantileDetail(xs, which, 'tipo6')).explanation} (Con la convención de Excel PERCENTIL.INC, 1 + (n − 1)p, se obtendría ${F(q7)}.)`,
        hints: ['Ordena los datos.', `Calcula la posición h = (n + 1)·${F(which)}.`, 'Si h no es entero, interpola entre los dos datos vecinos.'], formulas: ['h = (n+1)p', 'Q = x_{(\\lfloor h \\rfloor)} + (h - \\lfloor h \\rfloor)(x_{(\\lfloor h \\rfloor + 1)} - x_{(\\lfloor h \\rfloor)})'], commonErrors: ['No ordenar los datos.', 'Mezclar convenciones de cálculo.'],
      };
    },
  },
  {
    id: 'percentil', module: 4, topic: 'posicion', level: 3, count: 12, lesson: 'm4-cuantiles',
    make: (rng) => {
      const n = rng.int(8, 15);
      const xs = randData(rng, n, 40, 100);
      const p = rng.pick([10, 20, 30, 40, 60, 70, 80, 90]);
      const q = M.unwrap(M.quantile(xs, p / 100, 'tipo7'));
      return {
        kind: 'numerica', statement: `Pesos (kg): ${dataStr(xs)}. Calcula el percentil P${p} con la convención h = 1 + (n − 1)p (Excel PERCENTIL.INC). Redondea a 2 decimales.`,
        answer: Math.round(q * 100) / 100, tolerance: 0.011,
        traps: [{ value: Math.round(M.unwrap(M.quantile(xs, p / 100, 'tipo6')) * 100) / 100, tag: 'cuantil-metodo', why: 'Usaste la convención (n + 1)p.' }],
        explanation: `${M.unwrap(M.quantileDetail(xs, p / 100, 'tipo7')).explanation}`, hints: ['h = 1 + (n − 1)·p con p en tanto por uno.'], formulas: ['h = 1 + (n-1)p'], commonErrors: ['Usar p en porcentaje (p = 30 en lugar de 0,30).'],
      };
    },
  },
  {
    id: 'dato-faltante', module: 4, topic: 'media', level: 5, count: 12, lesson: 'm4-media',
    make: (rng) => {
      const n = rng.int(4, 6);
      const xs = randData(rng, n, 10, 20);
      const target = rng.int(13, 18);
      const missing = target * (n + 1) - M.sum(xs);
      return {
        kind: 'numerica', statement: `Las notas de ${n} pruebas de un estudiante son ${dataStr(xs)}. ¿Qué nota necesita en la prueba ${n + 1} para que su promedio sea exactamente ${target}?`, answer: missing, tolerance: 1e-9,
        traps: [{ value: target * n - M.sum(xs), tag: 'calculo', why: 'El nuevo promedio incluye n + 1 notas.' }],
        explanation: `Se necesita Σ = ${target}·${n + 1} = ${target * (n + 1)}. Ya suma ${M.sum(xs)}, así que falta ${missing}.${missing > 20 || missing < 0 ? ' (Matemáticamente; si la escala es de 0 a 20, el objetivo sería imposible).' : ''}`,
        hints: ['Si la media de n + 1 datos es m, su suma es m·(n + 1).'], formulas: ['\\sum x_i = n\\,\\bar{x}'], commonErrors: ['Usar n en lugar de n + 1.'],
      };
    },
  },
  {
    id: 'efecto-atipico', module: 4, topic: 'robustez', level: 3, count: 10, lesson: 'm4-robustez',
    make: (rng) => {
      const xs = randData(rng, 6, 20, 30);
      const out = rng.int(90, 200);
      const ys = [...xs, out];
      const dm = M.unwrap(M.mean(ys)) - M.unwrap(M.mean(xs));
      const dmed = M.unwrap(M.median(ys)) - M.unwrap(M.median(xs));
      const correct = 'La media cambia mucho más que la mediana';
      const o = options(rng, correct, [
        { value: 'La mediana cambia mucho más que la media', tag: 'media-mediana', why: 'La mediana solo depende de la posición central; un valor extremo apenas la mueve.' },
        { value: 'Ambas cambian lo mismo', tag: 'media-mediana', why: 'La media usa el valor de cada dato; la mediana solo su orden.' },
        { value: 'Ninguna de las dos cambia', tag: 'media-mediana', why: 'La media siempre se ve afectada por un nuevo valor distinto de ella.' },
      ]);
      return {
        kind: 'opcion-multiple', statement: `Al conjunto ${dataStr(xs)} se le añade el valor atípico ${out}. ¿Qué ocurre?`, ...o, answer: correct,
        explanation: `La media aumenta ${F(dm)} unidades; la mediana cambia ${F(dmed)}. La mediana es una medida robusta (resistente a valores extremos).`, hints: ['Calcula media y mediana antes y después.'], formulas: [], commonErrors: ['Creer que la mediana es tan sensible como la media.'],
      };
    },
  },
  {
    id: 'puntuacion-z', module: 4, topic: 'posicion', level: 4, count: 12, extension: true, lesson: 'm4-z',
    make: (rng) => {
      const mu = rng.int(50, 80);
      const s = rng.int(4, 12);
      const x = mu + rng.int(-25, 25);
      const z = (x - mu) / s;
      return {
        kind: 'numerica', statement: `En un examen, la media fue ${mu} y la desviación estándar ${s}. ¿Cuál es la puntuación Z de un estudiante que obtuvo ${x}? (2 decimales)`, answer: Math.round(z * 100) / 100, tolerance: 0.011,
        traps: [{ value: Math.round(((x - mu) / (s * s)) * 100) / 100, tag: 'sd-var', why: 'Dividiste entre la varianza; Z se divide entre la desviación estándar.' }, { value: x - mu, tag: 'calculo', why: 'Falta dividir entre σ.' }],
        explanation: `z = (x − μ)/σ = (${x} − ${mu})/${s} ≈ ${F(z)}: el dato está ${F(Math.abs(z))} desviaciones estándar ${z >= 0 ? 'por encima' : 'por debajo'} de la media.`, hints: ['Resta la media y divide entre la desviación estándar.'], formulas: ['z = \\dfrac{x - \\mu}{\\sigma}'], commonErrors: ['Dividir entre la varianza.'],
      };
    },
  },
  {
    id: 'media-geometrica', module: 4, topic: 'medias-avanzadas', level: 4, count: 8, extension: true, lesson: 'm4-medias-avanzadas',
    make: (rng) => {
      const r = [rng.pick([5, 10, 20, 25]), rng.pick([-10, 10, 20, 50]), rng.pick([0, 10, 20])];
      const factors = r.map((x) => 1 + x / 100);
      const g = M.unwrap(M.geometricMean(factors));
      const ans = Math.round((g - 1) * 10000) / 100;
      return {
        kind: 'numerica', statement: `Una población bacteriana crece ${r.map((x) => `${x} %`).join(', ')} en tres horas consecutivas. ¿Cuál es la tasa media de crecimiento por hora? (en %, 2 decimales)`, answer: ans, tolerance: 0.011, unit: '%',
        traps: [{ value: Math.round(M.unwrap(M.mean(r)) * 100) / 100, tag: 'calculo', why: 'Para tasas de crecimiento multiplicativas se usa la media geométrica de los factores, no la media aritmética.' }],
        explanation: `Factores: ${factors.map((x) => F(x)).join(', ')}. G = (${factors.map((x) => F(x)).join('·')})^(1/3) ≈ ${F(g, 5)} → tasa ≈ ${F(ans)} %.`, hints: ['Convierte cada porcentaje en factor 1 + r.'], formulas: ['G = \\sqrt[n]{\\prod x_i}'], commonErrors: ['Promediar aritméticamente porcentajes de crecimiento.'],
      };
    },
  },
];

// ═════════════════════════ MÓDULO 5 ═════════════════════════

const M5_TF: [string, boolean, string, string?][] = [
  ['La regla empírica 68–95–99,7 se puede aplicar a cualquier conjunto de datos.', false, 'Solo es válida (aproximadamente) para distribuciones normales o con forma de campana simétrica.', 'regla-empirica'],
  ['La varianza nunca puede ser negativa.', true, 'Es una suma de cuadrados dividida entre un número positivo.'],
  ['Si a todos los datos se les suma 10, la desviación estándar aumenta en 10.', false, 'Sumar una constante desplaza los datos, pero no cambia su dispersión.', 'transformacion'],
  ['Si todos los datos se multiplican por 3, la varianza se multiplica por 9.', true, 'Var(bX) = b²·Var(X).', 'transformacion'],
  ['La desviación estándar se expresa en las mismas unidades que los datos.', true, 'Por eso es más interpretable que la varianza (unidades al cuadrado).', 'sd-var'],
  ['El rango es una medida resistente a los valores atípicos.', false, 'Solo usa el mínimo y el máximo: es muy sensible a los extremos.'],
  ['El rango intercuartílico es menos sensible a los valores atípicos que el rango.', true, 'Usa Q₁ y Q₃, que no dependen de los extremos.'],
  ['Se divide entre n − 1 en la varianza muestral para que, en promedio, estime sin sesgo la varianza poblacional.', true, 'Las desviaciones respecto a x̄ son, en promedio, menores que respecto a μ; n − 1 lo compensa.', 'n-vs-n1'],
  ['Si todos los datos son iguales, la desviación estándar es 0.', true, 'No hay ninguna variabilidad.'],
  ['El coeficiente de variación es útil para comparar la dispersión de variables con distintas unidades.', true, 'Es adimensional, siempre que la media sea positiva y la variable esté en escala de razón.', 'cv-unidades'],
  ['El coeficiente de variación de temperaturas en °C es siempre interpretable.', false, 'La escala °C no tiene cero absoluto: el CV cambia si se pasa a °F y puede no tener sentido.', 'cv-unidades'],
  ['La suma de las desviaciones respecto a la media siempre es cero.', true, 'Σ(xᵢ − x̄) = Σxᵢ − n·x̄ = 0. Por eso se elevan al cuadrado o se toma su valor absoluto.'],
];

const m5Templates: Template[] = [
  {
    id: 'rango', module: 5, topic: 'dispersion', level: 1, count: 12, lesson: 'm5-rango',
    make: (rng) => {
      const xs = randData(rng, rng.int(6, 9), 10, 80);
      const R = M.unwrap(M.range(xs));
      return {
        kind: 'numerica', statement: `Calcula el rango de: ${dataStr(xs)}.`, answer: R, tolerance: 0,
        traps: [{ value: xs[xs.length - 1] - xs[0], tag: 'olvidar-ordenar', why: 'Restaste el último menos el primero sin buscar el máximo y el mínimo.' }],
        explanation: `R = máx − mín = ${Math.max(...xs)} − ${Math.min(...xs)} = ${R}.`, hints: ['Busca el mayor y el menor valor.'], formulas: ['R = x_{\\max} - x_{\\min}'], commonErrors: ['Usar el primer y el último dato sin ordenar.'],
      };
    },
  },
  {
    id: 'varianza-poblacional', module: 5, topic: 'varianza', level: 2, count: 15, lesson: 'm5-varianza',
    make: (rng) => {
      const xs = randData(rng, rng.int(4, 6), 1, 12);
      const vp = M.unwrap(M.variance(xs, 'poblacional'));
      const vs = M.unwrap(M.variance(xs, 'muestral'));
      const o = options(rng, F(vp), [
        { value: F(vs), tag: 'n-vs-n1', why: 'Dividiste entre n − 1 (varianza muestral); el enunciado pide la poblacional (÷ N).' },
        { value: F(Math.sqrt(vp)), tag: 'sd-var', why: 'Esa es la desviación estándar (la raíz de la varianza).' },
        { value: F(M.unwrap(M.meanAbsoluteDeviation(xs))), tag: 'cuadrado-olvidado', why: 'Usaste desviaciones absolutas sin elevar al cuadrado.' },
      ], numericExtras(vp));
      const m = M.unwrap(M.mean(xs));
      return {
        kind: 'opcion-multiple', statement: `Los datos ${dataStr(xs)} corresponden a TODA la población de interés. Calcula la varianza poblacional σ².`, ...o, answer: F(vp),
        explanation: `μ = ${F(m, 4)}. Desviaciones al cuadrado: ${xs.map((x) => F((x - m) ** 2, 4)).join('; ')}. Σ = ${F(M.sum(xs.map((x) => (x - m) ** 2)), 4)}. σ² = Σ/N = ${F(vp, 4)}.`,
        hints: ['Calcula la media μ.', 'Eleva al cuadrado cada desviación (xᵢ − μ).', 'Divide la suma entre N.'], formulas: ['\\sigma^2 = \\dfrac{\\sum (x_i-\\mu)^2}{N}'], commonErrors: ['Dividir entre n − 1 cuando se trata de toda la población.'],
      };
    },
  },
  {
    id: 'varianza-muestral', module: 5, topic: 'varianza', level: 3, count: 15, lesson: 'm5-varianza',
    make: (rng) => {
      const xs = randData(rng, rng.int(4, 7), 50, 70);
      const vp = M.unwrap(M.variance(xs, 'poblacional'));
      const vs = M.unwrap(M.variance(xs, 'muestral'));
      const o = options(rng, F(vs), [
        { value: F(vp), tag: 'n-vs-n1', why: 'Dividiste entre n; para una muestra se divide entre n − 1.' },
        { value: F(Math.sqrt(vs)), tag: 'sd-var', why: 'Esa es la desviación estándar muestral.' },
        { value: F(M.sum(xs.map((x) => x * x)) / (xs.length - 1)), tag: 'calculo', why: 'Olvidaste restar la media a cada dato.' },
      ], numericExtras(vs));
      return {
        kind: 'opcion-multiple', statement: `Una muestra de frecuencias cardíacas (lpm) de pacientes es: ${dataStr(xs)}. Calcula la varianza muestral s².`, ...o, answer: F(vs),
        explanation: `x̄ = ${F(M.unwrap(M.mean(xs)), 4)}. Σ(xᵢ − x̄)² = ${F(vs * (xs.length - 1), 4)}. s² = Σ/(n − 1) = ${F(vs * (xs.length - 1), 4)}/${xs.length - 1} ≈ ${F(vs)}.`,
        hints: ['Es una muestra: divide entre n − 1.'], formulas: ['s^2 = \\dfrac{\\sum (x_i-\\bar{x})^2}{n-1}'], commonErrors: ['Usar n en lugar de n − 1.'],
      };
    },
  },
  {
    id: 'desviacion-estandar', module: 5, topic: 'varianza', level: 2, count: 12, lesson: 'm5-desviacion',
    make: (rng, i) => {
      const xs = randData(rng, rng.int(5, 7), 2, 20);
      const kind = i % 2 === 0 ? 'muestral' : 'poblacional';
      const s = M.unwrap(M.sd(xs, kind));
      const other = M.unwrap(M.sd(xs, kind === 'muestral' ? 'poblacional' : 'muestral'));
      return {
        kind: 'numerica', statement: `Calcula la desviación estándar ${kind} de ${dataStr(xs)} (redondea a 2 decimales).`, answer: Math.round(s * 100) / 100, tolerance: 0.011,
        traps: [{ value: Math.round(other * 100) / 100, tag: 'n-vs-n1', why: kind === 'muestral' ? 'Dividiste entre n; la muestral usa n − 1.' : 'Dividiste entre n − 1; la poblacional usa N.' }, { value: Math.round(s * s * 100) / 100, tag: 'sd-var', why: 'Esa es la varianza: falta la raíz cuadrada.' }],
        explanation: `${kind === 'muestral' ? 's' : 'σ'} = √(${F(s * s, 4)}) ≈ ${F(s)}.`, hints: ['Calcula primero la varianza y luego su raíz cuadrada.'], formulas: [kind === 'muestral' ? 's = \\sqrt{\\dfrac{\\sum (x_i-\\bar{x})^2}{n-1}}' : '\\sigma = \\sqrt{\\dfrac{\\sum (x_i-\\mu)^2}{N}}'], commonErrors: ['Olvidar la raíz cuadrada.'],
      };
    },
  },
  {
    id: 'coeficiente-variacion', module: 5, topic: 'cv', level: 3, count: 12, lesson: 'm5-cv',
    make: (rng) => {
      const m1 = rng.int(150, 180), s1 = rng.int(4, 10);
      const m2 = rng.int(50, 80), s2 = rng.int(4, 10);
      const cv1 = s1 / m1, cv2 = s2 / m2;
      const correct = cv1 > cv2 ? 'La estatura' : 'El peso';
      const o = options(rng, correct, [
        { value: s1 > s2 ? 'La estatura' : 'El peso', tag: 'cv-unidades', why: 'Comparar desviaciones estándar con unidades distintas no es válido; hay que usar el CV.' },
        { value: 'No se pueden comparar', tag: 'cv-unidades', why: 'El CV, al ser adimensional, permite la comparación.' },
        { value: 'Tienen la misma variabilidad relativa', tag: 'calculo', why: 'Calcula ambos CV.' },
      ]);
      return {
        kind: 'opcion-multiple', statement: `En un grupo, la estatura tiene media ${m1} cm y DE ${s1} cm; el peso, media ${m2} kg y DE ${s2} kg. ¿Qué variable presenta mayor variabilidad relativa?`, ...o, answer: correct,
        explanation: `CV(estatura) = ${s1}/${m1} ≈ ${F(cv1 * 100)} %; CV(peso) = ${s2}/${m2} ≈ ${F(cv2 * 100)} %. Ambas son variables de razón con media positiva, por lo que el CV es interpretable.`, hints: ['CV = s/x̄ (a menudo en %).'], formulas: ['CV = \\dfrac{s}{\\bar{x}}\\cdot 100\\%'], commonErrors: ['Comparar desviaciones con distintas unidades.'],
      };
    },
  },
  {
    id: 'ric-atipicos', module: 5, topic: 'ric', level: 4, count: 12, lesson: 'm5-ric',
    make: (rng) => {
      const q1 = rng.int(20, 40);
      const iqr = rng.int(6, 16);
      const q3 = q1 + iqr;
      const up = q3 + 1.5 * iqr;
      return {
        kind: 'numerica', statement: `Si Q₁ = ${q1} y Q₃ = ${q3}, ¿a partir de qué valor (límite superior) un dato se considera atípico según la regla de 1,5·RIC?`, answer: up, tolerance: 1e-9,
        traps: [{ value: q3 + iqr, tag: 'atipico', why: 'Falta multiplicar el RIC por 1,5.' }, { value: q1 + 1.5 * iqr, tag: 'atipico', why: 'El límite superior se calcula desde Q₃.' }],
        explanation: `RIC = Q₃ − Q₁ = ${iqr}. Límite superior = Q₃ + 1,5·RIC = ${q3} + ${F(1.5 * iqr)} = ${F(up)}. Son atípicos los datos mayores que ${F(up)}.`, hints: ['RIC = Q₃ − Q₁.'], formulas: ['L_s = Q_3 + 1{,}5\\cdot RIC', 'L_i = Q_1 - 1{,}5\\cdot RIC'], commonErrors: ['Sumar desde Q₁.'],
      };
    },
  },
  {
    id: 'transformacion-lineal', module: 5, topic: 'transformaciones', level: 4, count: 12, lesson: 'm5-transformaciones',
    make: (rng, i) => {
      const m = rng.int(10, 40), s = rng.int(2, 8);
      const a = rng.int(-10, 20), b = rng.pick([2, 3, -2, 0.5, 5]);
      const askSd = i % 2 === 0;
      const ans = askSd ? Math.abs(b) * s : a + b * m;
      return {
        kind: 'numerica', statement: `Una variable X tiene media ${m} y desviación estándar ${s}. Se define Y = ${a} + ${F(b)}·X. ¿Cuál es ${askSd ? 'la desviación estándar' : 'la media'} de Y?`, answer: ans, tolerance: 1e-9,
        traps: askSd ? [{ value: a + Math.abs(b) * s, tag: 'transformacion', why: 'Sumar una constante no cambia la dispersión.' }, { value: b * b * s, tag: 'transformacion', why: 'b² multiplica la varianza, no la desviación estándar.' }] : [{ value: b * m, tag: 'transformacion', why: 'Falta sumar la constante a.' }],
        explanation: askSd ? `s_Y = |b|·s_X = ${F(Math.abs(b))}·${s} = ${F(ans)}. La constante ${a} desplaza los datos sin cambiar su dispersión.` : `ȳ = a + b·x̄ = ${a} + ${F(b)}·${m} = ${F(ans)}.`,
        hints: ['La media se transforma igual que los datos.', 'La desviación estándar solo se ve afectada por |b|.'], formulas: ['\\bar{y} = a + b\\bar{x}', 's_Y = |b|\\, s_X', 's_Y^2 = b^2 s_X^2'], commonErrors: ['Pensar que sumar una constante cambia la dispersión.'],
      };
    },
  },
  {
    id: 'desviacion-media', module: 5, topic: 'dispersion', level: 3, count: 10, lesson: 'm5-dam',
    make: (rng) => {
      const xs = randData(rng, 5, 1, 15);
      const d = M.unwrap(M.meanAbsoluteDeviation(xs));
      return {
        kind: 'numerica', statement: `Calcula la desviación absoluta media (respecto a la media) de ${dataStr(xs)}. Redondea a 2 decimales.`, answer: Math.round(d * 100) / 100, tolerance: 0.011,
        traps: [{ value: 0, tag: 'calculo', why: 'La suma de desviaciones SIN valor absoluto siempre es 0.' }],
        explanation: `x̄ = ${F(M.unwrap(M.mean(xs)), 4)}. |xᵢ − x̄|: ${xs.map((x) => F(Math.abs(x - M.unwrap(M.mean(xs))), 3)).join('; ')}. DAM = Σ|xᵢ − x̄|/n ≈ ${F(d)}.`, hints: ['Toma el valor absoluto de cada desviación.'], formulas: ['DAM = \\dfrac{\\sum |x_i - \\bar{x}|}{n}'], commonErrors: ['Olvidar el valor absoluto.'],
      };
    },
  },
  {
    id: 'conceptos-m5', module: 5, topic: 'dispersion', level: 2, count: M5_TF.length, lesson: 'm5-variabilidad',
    make: (_rng, i) => {
      const [st, val, why, tag] = M5_TF[i % M5_TF.length];
      return { kind: 'verdadero-falso', statement: st, options: ['Verdadero', 'Falso'], answer: val ? 'Verdadero' : 'Falso', traps: tag ? [{ value: val ? 'Falso' : 'Verdadero', tag, why }] : [], explanation: why, hints: ['Piensa en un ejemplo numérico sencillo.'], formulas: [], commonErrors: [] };
    },
  },
  {
    id: 'misma-media', module: 5, topic: 'dispersion', level: 2, count: 10, lesson: 'm5-variabilidad',
    make: (rng) => {
      const m = rng.int(10, 20);
      const d1 = rng.int(1, 2), d2 = rng.int(4, 7);
      const A = [m - d1, m, m + d1].map((x) => x);
      const B = [m - d2, m, m + d2];
      const correct = 'Grupo B';
      const o = options(rng, correct, [
        { value: 'Grupo A', tag: 'calculo', why: 'Los datos de A están más concentrados en torno a la media.' },
        { value: 'Tienen la misma dispersión porque tienen la misma media', tag: 'media-mediana', why: 'La media no informa sobre la dispersión.' },
        { value: 'No se puede saber sin la mediana', tag: 'calculo', why: 'La dispersión se mide con rango, varianza, DE…' },
      ]);
      return { kind: 'opcion-multiple', statement: `Grupo A: ${A.join('; ')}. Grupo B: ${B.join('; ')}. Ambos tienen media ${m}. ¿Cuál tiene mayor desviación estándar?`, ...o, answer: correct, explanation: `s_A ≈ ${F(M.unwrap(M.sd(A, 'muestral')))}, s_B ≈ ${F(M.unwrap(M.sd(B, 'muestral')))}. Misma media no implica misma dispersión.`, hints: ['¿Qué tan lejos están los datos de la media?'], formulas: [], commonErrors: ['Pensar que la media determina la dispersión.'] };
    },
  },
];

// ═════════════════════════ MÓDULO 6 ═════════════════════════

const DIE_EVENTS: { name: string; f: (x: number) => boolean }[] = [
  { name: 'obtener un número par', f: (x) => x % 2 === 0 },
  { name: 'obtener un número mayor que 4', f: (x) => x > 4 },
  { name: 'obtener un número primo', f: (x) => [2, 3, 5, 7, 11].includes(x) },
  { name: 'obtener un múltiplo de 3', f: (x) => x % 3 === 0 },
  { name: 'obtener un número menor o igual que 2', f: (x) => x <= 2 },
  { name: 'obtener un 7', f: (x) => x === 7 },
  { name: 'obtener un número impar', f: (x) => x % 2 === 1 },
];

const M6_TF: [string, boolean, string, string?][] = [
  ['Si A y B son mutuamente excluyentes y ambos tienen probabilidad positiva, entonces son independientes.', false, 'Si son excluyentes, P(A∩B) = 0 ≠ P(A)·P(B) > 0: saber que ocurrió A garantiza que B NO ocurrió, así que son dependientes.', 'independiente-excluyente'],
  ['Dos sucesos independientes no pueden ocurrir a la vez.', false, 'Eso describe sucesos excluyentes. Los independientes pueden ocurrir juntos: P(A∩B) = P(A)·P(B).', 'independiente-excluyente'],
  ['Si P(A|B) = P(A), entonces A y B son independientes.', true, 'Saber que ocurrió B no cambia la probabilidad de A.'],
  ['La regla de Laplace puede aplicarse a cualquier experimento aleatorio.', false, 'Solo si el espacio muestral es finito y sus resultados son equiprobables.', 'laplace-equiprobable'],
  ['Al lanzar dos dados, la suma 7 tiene probabilidad 1/11 porque hay 11 sumas posibles.', false, 'Las 11 sumas no son equiprobables: 7 aparece en 6 de los 36 resultados (1/6).', 'laplace-equiprobable'],
  ['La probabilidad de un suceso imposible es 0.', true, 'P(∅) = 0.'],
  ['Si P(A) = 0,7, entonces P(Aᶜ) = 0,3.', true, 'P(Aᶜ) = 1 − P(A).'],
  ['P(A∪B) = P(A) + P(B) siempre.', false, 'Solo si A y B son excluyentes; en general hay que restar P(A∩B).', 'union-sin-restar'],
  ['La frecuencia relativa de un suceso tiende a estabilizarse alrededor de su probabilidad cuando el número de repeticiones crece.', true, 'Es la ley de los grandes números.'],
  ['Un experimento determinista siempre produce el mismo resultado en las mismas condiciones.', true, 'Por ejemplo, calentar agua pura a 100 °C a nivel del mar.'],
  ['En una ruleta con un sector de 180° y dos de 90°, cada sector tiene probabilidad 1/3.', false, 'Los sectores no son equiprobables: 1/2, 1/4 y 1/4.', 'laplace-equiprobable'],
  ['Si una moneda equilibrada salió cara 5 veces seguidas, la probabilidad de cruz en el siguiente lanzamiento es mayor que 1/2.', false, 'Los lanzamientos son independientes: sigue siendo 1/2 (falacia del jugador).'],
];

const m6Templates: Template[] = [
  {
    id: 'laplace-dado', module: 6, topic: 'laplace', level: 1, count: 15, lesson: 'm6-laplace',
    make: (rng, i) => {
      const faces = i < 8 ? 6 : rng.pick([4, 8, 10, 12]);
      const ev = DIE_EVENTS[i % DIE_EVENTS.length];
      const space = Array.from({ length: faces }, (_, k) => k + 1);
      const r = M.laplace(space, ev.f);
      const correct = r.p.toString();
      const o = options(rng, correct, [
        { value: M.Fraction.of(r.favorable, faces + 1).toString(), tag: 'calculo', why: 'El espacio muestral tiene exactamente las caras posibles.' },
        { value: M.Fraction.of(faces - r.favorable, faces).toString(), tag: 'complemento', why: 'Esa es la probabilidad del complemento.' },
        { value: r.favorable === 0 ? '1' : M.Fraction.of(1, faces).toString(), tag: 'calculo', why: 'Cuenta todos los casos favorables.' },
      ], ['1/2', '1/3', '2/3', '0', '1']);
      return {
        kind: 'opcion-multiple', statement: `Se lanza un dado equilibrado de ${faces} caras (numeradas del 1 al ${faces}). ¿Cuál es la probabilidad de ${ev.name}?`, ...o, answer: correct,
        explanation: `Espacio muestral equiprobable de ${faces} resultados. Casos favorables: ${space.filter(ev.f).join(', ') || 'ninguno (suceso imposible)'} → ${r.favorable}. P = ${r.favorable}/${faces} = ${correct}.`,
        hints: ['Escribe el espacio muestral.', 'P = casos favorables / casos posibles (resultados equiprobables).'], formulas: ['P(A) = \\dfrac{\\text{casos favorables}}{\\text{casos posibles}}'], commonErrors: ['Contar mal los casos favorables.'],
      };
    },
  },
  {
    id: 'suma-dos-dados', module: 6, topic: 'laplace', level: 2, count: 11, lesson: 'm6-espacio',
    make: (rng, i) => {
      const s = 2 + i;
      const space = M.enumerateProduct(6, 2);
      const r = M.laplace(space, (o) => o[0] + o[1] === s);
      const correct = r.p.toString();
      const o = options(rng, correct, [
        { value: '1/11', tag: 'laplace-equiprobable', why: 'Las 11 sumas posibles no son equiprobables; hay que contar sobre los 36 pares ordenados.' },
        { value: M.Fraction.of(Math.ceil(r.favorable / 2), 21).toString(), tag: 'laplace-equiprobable', why: 'Contaste pares no ordenados (21), que no son equiprobables.' },
        { value: M.Fraction.of(r.favorable, 12).toString(), tag: 'calculo', why: 'El espacio muestral tiene 6·6 = 36 resultados.' },
      ], ['1/6', '1/12', '1/9', '5/36']);
      return {
        kind: 'opcion-multiple', level: s === 7 ? 3 : 2, statement: `Se lanzan dos dados equilibrados. ¿Cuál es la probabilidad de que la suma sea ${s}?`, ...o, answer: correct,
        explanation: `Hay 36 pares ordenados equiprobables. Suma ${s}: ${space.filter((o) => o[0] + o[1] === s).map((o) => `(${o[0]},${o[1]})`).join(' ')} → ${r.favorable} casos. P = ${r.favorable}/36 = ${correct}.`,
        hints: ['Construye la tabla 6×6 de resultados.', '¿Los valores de la suma son equiprobables?'], formulas: ['|\\Omega| = 6 \\cdot 6 = 36'], commonErrors: ['Aplicar Laplace sobre las sumas, que no son equiprobables.'],
      };
    },
  },
  {
    id: 'monedas', module: 6, topic: 'espacio-muestral', level: 2, count: 12, lesson: 'm6-espacio',
    make: (rng, i) => {
      const n = 2 + (i % 3);
      const k = rng.int(0, n);
      const atLeast = i % 2 === 1;
      const space = M.enumerateProduct(2, n);
      const h = (o: number[]) => o.filter((x) => x === 1).length;
      const r = M.laplace(space, (o) => (atLeast ? h(o) >= Math.max(1, k) : h(o) === k));
      const kk = atLeast ? Math.max(1, k) : k;
      const correct = r.p.toString();
      const o = options(rng, correct, [
        { value: M.Fraction.of(1, n + 1).toString(), tag: 'laplace-equiprobable', why: 'Los números de caras (0, 1, …, n) no son equiprobables.' },
        { value: M.Fraction.of(1, 2 ** n).toString(), tag: 'calculo', why: 'Esa es la probabilidad de una secuencia concreta, pero hay varias secuencias favorables.' },
        { value: r.p.complement().toString(), tag: 'complemento', why: 'Esa es la probabilidad del complemento.' },
      ], ['1/2', '3/8', '1/4', '7/8']);
      return {
        kind: 'opcion-multiple', statement: `Se lanzan ${n} monedas equilibradas. ¿Cuál es la probabilidad de obtener ${atLeast ? 'al menos' : 'exactamente'} ${kk} cara${kk === 1 ? '' : 's'}?`, ...o, answer: correct,
        explanation: `Hay 2^${n} = ${2 ** n} secuencias equiprobables. Favorables: ${r.favorable}. P = ${r.favorable}/${2 ** n} = ${correct}.${atLeast && kk === 1 ? ` (También: 1 − P(ninguna cara) = 1 − 1/${2 ** n}.)` : ''}`,
        hints: ['Lista las secuencias (C, X).', `Hay 2^${n} secuencias.`], formulas: ['P(\\text{al menos una}) = 1 - P(\\text{ninguna})'], commonErrors: ['Suponer equiprobables los números de caras.'],
      };
    },
  },
  {
    id: 'urna', module: 6, topic: 'condicional', level: 3, count: 15, lesson: 'm6-condicional',
    make: (rng, i) => {
      const r = rng.int(2, 7), b = rng.int(2, 7);
      const T = r + b;
      const withRep = i % 3 === 2;
      const p = withRep ? M.Fraction.of(r, T).mul(M.Fraction.of(r, T)) : M.Fraction.of(r, T).mul(M.Fraction.of(r - 1, T - 1));
      const alt = withRep ? M.Fraction.of(r, T).mul(M.Fraction.of(r - 1, T - 1)) : M.Fraction.of(r, T).mul(M.Fraction.of(r, T));
      const correct = p.toString();
      const o = options(rng, correct, [
        { value: alt.toString(), tag: 'reemplazo', why: withRep ? 'Con reemplazo la composición no cambia: la segunda extracción también es r/T.' : 'Sin reemplazo, tras sacar una roja quedan r − 1 rojas de T − 1 bolas.' },
        { value: M.Fraction.of(r, T).add(M.Fraction.of(withRep ? r : r - 1, withRep ? T : T - 1)).toString(), tag: 'sumar-multiplicar', why: 'Para que ocurran ambas extracciones se multiplica, no se suma.' },
        { value: M.Fraction.of(2 * r, T).toString(), tag: 'sumar-multiplicar', why: 'No basta duplicar la probabilidad: se multiplica la probabilidad de cada paso.' },
      ], ['1/4', '1/2']);
      return {
        kind: 'opcion-multiple', statement: `Una urna contiene ${r} bolas rojas y ${b} azules. Se extraen dos bolas ${withRep ? 'CON' : 'SIN'} reemplazo. ¿Cuál es la probabilidad de que ambas sean rojas?`, ...o, answer: correct,
        explanation: withRep ? `P = (${r}/${T})·(${r}/${T}) = ${correct} (las extracciones son independientes).` : `P = P(R₁)·P(R₂|R₁) = (${r}/${T})·(${r - 1}/${T - 1}) = ${correct} (sucesos dependientes).`,
        hints: ['Usa la regla de multiplicación.', withRep ? 'Con reemplazo, la urna vuelve a su estado inicial.' : 'Sin reemplazo, cambia la composición de la urna.'], formulas: ['P(A\\cap B) = P(A)\\,P(B\\mid A)'], commonErrors: ['Sumar en lugar de multiplicar.', 'Ignorar si hay reemplazo.'],
      };
    },
  },
  {
    id: 'union', module: 6, topic: 'reglas', level: 2, count: 15, lesson: 'm6-operaciones',
    make: (rng) => {
      const pA = rng.int(20, 60) / 100, pB = rng.int(20, 50) / 100;
      const pAB = rng.int(5, Math.floor(Math.min(pA, pB) * 100) - 1) / 100;
      if (pA + pB - pAB > 1) return m6Templates[4].make(rng, 0);
      const u = pA + pB - pAB;
      const o = options(rng, F(u), [
        { value: F(pA + pB), tag: 'union-sin-restar', why: 'Sumaste sin restar la intersección: los casos de A∩B se contaron dos veces.' },
        { value: F(pA * pB), tag: 'sumar-multiplicar', why: 'Multiplicar da la intersección (si son independientes), no la unión.' },
        { value: F(pA + pB + pAB), tag: 'calculo', why: 'La intersección se resta, no se suma.' },
      ], numericExtras(u));
      return {
        kind: 'opcion-multiple', statement: `En un hospital, P(A) = ${F(pA)} es la probabilidad de que un paciente tenga hipertensión, P(B) = ${F(pB)} la de que tenga diabetes y P(A∩B) = ${F(pAB)}. ¿Cuál es P(A∪B)?`, ...o, answer: F(u),
        explanation: `P(A∪B) = P(A) + P(B) − P(A∩B) = ${F(pA)} + ${F(pB)} − ${F(pAB)} = ${F(u)}.`, hints: ['Regla de la adición general.'], formulas: ['P(A\\cup B) = P(A) + P(B) - P(A\\cap B)'], commonErrors: ['No restar la intersección.'],
      };
    },
  },
  {
    id: 'independientes', module: 6, topic: 'independencia', level: 2, count: 12, lesson: 'm6-independencia',
    make: (rng) => {
      const pA = rng.int(2, 9) / 10, pB = rng.int(2, 9) / 10;
      const ans = pA * pB;
      const o = options(rng, F(ans), [
        { value: F(pA + pB), tag: 'sumar-multiplicar', why: 'Para "ambos ocurren" con sucesos independientes se multiplica.' },
        { value: F(pA + pB - pA * pB), tag: 'calculo', why: 'Esa es la probabilidad de la unión (al menos uno).' },
        { value: F(Math.min(pA, pB)), tag: 'calculo', why: 'No es el mínimo: se multiplica.' },
      ], numericExtras(ans));
      return {
        kind: 'opcion-multiple', statement: `La probabilidad de que un donante sea del grupo O es ${F(pA)} y la de que un segundo donante, independiente del primero, también lo sea es ${F(pB)}. ¿Cuál es la probabilidad de que ambos lo sean?`, ...o, answer: F(ans),
        explanation: `Por independencia: P(A∩B) = P(A)·P(B) = ${F(pA)}·${F(pB)} = ${F(ans)}.`, hints: ['"Y" con sucesos independientes → multiplicar.'], formulas: ['P(A\\cap B) = P(A)\\,P(B)'], commonErrors: ['Sumar cuando corresponde multiplicar.'],
      };
    },
  },
  {
    id: 'condicional-tabla', module: 6, topic: 'condicional', level: 3, count: 15, lesson: 'm6-condicional',
    make: (rng) => {
      const a = rng.int(10, 40), b = rng.int(10, 40), c = rng.int(10, 40), d = rng.int(10, 40);
      const ans = a / (a + c);
      const o = options(rng, F(ans, 4), [
        { value: F(a / (a + b), 4), tag: 'condicional-invertida', why: 'Calculaste P(fuma | enfermo) en lugar de P(enfermo | fuma): el condicionante va en el denominador.' },
        { value: F(a / (a + b + c + d), 4), tag: 'calculo', why: 'Eso es P(enfermo ∩ fuma), sobre el total.' },
        { value: F((a + b) / (a + b + c + d), 4), tag: 'calculo', why: 'Eso es P(enfermo), sin condicionar.' },
      ], numericExtras(ans, 4));
      return {
        kind: 'opcion-multiple', statement: `Estudio educativo con ${a + b + c + d} personas:\n\n| | Fuma | No fuma |\n|---|---|---|\n| Enfermedad respiratoria | ${a} | ${b} |\n| Sin enfermedad | ${c} | ${d} |\n\n¿Cuál es P(enfermedad | fuma)?`, ...o, answer: F(ans, 4),
        explanation: `Se restringe a quienes fuman: ${a} + ${c} = ${a + c}. De ellos, ${a} tienen la enfermedad. P = ${a}/${a + c} ≈ ${F(ans, 4)}.`, hints: ['Condicionar a "fuma" = mirar solo la columna "Fuma".'], formulas: ['P(A\\mid B) = \\dfrac{P(A\\cap B)}{P(B)}'], commonErrors: ['Invertir la condición.'],
      };
    },
  },
  {
    id: 'excluyente-independiente', module: 6, topic: 'independencia', level: 3, count: M6_TF.length, lesson: 'm6-independencia',
    make: (_rng, i) => {
      const [st, val, why, tag] = M6_TF[i % M6_TF.length];
      return { kind: 'verdadero-falso', statement: st, options: ['Verdadero', 'Falso'], answer: val ? 'Verdadero' : 'Falso', traps: tag ? [{ value: val ? 'Falso' : 'Verdadero', tag, why }] : [], explanation: why, hints: ['Excluyentes: no pueden ocurrir juntos. Independientes: uno no altera la probabilidad del otro.'], formulas: ['\\text{Excluyentes: } P(A\\cap B) = 0', '\\text{Independientes: } P(A\\cap B) = P(A)P(B)'], commonErrors: ['Confundir independencia con exclusión mutua.'] };
    },
  },
  {
    id: 'al-menos-uno', module: 6, topic: 'reglas', level: 4, count: 10, lesson: 'm6-operaciones',
    make: (rng) => {
      const p = rng.pick([0.1, 0.2, 0.05, 0.3, 0.15]);
      const n = rng.int(2, 5);
      const ans = 1 - (1 - p) ** n;
      return {
        kind: 'numerica', statement: `Cada uno de ${n} pacientes independientes tiene probabilidad ${F(p)} de presentar un efecto secundario leve. ¿Cuál es la probabilidad de que al menos uno lo presente? (4 decimales)`, answer: Math.round(ans * 10000) / 10000, tolerance: 0.00011,
        traps: [{ value: Math.round(n * p * 10000) / 10000, tag: 'sumar-multiplicar', why: 'Sumar n·p cuenta varias veces los casos en que hay más de uno (y puede superar 1).' }, { value: Math.round(p ** n * 10000) / 10000, tag: 'complemento', why: 'Esa es la probabilidad de que TODOS lo presenten.' }],
        explanation: `P(al menos uno) = 1 − P(ninguno) = 1 − (1 − ${F(p)})^${n} = 1 − ${F((1 - p) ** n, 4)} = ${F(ans, 4)}.`, hints: ['Calcula el complemento: que ninguno lo presente.'], formulas: ['P(\\text{al menos uno}) = 1 - (1-p)^n'], commonErrors: ['Sumar las probabilidades.'],
      };
    },
  },
  {
    id: 'combinatoria', module: 6, topic: 'conteo', level: 3, count: 15, extension: true, lesson: 'm6-conteo',
    make: (rng, i) => {
      const n = rng.int(6, 12), r = rng.int(2, 4);
      const ordered = i % 2 === 0;
      const perm = M.unwrap(M.permutations(n, r));
      const comb = M.unwrap(M.combinations(n, r));
      const correct = String(ordered ? perm : comb);
      const o = options(rng, correct, [
        { value: String(ordered ? comb : perm), tag: 'perm-comb', why: ordered ? 'Aquí el orden importa (cargos distintos): son variaciones/permutaciones.' : 'Aquí el orden no importa (un grupo): son combinaciones.' },
        { value: String(BigInt(n) ** BigInt(r)), tag: 'perm-comb', why: 'Eso permitiría repetir a la misma persona.' },
        { value: String(n * r), tag: 'calculo', why: 'No se multiplica n por r.' },
      ]);
      return {
        kind: 'opcion-multiple', statement: ordered ? `De ${n} estudiantes se eligen ${r} para ocupar cargos distintos (presidente, secretario${r > 2 ? ', tesorero' : ''}${r > 3 ? ', vocal' : ''}). ¿De cuántas formas puede hacerse?` : `De ${n} médicos se elige un comité de ${r} personas (sin cargos). ¿Cuántos comités distintos hay?`, ...o, answer: correct,
        explanation: ordered ? `Importa el orden y no hay repetición: P(${n},${r}) = ${n}!/(${n}−${r})! = ${perm}.` : `No importa el orden: C(${n},${r}) = ${n}!/(${r}!·${n - r}!) = ${comb}.`, hints: ['¿Importa el orden? ¿Se puede repetir?'], formulas: ['P(n,r) = \\dfrac{n!}{(n-r)!}', '\\binom{n}{r} = \\dfrac{n!}{r!\\,(n-r)!}'], commonErrors: ['Confundir permutaciones con combinaciones.'],
      };
    },
  },
  {
    id: 'binomial', module: 6, topic: 'distribuciones', level: 4, count: 12, extension: true, lesson: 'm6-binomial',
    make: (rng) => {
      const n = rng.int(4, 10), p = rng.pick([0.1, 0.2, 0.25, 0.3, 0.5, 0.6]);
      const k = rng.int(0, Math.min(n, 4));
      const d = M.makeDistribution('binomial', { n, p }) as M.Distribution;
      const ans = d.f(k);
      return {
        kind: 'numerica', statement: `Un tratamiento tiene probabilidad ${F(p)} de éxito en cada paciente, de forma independiente. Si se trata a ${n} pacientes, ¿cuál es la probabilidad de exactamente ${k} éxitos? (4 decimales)`, answer: Math.round(ans * 10000) / 10000, tolerance: 0.00011,
        traps: [{ value: Math.round(p ** k * (1 - p) ** (n - k) * 10000) / 10000, tag: 'perm-comb', why: 'Falta multiplicar por C(n, k): hay varias posiciones posibles para los éxitos.' }],
        explanation: `X ~ B(${n}; ${F(p)}). P(X = ${k}) = C(${n},${k})·${F(p)}^${k}·${F(1 - p)}^${n - k} = ${M.unwrap(M.combinations(n, k))}·${F(p ** k, 6)}·${F((1 - p) ** (n - k), 6)} ≈ ${F(ans, 4)}.`, hints: ['Usa la fórmula binomial.'], formulas: ['P(X=k) = \\binom{n}{k} p^k (1-p)^{n-k}'], commonErrors: ['Olvidar el coeficiente binomial.'],
      };
    },
  },
  {
    id: 'bayes', module: 6, topic: 'bayes', level: 5, count: 12, extension: true, lesson: 'm6-bayes',
    make: (rng) => {
      const prev = rng.pick([0.01, 0.02, 0.05, 0.1]);
      const sens = rng.pick([0.85, 0.9, 0.95, 0.99]);
      const spec = rng.pick([0.9, 0.95, 0.98]);
      const pv = M.unwrap(M.predictiveValues(prev, sens, spec));
      const ans = pv.ppv!;
      return {
        kind: 'numerica', statement: `(Ejemplo educativo) Una enfermedad tiene prevalencia ${F(prev * 100)} %. Una prueba tiene sensibilidad ${F(sens * 100)} % y especificidad ${F(spec * 100)} %. Si una persona da positivo, ¿cuál es la probabilidad de que esté enferma? (en %, 1 decimal)`, answer: Math.round(ans * 1000) / 10, tolerance: 0.051, unit: '%',
        traps: [{ value: Math.round(sens * 1000) / 10, tag: 'condicional-invertida', why: 'La sensibilidad es P(+ | enfermo); se pide P(enfermo | +).' }],
        explanation: `P(+) = ${F(sens)}·${F(prev)} + ${F(1 - spec)}·${F(1 - prev)} = ${F(pv.pPos, 5)}. VPP = ${F(sens * prev, 5)}/${F(pv.pPos, 5)} ≈ ${F(ans * 100, 1)} %. Con prevalencia baja, incluso una buena prueba produce muchos falsos positivos.`, hints: ['Aplica el teorema de Bayes.', 'Piensa en 10 000 personas (frecuencias naturales).'], formulas: ['P(E\\mid +) = \\dfrac{P(+\\mid E)P(E)}{P(+\\mid E)P(E) + P(+\\mid E^c)P(E^c)}'], commonErrors: ['Confundir sensibilidad con valor predictivo positivo.'],
      };
    },
  },
  {
    id: 'valor-esperado', module: 6, topic: 'variables-aleatorias', level: 4, count: 10, extension: true, lesson: 'm6-variables-aleatorias',
    make: (rng) => {
      const xs = [0, 1, 2, 3];
      const w = [rng.int(1, 5), rng.int(1, 5), rng.int(1, 5), rng.int(1, 5)];
      const W = w.reduce((a, b) => a + b, 0);
      const ps = w.map((x) => x / W);
      const E = xs.reduce((a, x, i) => a + x * ps[i], 0);
      return {
        kind: 'numerica', statement: `Una variable aleatoria X toma los valores 0, 1, 2, 3 con probabilidades ${w.map((x) => `${x}/${W}`).join(', ')}. Calcula E(X). (4 decimales)`, answer: Math.round(E * 10000) / 10000, tolerance: 0.00011,
        traps: [{ value: 1.5, tag: 'media-ponderada', why: 'Promediaste los valores sin ponderar por sus probabilidades.' }],
        explanation: `E(X) = Σ xᵢ·pᵢ = ${xs.map((x, i) => `${x}·${w[i]}/${W}`).join(' + ')} = ${F(E, 4)}.`, hints: ['Es una media ponderada por las probabilidades.'], formulas: ['E(X) = \\sum x_i\\, p_i'], commonErrors: ['No ponderar.'],
      };
    },
  },
  {
    id: 'normal-intervalo', module: 6, topic: 'distribuciones', level: 5, count: 10, extension: true, lesson: 'm6-normal',
    make: (rng) => {
      const mu = rng.pick([100, 120, 70, 36.8, 170]);
      const s = rng.pick([5, 10, 15, 2]);
      const k = rng.pick([1, 2]);
      const ans = M.phi(k) - M.phi(-k);
      return {
        kind: 'numerica', statement: `Una variable sigue una distribución NORMAL con media ${F(mu)} y desviación estándar ${s}. ¿Qué proporción de valores está entre ${F(mu - k * s)} y ${F(mu + k * s)}? (4 decimales)`, answer: Math.round(ans * 10000) / 10000, tolerance: 0.0006,
        traps: [{ value: k === 1 ? 0.95 : 0.68, tag: 'regla-empirica', why: 'Revisa a cuántas desviaciones estándar están los límites.' }],
        explanation: `z = ±${k}. P(−${k} < Z < ${k}) = Φ(${k}) − Φ(−${k}) ≈ ${F(ans, 4)}. (La regla empírica da ≈ ${k === 1 ? '68' : '95'} %, válida porque la distribución es normal.)`, hints: ['Estandariza los límites.'], formulas: ['z = \\dfrac{x-\\mu}{\\sigma}', 'P(a<X<b) = \\Phi(z_b) - \\Phi(z_a)'], commonErrors: ['Aplicar la regla empírica a distribuciones no normales.'],
      };
    },
  },
];

// ═════════════════════════ DESAFÍOS (nivel 6) ═════════════════════════

const challengeTemplates: Template[] = [
  {
    id: 'desafio-media-combinada', module: 4, topic: 'media', level: 6, count: 8, lesson: 'm4-media',
    make: (rng) => {
      const n1 = rng.int(10, 30), n2 = rng.int(10, 30);
      const m1 = rng.int(60, 80), m2 = rng.int(60, 80);
      const m = (n1 * m1 + n2 * m2) / (n1 + n2);
      return {
        kind: 'numerica', statement: `Un grupo de ${n1} pacientes tiene una frecuencia cardíaca media de ${m1} lpm y otro de ${n2} pacientes, de ${m2} lpm. ¿Cuál es la media del grupo combinado? (2 decimales)`, answer: Math.round(m * 100) / 100, tolerance: 0.011,
        traps: [{ value: (m1 + m2) / 2, tag: 'media-ponderada', why: 'Los grupos tienen tamaños distintos: hay que ponderar por n.' }],
        explanation: `x̄ = (n₁x̄₁ + n₂x̄₂)/(n₁ + n₂) = (${n1}·${m1} + ${n2}·${m2})/${n1 + n2} ≈ ${F(m)}.`, hints: ['Recupera la suma de cada grupo: Σ = n·x̄.'], formulas: ['\\bar{x} = \\dfrac{n_1\\bar{x}_1 + n_2\\bar{x}_2}{n_1+n_2}'], commonErrors: ['Promediar las medias sin ponderar.'],
      };
    },
  },
  {
    id: 'desafio-varianza-combinada', module: 5, topic: 'varianza', level: 6, count: 8, lesson: 'm5-varianza',
    make: (rng) => {
      const n1 = rng.int(5, 20), n2 = rng.int(5, 20);
      const m1 = rng.int(10, 20), m2 = rng.int(10, 20);
      const v1 = rng.int(1, 9), v2 = rng.int(1, 9);
      const N = n1 + n2;
      const m = (n1 * m1 + n2 * m2) / N;
      // Varianzas POBLACIONALES de cada grupo: σ² = (Σ nᵢ(σᵢ² + (μᵢ − μ)²)) / N
      const v = (n1 * (v1 + (m1 - m) ** 2) + n2 * (v2 + (m2 - m) ** 2)) / N;
      return {
        kind: 'numerica', statement: `Dos grupos forman una población. Grupo 1: N₁ = ${n1}, μ₁ = ${m1}, σ₁² = ${v1}. Grupo 2: N₂ = ${n2}, μ₂ = ${m2}, σ₂² = ${v2}. Calcula la varianza poblacional del conjunto. (3 decimales)`, answer: Math.round(v * 1000) / 1000, tolerance: 0.0011,
        traps: [{ value: Math.round(((n1 * v1 + n2 * v2) / N) * 1000) / 1000, tag: 'calculo', why: 'Falta la variabilidad ENTRE grupos: (μᵢ − μ)².' }],
        explanation: `μ = ${F(m, 4)}. σ² = [N₁(σ₁² + (μ₁ − μ)²) + N₂(σ₂² + (μ₂ − μ)²)]/N ≈ ${F(v, 3)}. La varianza total = varianza dentro de los grupos + varianza entre grupos.`, hints: ['Usa Σx² = N(σ² + μ²) para cada grupo.'], formulas: ['\\sigma^2 = \\dfrac{\\sum N_i\\left(\\sigma_i^2 + (\\mu_i-\\mu)^2\\right)}{N}'], commonErrors: ['Promediar solo las varianzas.'],
      };
    },
  },
  {
    id: 'desafio-al-menos-un-seis', module: 6, topic: 'reglas', level: 6, count: 8, lesson: 'm6-operaciones',
    make: (rng) => {
      const target = rng.pick([0.5, 0.75, 0.9, 0.95, 0.99]);
      const faces = rng.pick([6, 6, 8, 10, 20]);
      let n = 1;
      while (1 - ((faces - 1) / faces) ** n < target) n++;
      return {
        kind: 'numerica', statement: `¿Cuántas veces, como mínimo, hay que lanzar un dado equilibrado de ${faces} caras para que la probabilidad de obtener al menos un ${faces} sea mayor o igual que ${F(target)}?`, answer: n, tolerance: 0,
        traps: [{ value: Math.ceil(target * faces), tag: 'sumar-multiplicar', why: 'Sumar n·(1/caras) no es correcto: las probabilidades de "al menos uno" no se suman.' }],
        explanation: `Se necesita 1 − (${faces - 1}/${faces})ⁿ ≥ ${F(target)} ⇔ n ≥ ln(1 − ${F(target)})/ln(${faces - 1}/${faces}) ≈ ${F(Math.log(1 - target) / Math.log((faces - 1) / faces), 3)} → n = ${n}.`, hints: ['Usa el complemento.', 'Despeja n con logaritmos.'], formulas: ['1-\\left(\\tfrac{c-1}{c}\\right)^n \\ge p'], commonErrors: ['Sumar probabilidades.'],
      };
    },
  },
  {
    id: 'desafio-cumpleanos', module: 6, topic: 'reglas', level: 6, count: 8, extension: true, lesson: 'm6-operaciones',
    make: (rng) => {
      const n = rng.pick([5, 10, 15, 20, 23, 30, 40, 50]);
      const p = M.birthdayProbability(n);
      return {
        kind: 'numerica', statement: `En un grupo de ${n} personas (365 días equiprobables, sin años bisiestos), ¿cuál es la probabilidad de que al menos dos compartan cumpleaños? (4 decimales)`, answer: Math.round(p * 10000) / 10000, tolerance: 0.00011,
        traps: [{ value: Math.round((n / 365) * 10000) / 10000, tag: 'sumar-multiplicar', why: 'No es n/365: se compara cada PAR de personas.' }],
        explanation: `P = 1 − (365·364·…·${366 - n})/365^${n} ≈ ${F(p, 4)}. Con ${n} personas hay ${(n * (n - 1)) / 2} pares posibles: por eso la probabilidad crece tan rápido.`, hints: ['Calcula la probabilidad de que TODOS los cumpleaños sean distintos.'], formulas: ['P = 1 - \\prod_{i=0}^{n-1}\\dfrac{365-i}{365}'], commonErrors: ['Pensar en n/365.'],
      };
    },
  },
];

export const TEMPLATES: Template[] = [...m1Templates, ...m2Templates, ...m3Templates, ...m4Templates, ...m5Templates, ...m6Templates, ...challengeTemplates];

export function generate(t: Template, seed: string | number, i = 0): Exercise {
  const rng = createRng(`${t.id}:${seed}`);
  const body = t.make(rng, i);
  return {
    ...body,
    id: `${t.id}#${seed}`,
    template: t.id,
    module: t.module,
    topic: t.topic,
    level: body.level ?? t.level,
    extension: t.extension,
    lesson: t.lesson,
  };
}

let bankCache: Exercise[] | null = null;
/** Banco fijo: todas las variantes deterministas de todas las plantillas. */
export function getBank(): Exercise[] {
  if (bankCache) return bankCache;
  const out: Exercise[] = [];
  const seen = new Set<string>();
  for (const t of TEMPLATES) {
    for (let i = 0; i < t.count; i++) {
      const e = generate(t, i, i);
      const key = e.statement + '|' + JSON.stringify(e.classify ?? e.table ?? '');
      if (seen.has(key)) continue; // evitar enunciados idénticos
      seen.add(key);
      out.push(e);
    }
  }
  bankCache = out;
  return out;
}

/** Nueva variante (fuera del banco fijo) con semilla aleatoria. */
export function newVariant(templateId: string, seed?: string): Exercise | null {
  const t = TEMPLATES.find((x) => x.id === templateId);
  if (!t) return null;
  const s = seed ?? 'v' + Math.random().toString(36).slice(2, 9);
  const idx = Math.floor(createRng(s).next() * t.count);
  return generate(t, s, idx);
}

export function findExercise(id: string): Exercise | null {
  const fromBank = getBank().find((e) => e.id === id);
  if (fromBank) return fromBank;
  const [tid, seed] = id.split('#');
  const t = TEMPLATES.find((x) => x.id === tid);
  if (!t || seed === undefined) return null;
  const idx = /^\d+$/.test(seed) ? Number(seed) : Math.floor(createRng(seed).next() * t.count);
  return generate(t, /^\d+$/.test(seed) ? Number(seed) : seed, idx);
}

/** Comprueba la respuesta del estudiante y detecta errores frecuentes mediante las trampas. */
export function checkAnswer(e: Exercise, response: string): { correct: boolean; trap?: Trap } {
  if (e.kind === 'numerica') {
    const v = M.parseNumberToken(response.replace('%', '').trim(), response.includes(',') ? 'coma' : 'punto');
    if (v === null) return { correct: false };
    const tol = e.tolerance ?? 1e-9;
    const correct = Math.abs(v - (e.answer as number)) <= tol + 1e-12;
    if (correct) return { correct };
    const trap = e.traps?.find((t) => typeof t.value === 'number' && Math.abs(v - t.value) <= Math.max(tol, 1e-9));
    return { correct, trap };
  }
  const correct = response === e.answer;
  return { correct, trap: correct ? undefined : e.traps?.find((t) => String(t.value) === response) };
}
