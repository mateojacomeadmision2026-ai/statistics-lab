# Estado de implementación

Leyenda: **✅ verificado** (implementado y comprobado con pruebas automáticas o inspección en navegador) · **🟡 parcial** (funciona, con alcance menor al pedido) · **⬜ pendiente**.

Última verificación: 94 pruebas unitarias y 69 comprobaciones de integración en navegador, todas correctas (ver `docs/TEST_REPORT.md`).

## Fundamentos
| Función | Estado | Notas |
|---|---|---|
| React 19 + TypeScript estricto + Vite | ✅ | `tsc --noEmit` sin errores |
| Navegación adaptable (iPhone barra inferior / iPad barra lateral compacta + paneles / escritorio barra completa) | ✅ | Comprobada con emulación de iPhone 13 e iPad Pro 11, sin desbordamiento horizontal |
| Carga diferida por sección + división del código | ✅ | |
| PWA: manifiesto, iconos, Service Worker con precaché generada en cada compilación | ✅ | Recarga completa sin conexión verificada |
| Actualización controlada de la caché | ✅ | La nueva versión espera a que el usuario la instale desde Configuración |
| Buscador global (⌘K) y atajos de teclado | ✅ | |
| Tema claro/oscuro/automático, acento, tamaño de texto, reducción de movimiento, paleta para daltonismo y alto contraste | ✅ | |
| Recuperación ante errores (límite de error por sección) | ✅ | |

## Motor matemático (`src/core/math`)
| Función | Estado |
|---|---|
| Media, ponderada, mediana, moda (uni/bi/multimodal, sin moda), rango, varianza y DE poblacional/muestral, DAM, CV con advertencias, geométrica, armónica, recortada, Z, rango percentil | ✅ |
| Cuantiles Hyndman–Fan tipos 1–9 + bisagras de Tukey, cinco números, atípicos 1,5·RIC | ✅ |
| Tablas de frecuencia (cualitativas, discretas, valores+frecuencias, agrupadas con Sturges/√n/manual, límites personalizados con densidad) | ✅ |
| Medidas agrupadas (media, mediana y cuantiles interpolados, moda de Czuber, varianza) marcadas como aproximaciones | ✅ |
| Tallo y hojas, KDE (núcleo gaussiano) | ✅ |
| Probabilidad: Laplace con fracciones exactas, adición, multiplicación, condicional, independencia, total, Bayes, Venn 2/3, árboles, pruebas diagnósticas, cumpleaños | ✅ |
| Combinatoria exacta (BigInt) | ✅ |
| Distribuciones: Bernoulli, binomial, uniforme discreta/continua, normal (Φ de precisión ~1e-15, Φ⁻¹), Poisson | ✅ |
| Operaciones indefinidas devuelven «no definido» (nunca 0); validación de probabilidades y frecuencias | ✅ |
| Suma compensada (Neumaier) y varianza en dos pasadas | ✅ |
| RNG reproducible con semilla (sfc32 + cyrb128) | ✅ |
| Solucionador paso a paso (10 partes) | ✅ |

## Secciones
| Sección | Estado | Notas |
|---|---|---|
| Academia: 6 módulos, 35 lecciones + 10 ampliaciones, todos los subtemas listados | ✅ | Ampliaciones marcadas visualmente y en el índice |
| Laboratorio de clasificación por arrastre (táctil y teclado) | ✅ | |
| Simulador de población y muestreo (5 métodos + manual, repetición, sesgo) | ✅ | |
| Distribuciones muestrales / TCL | ✅ | Ampliación |
| Generador de tablas con explicación paso a paso; pegado y CSV | ✅ | |
| 14 gráficas del temario | ✅ | Barras, agrupadas, apiladas, histograma, polígono, ojiva, circular, líneas, puntos, tallo y hojas, caja, Pareto, dispersión, densidad |
| Motor gráfico: zoom (botones, Ctrl+rueda, pellizco), desplazamiento, información emergente, leyendas interactivas, cuadrícula, superposiciones, bandas, tabla alternativa, descripción textual, PNG/SVG/CSV, impresión, pantalla completa | ✅ | Zoom solo en el eje horizontal |
| Medidas arrastrables en tiempo real | ✅ | |
| Laboratorio: 10 experimentos con predicción, semilla, guardado y repetición; laboratorio libre | ✅ | Los experimentos 3, 4, 5, 6, 8, 9 y 10 reutilizan widgets y no anotan resultados numéricos en la conclusión guardada |
| Calculadora: 8 modos, elección obligatoria muestra/población, convención de cuantiles seleccionable | ✅ | |
| Simulador de probabilidad (monedas, dados cargados, cartas, urnas, ruleta, Venn, árboles, Monty Hall, cumpleaños) con Web Worker hasta 100 000 | ✅ | |
| Explorador de distribuciones | ✅ | |
| Explorador de datos (edición, tipos, orden, filtros, faltantes, duplicados, resúmenes, comparación, gráficas, CSV/JSON, pegado, deshacer/rehacer, guardado, virtualización, 3 conjuntos simulados) | ✅ | Deshacer registra cada pulsación de tecla como un paso |
| Tutor determinista: consultas, 33 errores frecuentes, pistas progresivas, diagnóstico inicial, ruta, recomendaciones, dificultad adaptativa, repaso de temas olvidados | ✅ | Búsqueda por palabras clave: reconoce sus límites |
| Banco: 803 ejercicios (61 plantillas) + variantes, 6 niveles, validación automática de unicidad de respuesta | ✅ | |
| Tipos de ejercicio: selección múltiple, V/F, clasificación (arrastrar), completar tablas, interpretación de gráficas, numérica, contextualizados | ✅ | |
| Tipos «construcción de gráficas», «identificación de errores» y «experimentos interactivos» como ejercicios calificados | 🟡 | Existe el tipo `identificar-error` en el modelo pero ninguna plantilla lo usa; la construcción de gráficas y los experimentos se practican en el Graficador y el Laboratorio, sin calificación |
| Simulacros: configuración, cronómetro, práctica, corrección, historial, rendimiento por tema, tiempo medio, debilidades, repetir fallados, puntuación /1000 interna | ✅ | |
| Formulario: 46 fórmulas, clasificación población/muestra, agrupados, exacta/aproximación/convención, favoritas, búsqueda, glosario, impresión | ✅ | |
| Estadística médica (Bayes, 2×2, prevalencia/incidencia, RR/OR, variables clínicas) | ✅ | Etiquetado como educativo |
| Cuaderno: apuntes por lección, exportación, tarjetas SM-2, marcadores, favoritos, calendario | ✅ | |
| Progreso, historial, objetivos diarios, racha | ✅ | |
| Copias de seguridad y restauración con migraciones | ✅ | |

## Pendiente / limitaciones conocidas
- ⬜ No se ha probado en Safari/WebKit real ni en dispositivos físicos (la emulación usa Chromium con perfiles de iPhone/iPad).
- ⬜ No se ha hecho una auditoría con lectores de pantalla reales (VoiceOver, NVDA). Hay etiquetas ARIA, alternativas tabulares y descripciones, pero la compatibilidad es «razonable», no certificada.
- ⬜ No se ha medido el rendimiento en teléfonos de gama baja reales.
- 🟡 Exportación a PDF: mediante la impresión del navegador (no hay generador PDF propio).
- 🟡 Las fuentes son las del sistema (no se descargan tipografías); solo las de KaTeX van incluidas.
- ⬜ Empaquetado nativo (Capacitor/Tauri): no realizado; la PWA cubre el caso de uso sin servidor encendido.

## Cómo continuar
1. `npm install && npm test && npm run build && npm run test:e2e`.
2. Para añadir una lección: `src/content/academy/mN.ts` (los bloques `widget` y `practice` enlazan visualizaciones y plantillas). La prueba `tests/integration.test.ts` verifica que todas las referencias existan.
3. Para añadir ejercicios: nueva plantilla en `src/core/exercises/generators.ts` (las respuestas deben calcularse con el motor). `tests/exercises.test.ts` valida unicidad y coherencia.
4. Para cambiar el esquema de datos: incrementa `SCHEMA_VERSION` y añade una migración en `src/storage/store.ts`.
