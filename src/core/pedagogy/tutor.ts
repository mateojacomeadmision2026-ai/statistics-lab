/**
 * Tutor académico offline y determinista. NO es un modelo de lenguaje: combina
 * (1) un banco de conocimientos con palabras clave, (2) un catálogo de errores frecuentes
 * y (3) reglas pedagógicas sobre el registro local de intentos del estudiante.
 */
import { LESSONS, FORMULAS, GLOSSARY, MODULES } from '../../content';
import type { Attempt } from '../../storage/store';

export interface ErrorInfo {
  tag: string;
  name: string;
  explanation: string;
  remedy: string;
  lesson: string;
  practice: string[];
}

export const ERROR_CATALOG: Record<string, ErrorInfo> = {
  'poblacion-muestra': { tag: 'poblacion-muestra', name: 'Confundir población con muestra', explanation: 'La población es TODO el conjunto sobre el que se quiere concluir; la muestra es la parte observada.', remedy: 'Antes de responder, subraya en el enunciado «sobre quién se quiere saber» (población) y «a quién se midió» (muestra).', lesson: 'm2-poblacion', practice: ['poblacion-muestra', 'conceptos-m2'] },
  'parametro-estadistico': { tag: 'parametro-estadistico', name: 'Confundir parámetro y estadístico', explanation: 'El parámetro describe a la población (μ, σ); el estadístico a la muestra (x̄, s).', remedy: 'Regla mnemotécnica: Parámetro–Población, Estadístico–muEstra.', lesson: 'm2-parametros', practice: ['parametro-estadistico'] },
  'frec-abs-rel': { tag: 'frec-abs-rel', name: 'Confundir frecuencia absoluta y relativa', explanation: 'La absoluta cuenta casos (fᵢ); la relativa es una proporción entre 0 y 1 (fᵢ/n).', remedy: 'Comprueba que las relativas sumen 1 y las absolutas sumen n.', lesson: 'm3-frecuencias', practice: ['frecuencia-relativa', 'interpretar-grafico'] },
  acumulada: { tag: 'acumulada', name: 'Errores con frecuencias acumuladas', explanation: 'Fᵢ suma las frecuencias desde el primer valor hasta el actual, incluido.', remedy: 'La última acumulada debe ser n (o 1 en relativas).', lesson: 'm3-frecuencias', practice: ['frecuencia-acumulada', 'porcentaje-acumulado'] },
  'media-mediana': { tag: 'media-mediana', name: 'Confundir media y mediana', explanation: 'La media es Σx/n (usa el valor de cada dato); la mediana es el valor central de los datos ordenados (usa su posición).', remedy: 'Pregúntate: ¿estoy promediando valores o buscando el del centro?', lesson: 'm4-mediana', practice: ['media-simple', 'mediana', 'efecto-atipico'] },
  'histograma-barras': { tag: 'histograma-barras', name: 'Confundir histogramas con diagramas de barras', explanation: 'El histograma es para variables continuas agrupadas: barras contiguas y área proporcional a la frecuencia. El de barras, para categorías o discretas: barras separadas.', remedy: 'Mira el eje horizontal: ¿es una escala numérica continua o una lista de categorías?', lesson: 'm3-histograma', practice: ['tipo-grafico', 'histograma-densidad'] },
  'media-ponderada': { tag: 'media-ponderada', name: 'Media ponderada mal calculada', explanation: 'Cuando los datos tienen pesos o frecuencias distintas, cada valor debe multiplicarse por su peso y dividirse entre la suma de los pesos.', remedy: 'Escribe una columna wᵢ·xᵢ y otra wᵢ, súmalas y divide.', lesson: 'm4-media', practice: ['media-ponderada', 'media-agrupada'] },
  'n-vs-n1': { tag: 'n-vs-n1', name: 'Uso incorrecto de n y n − 1', explanation: 'La media siempre se divide entre n. En la varianza: N si los datos son toda la población; n − 1 si son una muestra.', remedy: 'Lee si el enunciado habla de «toda la población» o de «una muestra».', lesson: 'm5-varianza', practice: ['varianza-poblacional', 'varianza-muestral', 'desviacion-estandar'] },
  'olvidar-ordenar': { tag: 'olvidar-ordenar', name: 'Olvidar ordenar los datos', explanation: 'La mediana, los cuantiles y el rango requieren los datos ordenados de menor a mayor.', remedy: 'Primer paso siempre: reescribe los datos ordenados.', lesson: 'm4-mediana', practice: ['mediana', 'cuartiles', 'rango'] },
  'mediana-par': { tag: 'mediana-par', name: 'Mediana con n par', explanation: 'Con un número par de datos no hay un único dato central: se promedian los dos centrales.', remedy: 'Posiciones n/2 y n/2 + 1.', lesson: 'm4-mediana', practice: ['mediana'] },
  'independiente-excluyente': { tag: 'independiente-excluyente', name: 'Confundir sucesos independientes y excluyentes', explanation: 'Excluyentes: no pueden ocurrir juntos (P(A∩B) = 0). Independientes: uno no cambia la probabilidad del otro (P(A∩B) = P(A)P(B)). Si ambos tienen probabilidad positiva, excluyentes implica dependientes.', remedy: 'Pregunta 1: ¿pueden ocurrir a la vez? Pregunta 2: ¿saber uno cambia la probabilidad del otro?', lesson: 'm6-independencia', practice: ['excluyente-independiente', 'independientes'] },
  'sumar-multiplicar': { tag: 'sumar-multiplicar', name: 'Sumar probabilidades cuando corresponde multiplicarlas', explanation: '«Y» (ambos ocurren) se calcula multiplicando; «o» (al menos uno) sumando y restando la intersección.', remedy: 'Traduce el enunciado a «A y B» o «A o B» antes de operar. Si el resultado supera 1, hay un error.', lesson: 'm6-independencia', practice: ['independientes', 'urna', 'al-menos-uno'] },
  'laplace-equiprobable': { tag: 'laplace-equiprobable', name: 'Aplicar Laplace sin equiprobabilidad', explanation: 'La regla casos favorables/posibles solo vale si todos los resultados del espacio muestral son igualmente probables.', remedy: 'Construye un espacio muestral de resultados equiprobables (por ejemplo, los 36 pares de dos dados, no las 11 sumas).', lesson: 'm6-laplace', practice: ['suma-dos-dados', 'monedas', 'excluyente-independiente'] },
  'union-sin-restar': { tag: 'union-sin-restar', name: 'Unión sin restar la intersección', explanation: 'P(A∪B) = P(A) + P(B) − P(A∩B): al sumar, la intersección se cuenta dos veces.', remedy: 'Dibuja el diagrama de Venn.', lesson: 'm6-operaciones', practice: ['union'] },
  'condicional-invertida': { tag: 'condicional-invertida', name: 'Invertir la probabilidad condicional', explanation: 'P(A|B) ≠ P(B|A). El suceso que se sabe que ocurrió (el condicionante) define el nuevo total.', remedy: 'En una tabla, el denominador es el total de la fila o columna del suceso «dado».', lesson: 'm6-condicional', practice: ['condicional-tabla', 'bayes'] },
  reemplazo: { tag: 'reemplazo', name: 'Ignorar si hay reemplazo', explanation: 'Sin reemplazo la composición cambia en cada extracción (sucesos dependientes).', remedy: 'Actualiza el número de bolas tras cada extracción.', lesson: 'm6-condicional', practice: ['urna'] },
  complemento: { tag: 'complemento', name: 'Errores con el complemento', explanation: 'P(Aᶜ) = 1 − P(A). «Al menos uno» = 1 − «ninguno».', remedy: 'Identifica el suceso contrario.', lesson: 'm6-operaciones', practice: ['al-menos-uno', 'laplace-dado'] },
  'clasificacion-variable': { tag: 'clasificacion-variable', name: 'Clasificar mal una variable', explanation: 'Un número puede representar una categoría (código postal) y una categoría puede tener orden (satisfacción).', remedy: 'Prueba de la operación: ¿tiene sentido promediarlo? Si no, es cualitativa.', lesson: 'm1-cualitativas', practice: ['clasificar-variable', 'clasificar-arrastrar'] },
  escala: { tag: 'escala', name: 'Escalas de medición', explanation: 'Intervalo: diferencias con sentido y cero arbitrario (°C). Razón: cero absoluto (kg, K).', remedy: '¿Tiene sentido decir «el doble»?', lesson: 'm1-escalas', practice: ['escala-medicion'] },
  'sd-var': { tag: 'sd-var', name: 'Confundir varianza y desviación estándar', explanation: 'La desviación estándar es la raíz cuadrada de la varianza.', remedy: 'Revisa las unidades: la varianza está al cuadrado.', lesson: 'm5-desviacion', practice: ['desviacion-estandar', 'puntuacion-z'] },
  'cuadrado-olvidado': { tag: 'cuadrado-olvidado', name: 'No elevar al cuadrado en la varianza', explanation: 'La varianza promedia los CUADRADOS de las desviaciones.', remedy: 'Usa una tabla con columna (xᵢ − x̄)².', lesson: 'm5-varianza', practice: ['varianza-poblacional'] },
  'cuantil-metodo': { tag: 'cuantil-metodo', name: 'Convención de cuantiles distinta', explanation: 'Hay varias convenciones válidas; el enunciado indica cuál usar.', remedy: 'Comprueba la fórmula de posición: (n + 1)p o 1 + (n − 1)p.', lesson: 'm4-cuantiles', practice: ['cuartiles', 'percentil'] },
  'cv-unidades': { tag: 'cv-unidades', name: 'Comparar dispersión con unidades distintas', explanation: 'Para comparar variabilidad entre variables con distintas unidades se usa el CV, no la desviación estándar.', remedy: 'Calcula s/x̄ para cada variable.', lesson: 'm5-cv', practice: ['coeficiente-variacion'] },
  atipico: { tag: 'atipico', name: 'Vallas de valores atípicos', explanation: 'Límite inferior Q₁ − 1,5·RIC; superior Q₃ + 1,5·RIC.', remedy: 'Calcula el RIC primero.', lesson: 'm5-ric', practice: ['ric-atipicos'] },
  transformacion: { tag: 'transformacion', name: 'Transformaciones lineales', explanation: 'Sumar una constante no cambia la dispersión; multiplicar por b multiplica la DE por |b| y la varianza por b².', remedy: 'Piensa en un cambio de unidades.', lesson: 'm5-transformaciones', practice: ['transformacion-lineal'] },
  agrupados: { tag: 'agrupados', name: 'Errores con datos agrupados', explanation: 'Se usa la marca de clase como representante y se pondera por fᵢ; mediana y moda se interpolan.', remedy: 'Añade a la tabla columnas xᵢ, fᵢxᵢ y Fᵢ.', lesson: 'm4-agrupados', practice: ['media-agrupada', 'mediana-agrupada'] },
  'regla-empirica': { tag: 'regla-empirica', name: 'Regla empírica mal aplicada', explanation: '68–95–99,7 solo vale para distribuciones aproximadamente normales.', remedy: 'Comprueba la forma de la distribución; si no es normal, usa Chebyshov.', lesson: 'm5-desviacion', practice: ['conceptos-m5', 'normal-intervalo'] },
  'perm-comb': { tag: 'perm-comb', name: 'Permutaciones frente a combinaciones', explanation: 'Si el orden importa: variaciones/permutaciones; si no: combinaciones.', remedy: '¿Cambiar el orden produce un resultado distinto?', lesson: 'm6-conteo', practice: ['combinatoria', 'binomial'] },
  muestreo: { tag: 'muestreo', name: 'Tipos de muestreo', explanation: 'Estratos: homogéneos, se muestrea en cada uno. Conglomerados: se eligen grupos completos.', remedy: '¿Se eligen individuos o grupos enteros?', lesson: 'm2-muestreo', practice: ['tipo-muestreo'] },
  sesgo: { tag: 'sesgo', name: 'Sesgos y errores', explanation: 'El sesgo es sistemático; el error de muestreo es aleatorio.', remedy: '¿El problema persistiría con una muestra enorme?', lesson: 'm2-sesgos', practice: ['sesgos'] },
  moda: { tag: 'moda', name: 'Moda', explanation: 'La moda es el VALOR más frecuente, no su frecuencia.', remedy: 'Cuenta las repeticiones de cada valor.', lesson: 'm4-moda', practice: ['moda'] },
  grafica: { tag: 'grafica', name: 'Elección de gráficas', explanation: 'Cada gráfica responde a un tipo de variable y a un objetivo.', remedy: 'Consulta la tabla de la lección de gráficas.', lesson: 'm3-graficas', practice: ['tipo-grafico'] },
  calculo: { tag: 'calculo', name: 'Error de cálculo o de procedimiento', explanation: 'El procedimiento o la aritmética contienen un fallo.', remedy: 'Repite el cálculo paso a paso con la calculadora estadística.', lesson: 'm4-media', practice: [] },
};

// ───────── Banco de conocimientos y búsqueda ─────────

export interface KnowledgeEntry {
  id: string;
  title: string;
  text: string;
  keywords: string[];
  route: string;
  kind: 'concepto' | 'formula' | 'leccion' | 'confusion';
}

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP = new Set('el la los las un una unos unas de del al a y o u e que es son en por para con como cual cuales cuando donde se su sus lo le me mi tu te hay ser esta este esto estos estas entre sobre mas muy pero sin calcular calcula calculo explica explicame significa sirve diferencia que'.split(' '));

export function tokens(s: string): string[] {
  return normalize(s)
    .split(' ')
    .filter((t) => t.length > 1 && !STOP.has(t))
    .map((t) => (t.length > 4 ? t.replace(/(es|s)$/, '').replace(/e$/, '') : t));
}

const CONFUSIONS: KnowledgeEntry[] = [
  { id: 'c-pob-mue', title: 'Población frente a muestra', text: ERROR_CATALOG['poblacion-muestra'].explanation + ' ' + ERROR_CATALOG['poblacion-muestra'].remedy, keywords: ['poblacion', 'muestra'], route: '/academia/m2-poblacion', kind: 'confusion' },
  { id: 'c-media-mediana', title: 'Media frente a mediana', text: ERROR_CATALOG['media-mediana'].explanation + ' La mediana es robusta frente a valores atípicos; la media no.', keywords: ['media', 'mediana'], route: '/academia/m4-mediana', kind: 'confusion' },
  { id: 'c-hist-barras', title: 'Histograma frente a diagrama de barras', text: ERROR_CATALOG['histograma-barras'].explanation, keywords: ['histograma', 'barra'], route: '/academia/m3-histograma', kind: 'confusion' },
  { id: 'c-n-n1', title: '¿Dividir entre n o entre n − 1?', text: ERROR_CATALOG['n-vs-n1'].explanation + ' Dividir entre n − 1 hace que s² sea un estimador insesgado de σ².', keywords: ['n-1', 'n', 'varianza', 'muestral', 'poblacional', 'dividir', 'menos'], route: '/academia/m5-varianza', kind: 'confusion' },
  { id: 'c-indep-excl', title: 'Independientes frente a excluyentes', text: ERROR_CATALOG['independiente-excluyente'].explanation, keywords: ['independiente', 'excluyente', 'mutuamente', 'incompatible'], route: '/academia/m6-independencia', kind: 'confusion' },
  { id: 'c-abs-rel', title: 'Frecuencia absoluta frente a relativa', text: ERROR_CATALOG['frec-abs-rel'].explanation, keywords: ['frecuencia', 'absoluta', 'relativa'], route: '/academia/m3-frecuencias', kind: 'confusion' },
  { id: 'c-sumar-mult', title: '¿Sumar o multiplicar probabilidades?', text: ERROR_CATALOG['sumar-multiplicar'].explanation, keywords: ['sumar', 'multiplicar', 'probabilidad', 'regla'], route: '/academia/m6-independencia', kind: 'confusion' },
  { id: 'c-laplace', title: '¿Cuándo puedo usar la regla de Laplace?', text: ERROR_CATALOG['laplace-equiprobable'].explanation, keywords: ['laplace', 'equiprobable', 'clasica', 'favorable', 'posible'], route: '/academia/m6-laplace', kind: 'confusion' },
  { id: 'c-param', title: 'Parámetro frente a estadístico', text: ERROR_CATALOG['parametro-estadistico'].explanation, keywords: ['parametro', 'estadistico'], route: '/academia/m2-parametros', kind: 'confusion' },
  { id: 'c-estr-congl', title: 'Estratificado frente a conglomerados', text: ERROR_CATALOG['muestreo'].explanation, keywords: ['estrato', 'estratificado', 'conglomerado'], route: '/academia/m2-muestreo', kind: 'confusion' },
  { id: 'c-perm-comb', title: 'Permutaciones frente a combinaciones', text: ERROR_CATALOG['perm-comb'].explanation, keywords: ['permutacion', 'combinacion', 'variacion', 'orden'], route: '/academia/m6-conteo', kind: 'confusion' },
  { id: 'c-desv-var', title: 'Varianza frente a desviación estándar', text: ERROR_CATALOG['sd-var'].explanation + ' La desviación estándar está en las mismas unidades que los datos.', keywords: ['varianza', 'desviacion', 'estandar', 'tipica'], route: '/academia/m5-desviacion', kind: 'confusion' },
  { id: 'c-regla-emp', title: '¿Cuándo vale la regla 68–95–99,7?', text: ERROR_CATALOG['regla-empirica'].explanation, keywords: ['68', '95', '99', 'regla', 'empirica', 'normal'], route: '/academia/m5-desviacion', kind: 'confusion' },
  { id: 'c-sens-vpp', title: 'Sensibilidad frente a valor predictivo positivo', text: 'La sensibilidad es P(+ | enfermo); el VPP es P(enfermo | +). El VPP depende mucho de la prevalencia.', keywords: ['sensibilidad', 'especificidad', 'predictivo', 'vpp', 'vpn', 'prevalencia'], route: '/medica', kind: 'confusion' },
  { id: 'c-cuantiles', title: '¿Por qué mi calculadora da otro cuartil?', text: 'Existen al menos nueve convenciones para calcular cuantiles muestrales (Hyndman y Fan, 1996). Excel PERCENTIL.INC usa h = 1 + (n − 1)p; muchos libros usan h = (n + 1)p. Ambos son correctos según su definición.', keywords: ['cuartil', 'percentil', 'calculadora', 'excel', 'distinto', 'diferente', 'cuantil'], route: '/academia/m4-cuantiles', kind: 'confusion' },
];

let kb: KnowledgeEntry[] | null = null;
export function knowledgeBase(): KnowledgeEntry[] {
  if (kb) return kb;
  kb = [
    ...CONFUSIONS,
    ...GLOSSARY.map((g) => ({ id: 'g-' + g.term, title: g.term, text: g.def, keywords: tokens(g.term), route: g.lesson ? `/academia/${g.lesson}` : '/formulario', kind: 'concepto' as const })),
    ...FORMULAS.map((f) => ({ id: 'f-' + f.id, title: f.name, text: `Condiciones: ${f.conditions} Ejemplo: ${f.example.statement} → ${f.example.result}.`, keywords: tokens(f.name), route: `/formulario#${f.id}`, kind: 'formula' as const })),
    ...LESSONS.map((l) => ({ id: 'l-' + l.id, title: l.title, text: l.summary, keywords: tokens(l.title + ' ' + l.summary), route: `/academia/${l.id}`, kind: 'leccion' as const })),
  ];
  return kb;
}

export interface TutorAnswer {
  confident: boolean;
  best: KnowledgeEntry | null;
  related: KnowledgeEntry[];
  message: string;
}

/** Responde una consulta con coincidencia de palabras clave (determinista). */
export function ask(query: string): TutorAnswer {
  const q = tokens(query);
  if (!q.length) return { confident: false, best: null, related: [], message: 'Escribe una pregunta con algún concepto estadístico (por ejemplo: «diferencia entre media y mediana»).' };
  const scored = knowledgeBase()
    .map((e) => {
      const kw = new Set(e.keywords.flatMap((k) => tokens(k)));
      const titleT = new Set(tokens(e.title));
      let s = 0;
      for (const t of q) {
        if (kw.has(t)) s += 2;
        else if ([...kw].some((k) => k.startsWith(t) || t.startsWith(k))) s += 1;
        if (titleT.has(t)) s += 1;
      }
      // Las confusiones requieren que aparezcan al menos dos de sus claves.
      const hits = q.filter((t) => kw.has(t)).length;
      s = s / Math.sqrt(Math.max(1, kw.size));
      if (e.kind === 'confusion' && hits >= 2) s += 3; // las preguntas comparativas priorizan las confusiones
      return { e, s };
    })
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s);
  if (!scored.length || scored[0].s < 1.1) {
    return {
      confident: false,
      best: null,
      related: scored.slice(0, 4).map((x) => x.e),
      message: 'No encuentro una respuesta fiable a esa consulta en mi banco de conocimientos local. Soy un tutor basado en reglas y no genero respuestas nuevas: prueba el buscador global, el glosario o el formulario.',
    };
  }
  return { confident: true, best: scored[0].e, related: scored.slice(1, 5).map((x) => x.e), message: '' };
}

// ───────── Diagnóstico y recomendaciones ─────────

export interface TopicStat {
  topic: string;
  module: number;
  attempts: number;
  correct: number;
  accuracy: number;
  lastTs: number;
}

export function topicStats(attempts: readonly Attempt[]): TopicStat[] {
  const map = new Map<string, TopicStat>();
  for (const a of attempts) {
    const s = map.get(a.topic) ?? { topic: a.topic, module: a.module, attempts: 0, correct: 0, accuracy: 0, lastTs: 0 };
    s.attempts++;
    if (a.correct) s.correct++;
    s.lastTs = Math.max(s.lastTs, a.ts);
    map.set(a.topic, s);
  }
  return [...map.values()].map((s) => ({ ...s, accuracy: s.correct / s.attempts }));
}

export function moduleStats(attempts: readonly Attempt[]): Record<number, { attempts: number; correct: number; accuracy: number | null }> {
  const out: Record<number, { attempts: number; correct: number; accuracy: number | null }> = {};
  for (const m of [1, 2, 3, 4, 5, 6]) out[m] = { attempts: 0, correct: 0, accuracy: null };
  for (const a of attempts) {
    out[a.module].attempts++;
    if (a.correct) out[a.module].correct++;
  }
  for (const m of Object.keys(out)) {
    const o = out[Number(m)];
    o.accuracy = o.attempts ? o.correct / o.attempts : null;
  }
  return out;
}

/** Errores más frecuentes en los últimos 60 días. */
export function frequentErrors(errorLog: readonly { tag: string; ts: number }[], days = 60): { info: ErrorInfo; count: number }[] {
  const since = Date.now() - days * 86_400_000;
  const counts = new Map<string, number>();
  for (const e of errorLog) if (e.ts >= since && ERROR_CATALOG[e.tag]) counts.set(e.tag, (counts.get(e.tag) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([tag, count]) => ({ info: ERROR_CATALOG[tag], count }));
}

/** Nivel recomendado para un tema según los últimos intentos (adaptación de dificultad). */
export function recommendedLevel(attempts: readonly Attempt[], topic: string): number {
  const recent = attempts.filter((a) => a.topic === topic).slice(-8);
  if (!recent.length) return 1;
  const acc = recent.filter((a) => a.correct).length / recent.length;
  const lvl = Math.round(recent.reduce((s, a) => s + (a.level ?? 1), 0) / recent.length);
  if (recent.length >= 4 && acc >= 0.8) return Math.min(6, lvl + 1);
  if (acc < 0.5) return Math.max(1, lvl - 1);
  return lvl;
}

export interface Recommendation {
  kind: 'leccion' | 'practica' | 'repaso' | 'diagnostico' | 'error';
  title: string;
  reason: string;
  route: string;
}

/** Reglas pedagógicas: produce recomendaciones explicadas a partir de la actividad real. */
export function recommendations(input: {
  attempts: readonly Attempt[];
  errorLog: readonly { tag: string; ts: number }[];
  lessonsCompleted: Record<string, number>;
  lessonsVisited: Record<string, number>;
  diagnostic: { byModule: Record<number, { correct: number; total: number }> } | null;
  dueCards: number;
}): Recommendation[] {
  const recs: Recommendation[] = [];
  if (!input.diagnostic && input.attempts.length < 5)
    recs.push({ kind: 'diagnostico', title: 'Haz el diagnóstico inicial', reason: 'Aún no tengo datos sobre tus conocimientos; el diagnóstico (18 preguntas) me permite proponerte una ruta.', route: '/tutor?diagnostico=1' });
  for (const { info, count } of frequentErrors(input.errorLog).slice(0, 2)) {
    if (count >= 2)
      recs.push({ kind: 'error', title: `Refuerza: ${info.name}`, reason: `Has cometido este error ${count} veces recientemente. ${info.remedy}`, route: `/academia/${info.lesson}` });
  }
  if (input.dueCards > 0) recs.push({ kind: 'repaso', title: `Repasa ${input.dueCards} tarjeta${input.dueCards > 1 ? 's' : ''}`, reason: 'Según el repaso espaciado, hoy toca repasarlas para no olvidarlas.', route: '/cuaderno?tab=tarjetas' });
  const ms = moduleStats(input.attempts);
  const weak = Object.entries(ms)
    .filter(([, s]) => s.attempts >= 4 && (s.accuracy ?? 1) < 0.6)
    .sort((a, b) => (a[1].accuracy ?? 0) - (b[1].accuracy ?? 0));
  for (const [m, s] of weak.slice(0, 2)) {
    const mod = MODULES.find((x) => x.id === Number(m))!;
    recs.push({ kind: 'practica', title: `Practica el módulo ${m}: ${mod.title}`, reason: `Tu porcentaje de aciertos es ${Math.round((s.accuracy ?? 0) * 100)} % en ${s.attempts} intentos.`, route: `/ejercicios?modulo=${m}` });
  }
  if (input.diagnostic) {
    const order = Object.entries(input.diagnostic.byModule).sort((a, b) => a[1].correct / a[1].total - b[1].correct / b[1].total);
    for (const [m] of order) {
      const lesson = MODULES.find((x) => x.id === Number(m))!.lessons.find((l) => !input.lessonsCompleted[l.id] && !l.extension);
      if (lesson) {
        recs.push({ kind: 'leccion', title: `Siguiente lección: ${lesson.title}`, reason: `El diagnóstico indica que el módulo ${m} es de los que más necesitas reforzar.`, route: `/academia/${lesson.id}` });
        break;
      }
    }
  } else {
    const next = LESSONS.find((l) => !input.lessonsCompleted[l.id] && !l.extension);
    if (next) recs.push({ kind: 'leccion', title: `Continúa: ${next.title}`, reason: 'Es la primera lección obligatoria que aún no has completado.', route: `/academia/${next.id}` });
  }
  // Repaso de temas olvidados: dominados hace más de 21 días.
  const old = topicStats(input.attempts).filter((t) => t.accuracy >= 0.7 && Date.now() - t.lastTs > 21 * 86_400_000);
  if (old.length) recs.push({ kind: 'repaso', title: `Repasa «${old[0].topic}»`, reason: 'Lo dominabas, pero hace más de tres semanas que no lo practicas.', route: `/ejercicios?tema=${old[0].topic}` });
  return recs;
}

/** Ruta de aprendizaje: lecciones obligatorias ordenadas, priorizando los módulos débiles del diagnóstico. */
export function learningRoute(diagnostic: { byModule: Record<number, { correct: number; total: number }> } | null, completed: Record<string, number>) {
  const mods = [...MODULES];
  if (diagnostic) mods.sort((a, b) => {
    const sa = diagnostic.byModule[a.id], sb = diagnostic.byModule[b.id];
    const ra = sa ? sa.correct / sa.total : 1, rb = sb ? sb.correct / sb.total : 1;
    // Se respeta el orden natural salvo cuando un módulo está claramente dominado (≥ 80 %), que se pospone.
    return (ra >= 0.8 ? 1 : 0) - (rb >= 0.8 ? 1 : 0) || a.id - b.id;
  });
  return mods.map((m) => ({ module: m, lessons: m.lessons.filter((l) => !l.extension).map((l) => ({ lesson: l, done: !!completed[l.id] })), mastered: diagnostic ? (diagnostic.byModule[m.id]?.correct ?? 0) / (diagnostic.byModule[m.id]?.total ?? 1) >= 0.8 : false }));
}
