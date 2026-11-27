# Arquitectura

## Decisiones técnicas

| Decisión | Motivo |
|---|---|
| **React 19 + TypeScript estricto + Vite** | Ecosistema maduro, tipado completo, compilación rápida y división de código nativa. |
| **Motor gráfico SVG propio** (en lugar de D3/ECharts) | Control total de la fidelidad matemática (eje de barras siempre desde 0, histogramas por densidad, áreas exactas bajo curvas), tamaño reducido (~32 kB), sin dependencias de terceros, exportación SVG autónoma y accesibilidad (descripción textual + tabla alternativa en cada gráfica). |
| **KaTeX empaquetado** | Fórmulas renderizadas localmente; las fuentes KaTeX van en la compilación y en la precaché (sin CDN). |
| **Service Worker propio** generado por `scripts/generate-sw.mjs` (en lugar de un complemento PWA) | Sin dependencias adicionales; precaché de todos los recursos con versión derivada del contenido; actualización controlada por el usuario. |
| **Enrutamiento por `#`** | Funciona desde cualquier carpeta o servidor estático sin reglas de reescritura y sin conexión. |
| **IndexedDB** con alternativa a localStorage y memoria | Persistencia local robusta; una entrada por sección de estado; escritura diferida agrupada y guardado inmediato al ocultar la página. |
| **Web Worker** para simulaciones | 100 000 repeticiones sin bloquear la interfaz (≈ 0,1 s); alternativa en el hilo principal si el Worker no está disponible. |
| **Tutor basado en reglas** | Requisito de independencia: sin modelos de lenguaje. Respuestas trazables y limitaciones explícitas. |

## Capas

```
pages/ (16 secciones, carga diferida)
  └─ widgets/  (visualizaciones interactivas compartidas: lecciones, laboratorio, herramientas)
       └─ charts/ (ChartFrame + gráficas)    ui/ (controles, ExerciseCard, DataInput, DragClassify, buscador)
            └─ core/
                 ├─ math/       motor matemático puro (sin dependencias de interfaz)
                 ├─ sim/        motor de simulación + Worker
                 ├─ exercises/  generador paramétrico
                 └─ pedagogy/   tutor y SM-2
content/  contenido educativo (datos, no lógica)
storage/  persistencia, estado reactivo (useSyncExternalStore), migraciones, copias
```

Reglas: `core/` no importa nada de React; `content/` solo depende de tipos y del RNG; las páginas consumen el motor y el contenido. Todas las visualizaciones calculan con las mismas funciones del motor y la misma convención de cuantiles (`settings.quantileMethod`), por lo que la calculadora, las gráficas y los ejercicios coinciden (verificado en `tests/integration.test.ts`).

## Estado compartido
`storage/store.ts` mantiene un único estado (`settings`, `progress`, `notes`, `flashcards`, `favorites`, `bookmarks`, `datasets`, `experiments`, `calendar`). Los componentes se suscriben con `useStore(selector)`. Cada cambio marca su clave como sucia y se guarda en IndexedDB a los 350 ms (o al ocultar la página). `SCHEMA_VERSION` + `migrations` permiten evolucionar el formato; `migrate()` también se aplica a las copias restauradas.

## Gráficas
`ChartFrame` mide el ancho disponible (ResizeObserver), proporciona un contexto (`ChartCtx`) con márgenes, dominio con zoom, estado de la cuadrícula, series ocultas y la función de información emergente, y ofrece la barra de herramientas (zoom, cuadrícula, tabla, exportar, pantalla completa). La exportación SVG copia los estilos calculados para que el archivo sea autónomo; la PNG rasteriza ese SVG a 2×.

## Offline
1. `vite build` produce archivos con hash.
2. `generate-sw.mjs` enumera `dist/`, calcula una versión por contenido y escribe `sw.js` con la precaché.
3. En la primera visita el SW guarda todos los recursos; las navegaciones se sirven desde `index.html` en caché.
4. Una compilación nueva crea una caché nueva; la versión anterior se elimina al activarse la nueva, cuando el usuario acepta la actualización.

## Rendimiento
Carga diferida por sección; KaTeX y React en fragmentos separados; tabla del explorador virtualizada; simulaciones en Worker con trazas submuestreadas (≤ 350 puntos); renderizado de cálculos solo ante cambios de datos (sin bucles por fotograma).
