# Statistics Lab

Aplicación educativa **offline-first** para aprender estadística y probabilidad: teoría, visualizaciones interactivas, laboratorio de experimentos, simuladores, calculadora paso a paso, banco de 803 ejercicios verificados, simulacros, tutor determinista y cuaderno con repaso espaciado. Todo en español. Sin cuentas, sin servidores, sin APIs externas y sin inteligencia artificial: sigue funcionando aunque desaparezca cualquier servicio externo.

> Estado real de cada función: ver [`IMPLEMENTATION_STATUS.md`](IMPLEMENTATION_STATUS.md). Informe de pruebas: [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md).

## Secciones

| Sección | Qué contiene |
|---|---|
| Inicio | Centro de control: progreso real, recomendaciones, repasos, errores frecuentes, último simulacro |
| Academia | 6 módulos del temario (35 lecciones obligatorias + 10 ampliaciones marcadas) con fórmulas KaTeX, ejemplos, visualizaciones y práctica |
| Laboratorio | 10 experimentos (pregunta → predicción → simulación → conclusión) con semilla reproducible + laboratorio libre |
| Calculadora | Datos individuales, tablas de frecuencia, datos agrupados, media ponderada, probabilidad, Bayes, combinatoria, comparación; solución en 10 pasos |
| Graficador | 14 tipos de gráfica, superposiciones estadísticas, zoom, tabla alternativa, exportación PNG/SVG/CSV, impresión, pantalla completa |
| Probabilidad | Monedas, dados (incluidos cargados), cartas, urnas, ruletas, Venn (2 y 3 conjuntos), árboles, Monty Hall, cumpleaños; hasta 100 000 repeticiones en Web Worker |
| Distribuciones | Bernoulli, binomial, uniforme discreta/continua, normal, Poisson: masa/densidad/acumulada, áreas, Z, simulación |
| Explorador de datos | Hoja estadística: edición, filas/columnas, tipos, orden, filtros, faltantes, duplicados, resúmenes, gráficas, CSV/JSON, pegar desde hojas de cálculo, deshacer/rehacer, virtualización |
| Tutor | Motor de reglas: consultas sobre conceptos, diagnóstico inicial, ruta de aprendizaje, catálogo de 33 errores frecuentes |
| Ejercicios | 803 ejercicios (6 niveles, 61 plantillas) + variantes ilimitadas; dificultad adaptativa; repetir fallados |
| Simulacros | Configurables, cronometrados o de práctica, corrección detallada, historial, puntuación interna /1000 (sin equivalencia oficial) |
| Formulario | 46 fórmulas con símbolos, condiciones, ejemplo, errores, demostraciones, favoritas, glosario de 54 términos, impresión |
| Estadística médica | Pruebas diagnósticas (Bayes, frecuencias naturales), tabla 2×2, prevalencia/incidencia, RR/OR, variables clínicas — **solo educativo** |
| Cuaderno | Apuntes (exportables .md/.txt/copiar), tarjetas SM-2, marcadores, favoritos, calendario local |
| Progreso | Estadísticas calculadas exclusivamente a partir de la actividad registrada; exportación del historial |
| Configuración | Tema claro/oscuro/automático, acento, tamaño de texto, reducción de movimiento, paleta para daltonismo, decimales, convención de cuantiles, copias de seguridad |

## Requisitos

- Node.js 20 o superior (probado con 22) y npm.

## Instalación y desarrollo

```bash
npm install
```

```bash
npm run dev
```

Abre la URL que muestra Vite (por defecto `http://localhost:5173`). En modo desarrollo el Service Worker está desactivado.

## Compilación de producción

```bash
npm run build
```

Ejecuta: comprobación de tipos (TypeScript estricto) → compilación con Vite → generación de `dist/sw.js` con la lista completa de recursos para la precaché. El resultado en `dist/` es un sitio estático (rutas relativas y navegación por `#`), que puede servirse desde cualquier servidor HTTP o subcarpeta.

```bash
npm run preview
```

Sirve `dist/` en `http://localhost:4173`.

## Pruebas

```bash
npm test
```

Pruebas unitarias (Vitest): motor matemático, casos de referencia obligatorios, banco de ejercicios, integridad del contenido, solucionador, simulaciones, tutor, SM-2, migraciones.

```bash
npm run build && npm run test:e2e
```

Pruebas de integración en navegador (Playwright + Chromium): todas las secciones, errores de consola, calculadora, persistencia, copia y restauración, Web Worker, exportación SVG, funcionamiento sin conexión, iPhone y iPad emulados. Requiere Playwright con Chromium instalado (global o local). Las capturas se guardan en `test-results/`.

## Instalarla en tus dispositivos (PWA)

La aplicación debe publicarse **una vez** en un servidor HTTPS (o usarse desde `localhost`). Después de la primera visita queda guardada en el dispositivo y funciona sin internet; no necesita que ningún ordenador permanezca encendido.

Opciones de publicación gratuitas y estáticas: GitHub Pages, Netlify, Cloudflare Pages o cualquier hosting que sirva archivos (sube el contenido de `dist/`).

- **iPhone / iPad (Safari):** abre la URL → botón Compartir → «Añadir a pantalla de inicio». Ábrela una vez con conexión para que se descarguen todos los recursos. Instalarla en la pantalla de inicio también protege mejor sus datos frente a la limpieza automática de Safari.
- **Android (Chrome):** menú ⋮ → «Instalar aplicación».
- **Windows / macOS (Chrome, Edge):** icono de instalación en la barra de direcciones.
- **macOS (Safari 17+):** Archivo → «Añadir al Dock».

En iPad la interfaz usa barra lateral y paneles divididos; en iPhone, una barra inferior al alcance del pulgar; en computadora, barra lateral completa y atajos de teclado: `⌘/Ctrl + K` o `/` (buscador), `Alt + 1…9` (secciones), `⌘/Ctrl + Z` (deshacer en el explorador de datos).

## Datos y privacidad

- Todo se guarda en el propio dispositivo (IndexedDB, con alternativa a localStorage).
- El navegador o el sistema operativo pueden borrar estos datos (falta de espacio, limpieza de datos del navegador, inactividad prolongada en Safari). **Exporta copias de seguridad** desde Configuración; la restauración valida y migra el formato.
- No hay analítica, cookies de terceros ni peticiones de red tras la carga inicial.

## Estructura

```
src/
  core/math/        motor matemático puro (descriptiva, cuantiles, frecuencias, probabilidad,
                    combinatoria, distribuciones, fracciones exactas, RNG con semilla, lectura de datos,
                    formato y solucionador paso a paso)
  core/sim/         motor de simulación + Web Worker + cliente
  core/exercises/   tipos y generador paramétrico de ejercicios
  core/pedagogy/    tutor (reglas, errores, recomendaciones) y SM-2
  content/          contenido educativo: módulos/lecciones, fórmulas, glosario, variables, datos simulados
  charts/           motor gráfico SVG propio (ChartFrame + 11 tipos de gráfica)
  widgets/          visualizaciones interactivas reutilizadas por lecciones, laboratorio y herramientas
  storage/          IndexedDB, estado reactivo, migraciones, copias de seguridad
  ui/               componentes, enrutador, buscador global, tarjeta de ejercicio
  pages/            16 secciones (carga diferida)
scripts/            generación del Service Worker, iconos y pruebas e2e
tests/              pruebas unitarias
docs/               arquitectura, motor matemático, informe de pruebas
```

Más detalles: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) y [`docs/MATH_ENGINE.md`](docs/MATH_ENGINE.md). Licencias: [`LICENSES.md`](LICENSES.md).
