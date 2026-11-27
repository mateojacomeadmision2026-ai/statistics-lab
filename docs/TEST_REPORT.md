# Informe de pruebas

Fecha: 27-11-2026. Entorno: Linux, Node 22, Chromium (Playwright). Instalación limpia (`rm -rf node_modules dist && npm install`) verificada: 0 vulnerabilidades, compilación correcta.

## Resumen
| Conjunto | Resultado |
|---|---|
| Comprobación de tipos (`tsc --noEmit`, modo estricto) | Sin errores |
| Pruebas unitarias (`npm test`, Vitest) | **94 / 94 correctas** (3 archivos) |
| Integración en navegador (`npm run test:e2e`) | **69 / 69 correctas**, repetido varias veces |
| Compilación de producción | 2,7 MB en total (incluidas fuentes KaTeX); 100 recursos en precaché |

## Pruebas unitarias
`tests/math.test.ts` (71): todos los casos de referencia obligatorios (2,4,4,6,8; 1,2,3,4,5; dado; dos monedas), complemento, vacíos, n = 1, datos constantes, CV con media 0, estabilidad con valores ~10⁹, varianzas no negativas (200 conjuntos aleatorios), medias ponderada/geométrica/armónica/recortada, DAM, transformaciones lineales, rango percentil; cuantiles tipos 1–9 contra valores de referencia y Tukey; atípicos; Σhᵢ = 1 y Fₖ = n en 110 tablas aleatorias (agrupadas y no agrupadas); rechazo de frecuencias negativas/no enteras; medidas agrupadas de un ejemplo resuelto a mano; densidad con amplitudes desiguales; tallo y hojas; probabilidad (unión, condicional, incoherencias, Bayes, tabla 2×2, árboles, Venn, cumpleaños, fracciones); combinatoria; distribuciones (Φ, regla 68–95–99,7 para la normal, Φ⁻¹, binomial, Poisson, uniformes, Bernoulli, intervalos discretos, lgamma); RNG reproducible y uniforme; lectura de datos (coma decimal, faltantes, inválidos, CSV con comillas, ida y vuelta) y formato español.

`tests/exercises.test.ts` (5): ≥ 600 ejercicios con identificador único (803); cobertura de 6 módulos y niveles; enunciado, explicación y pistas presentes; opciones sin duplicados y exactamente una correcta; trampas distintas de la respuesta; respuestas numéricas finitas y aceptadas con coma o punto; tablas y clasificaciones coherentes; detección de errores por distractor; 5 variantes nuevas por cada una de las 61 plantillas.

`tests/integration.test.ts` (18): integridad de todas las referencias del contenido (lecciones, plantillas, fórmulas, glosario, experimentos, catálogo de errores); etiquetas de distractores reconocidas por el tutor; **resultados idénticos entre la calculadora y el motor** (media, varianzas, DE y los 9 tipos de cuantil); rechazo de entradas inválidas sin devolver 0; simulaciones (Monty Hall ≈ 2/3, cumpleaños ≈ 0,507, suma 7 ≈ 1/6 con semilla reproducible, cartas e hipergeométrica frente a la teoría); tutor (confusiones y reconocimiento de límites), recomendaciones y dificultad adaptativa; SM-2; migración de esquema y validación de copias de seguridad.

## Integración en navegador (`scripts/e2e.mjs`)
- Las 31 rutas probadas renderizan sin errores de renderizado.
- Calculadora en la interfaz: s² = 5,2; σ² = 4,16; σ ≈ 2,0396.
- Responder un ejercicio muestra la retroalimentación.
- Persistencia: una lección marcada sobrevive a la recarga; Progreso refleja la actividad.
- Copia de seguridad: exportación con el progreso; borrado total; restauración desde archivo.
- 100 000 lanzamientos simulados en ≈ 0,12 s dentro de un Web Worker.
- Exportación SVG de una gráfica.
- **Sin conexión:** tras registrar el Service Worker se desconecta la red; Inicio, una lección con fórmulas, Calculadora, Distribuciones y Simulador funcionan y la recarga completa se sirve desde la caché.
- Navegación rápida entre 5 secciones no cargadas.
- Ningún error de consola en escritorio.
- iPhone 13 y iPad Pro 11 (emulados): 7 secciones sin desbordamiento horizontal, navegación inferior (iPhone) y lateral (iPad), sin errores de página.

## Errores encontrados y corregidos durante las pruebas
1. Desbordamiento horizontal en iPhone (rejillas CSS ensanchadas por fórmulas y tablas) → `min-width: 0` en los hijos de las rejillas.
2. Renderizado innecesario al pasar de «» a «#/» que dejaba la sección en «Cargando…» → el enrutador solo notifica cambios reales.
3. Recarga inesperada de la página en la primera visita al activarse el Service Worker → solo se recarga al aceptar una actualización.
4. El tutor no reconocía «independientes y excluyentes» (normalización distinta de consulta y palabras clave) → misma normalización en ambos lados.
5. Valor de referencia erróneo en mi propia prueba del cuantil tipo 9 (1,4125) → corregido a 1,4 tras verificar la fórmula h = np + p/4 + 3/8.

## No verificado
- Safari/WebKit y dispositivos físicos (solo emulación con Chromium).
- Lectores de pantalla reales.
- Rendimiento medido en teléfonos de gama baja.
- Comprobación de fuentes KaTeX sin conexión: `document.fonts.check` no fue concluyente; las fuentes están en la precaché y las fórmulas se ven correctamente sin conexión en las capturas.
