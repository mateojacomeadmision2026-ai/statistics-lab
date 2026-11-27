# Motor matemático

Código: `src/core/math/`. Todas las funciones son puras. Las que pueden no estar definidas devuelven `Res<T> = { ok: true, value, warnings? } | { ok: false, reason }`: **una operación indefinida nunca se devuelve como 0**.

## Precisión numérica
- **Sumas:** algoritmo de Neumaier (suma compensada).
- **Varianza:** dos pasadas (media, luego suma compensada de cuadrados); nunca negativa. Prueba con datos ~10⁹ (cancelación) incluida.
- **Probabilidad clásica:** fracciones exactas con `BigInt` (`Fraction`).
- **Combinatoria:** enteros de precisión arbitraria; productos incrementales para C(n, r).
- **Redondeo:** solo al mostrar (`fmt`), con corrección de errores binarios (1,005 → 1,01). Precisión configurable.
- **Normal:** Φ por la serie de Marsaglia (2004) y fracción continua para colas (z < −6); Φ⁻¹ por el algoritmo de Acklam con un paso de refinamiento de Halley.
- **Binomial/Poisson:** en escala logarítmica con log Γ de Lanczos.

## Convenciones adoptadas (explícitas en la interfaz)
| Tema | Convención |
|---|---|
| Moda | Si todos los valores distintos tienen igual frecuencia → «sin moda». Un único valor repetido sí es moda. |
| Cuantiles | Hyndman y Fan (1996), tipos 1–9, seleccionable. Predeterminado: tipo 7 (Excel PERCENTIL.INC, R, NumPy). Los ejercicios indican siempre la convención. |
| Rango percentil | (B + 0,5·E)/n · 100. |
| Intervalos de clase | [Lᵢ; Lₛ), último cerrado; amplitud redondeada hacia arriba a la unidad de medida; Sturges redondeado al entero más próximo. |
| Datos agrupados | Media con marcas de clase; mediana/cuantiles por interpolación lineal; moda de Czuber (con densidades si las amplitudes difieren). Todo marcado como aproximación. |
| Varianza | El usuario debe elegir muestra (n − 1) o población (N) en la calculadora; nunca se asume en silencio. |
| CV | s/|x̄|; no definido si x̄ = 0; advertencias si x̄ ≈ 0 o hay valores negativos (escala de intervalo). |
| Datos faltantes | Vacío, NA, NaN, «-», «?» → faltante, excluido e informado; nunca 0. |
| Frecuencias | Deben ser enteros ≥ 0; se rechazan las negativas y no enteras. |

## Validaciones
Probabilidades en [0, 1]; P(A∩B) ≤ min(P(A), P(B)); P(A∪B) ≤ 1; particiones que suman 1 (Bayes, árboles, Venn); P(B) > 0 para condicionar; conjuntos vacíos, n = 1 para la varianza muestral, desviación 0 para Z, datos no positivos para medias geométrica/armónica.

## Casos de referencia verificados
2, 4, 4, 6, 8 → media 4,8; mediana 4; moda 4; rango 6; σ² 4,16; s² 5,2; σ ≈ 2,039608; s ≈ 2,280351.
1, 2, 3, 4, 5 → media 3; mediana 3; rango 4; σ² 2; s² 2,5.
Dado: P(6) = 1/6; P(par) = 1/2. Dos monedas: exactamente una cara 1/2; dos caras 1/4; al menos una 3/4.
Cuantiles de 1…10 frente a los valores de R para los tipos 1, 2, 4–9. Φ(1,96) = 0,975; 68,27 % / 95,45 % / 99,73 %. Binomial, Poisson y lgamma frente a valores tabulados.

## Atribución de algoritmos
Hyndman, R. J. y Fan, Y. (1996), «Sample quantiles in statistical packages», *The American Statistician*. Marsaglia, G. (2004), «Evaluating the Normal Distribution», *Journal of Statistical Software*. Algoritmo de Acklam para la inversa de la normal. Aproximación de Lanczos para log Γ. SM-2 (P. Woźniak). Paleta Okabe–Ito para daltonismo. Estas referencias identifican los métodos implementados; las implementaciones son propias. No se consultaron fuentes en línea durante el desarrollo.

Como lectura complementaria se recomienda *Introductory Statistics* de OpenStax (libro abierto) y el *NIST/SEMATECH e-Handbook of Statistical Methods*; el contenido de la aplicación es original y no reproduce textos de esas obras.
