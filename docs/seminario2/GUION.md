# Guion del Seminario II


## 1. Portada

Buenas. Soy Golfredo Pérez Fernández y mi tutor es Juan Martín. Este es el segundo de tres seminarios de mi trabajo de grado.

En el primero deduje, desde Maxwell, por qué una medida de reflectividad no basta y por qué la causalidad liga la parte real y la parte imaginaria de la función dieléctrica. Hoy cuento cómo se resuelve eso en la práctica: qué se minimiza, cómo se minimiza y cómo está escrito el programa. Todo lo que muestre como gráfica interactiva está calculado en vivo en esta página o sale de la corrida real del motor.


## 2. Lo que dejó el Seminario I

Resumo en tres frases lo que quedó del primero. Uno: con una sola reflectividad no se determinan n y k, porque a la reflexión también le corresponde una fase que el instrumento no mide. Dos: la causalidad obliga a que epsilon uno y epsilon dos estén ligadas por las relaciones de Kramers–Kronig. Tres: lo que la medida no cubre, como el valor de epsilon en infinito o lo que pasa fuera de la ventana espectral, es una hipótesis y hay que declararla.

La pregunta de hoy es operativa: dado este espectro real, con cuatro mil setecientos noventa y tres puntos, ¿cómo construyo una función dieléctrica causal que lo reproduzca, sin decidir de antemano cuántos osciladores tiene el material?


## 3. Hoja de ruta

Tres bloques. Primero el modelo: qué es exactamente lo que se ajusta. Segundo, la minimización, y aquí hay una demostración en vivo del algoritmo. Tercero, el código en Rust: la arquitectura, los módulos y los ocho pasos de la función run_fit.

Al final hay una lámina de límites y otra de puente al tercer seminario, donde se valida todo esto.


## 4. Osciladores o forma libre

Hay dos formas de describir la función dieléctrica a partir de un espectro. La clásica es un modelo de osciladores: pocos polos con frecuencia, fuerza y ancho. Es muy interpretable, pero sesga el resultado si el espectro no cabe en esa forma o si faltan polos. La otra es la forma libre que usa el método variacional de Kuzmenko: una altura por ancla, miles de parámetros, y la causalidad entra por construcción porque epsilon uno se calcula a partir de epsilon dos.

RefFIT ofrece las dos. Mi programa implementa solo la segunda, y es importante decirlo claro: no hay ningún oscilador de entrada, ni siquiera como semilla.


## 5. La base triangular

La idea del método cabe en una línea. Epsilon dos es una suma de funciones triangulares, una por ancla. La función triangular vale uno en su ancla, baja linealmente a cero en las anclas vecinas y es cero fuera. Las anclas son fijas; los parámetros libres son solo las alturas A k.

Fíjense que esto es un modelo muy flexible: con suficientes anclas, cualquier forma continua se aproxima. No supone Lorentz ni Fano ni nada. Esa flexibilidad es la fortaleza, y también la razón por la que más adelante hay que hablar de regularización y de qué se declara.


## 6. Mueve las alturas, ε₁ responde

Esta figura es interactiva y calcula todo en vivo con la fórmula cerrada que voy a deducir ahora. Arriba están los triángulos, con sus alturas que ustedes pueden arrastrar. Abajo, epsilon uno, que es epsilon infinito más la suma de las contribuciones dispersivas de cada triángulo: las líneas tenues azules.

Un triángulo aislado produce una contribución con forma de dispersión: sube antes de la ancla, cruza y baja después. Al sumar todas, epsilon uno cambia sin que nadie le dé un parámetro propio. Esa es la causalidad entrando por construcción: no se puede mover epsilon dos sin mover epsilon uno.


## 7. El núcleo K_k (I): separar las pendientes

Veamos de dónde sale la pareja dispersiva. Partimos de la relación de Kramers–Kronig para epsilon uno, que es una integral de epsilon dos sobre x al cuadrado menos omega al cuadrado. Si epsilon dos es un triángulo, la integral se parte en dos tramos, uno por cada pendiente.

Lo bueno es que el integrando de cada tramo es un polinomio de grado uno entre x cuadrado menos omega cuadrado. Eso tiene primitiva elemental, hecha de logaritmos. Por eso en el ajuste no hay integración numérica: se evalúa una fórmula.


## 8. El núcleo K_k (II): la fórmula cerrada

Llegamos a la fórmula. Se define una función auxiliar G de x y y: x más y por logaritmo del valor absoluto de x más y, menos x menos y por logaritmo del valor absoluto de x menos y, con la convención de que cero por logaritmo de cero vale cero.

Y el núcleo de cada triángulo es una combinación de tres evaluaciones de G: una en el ancla anterior, una en la propia ancla con el coeficiente suma de espaciamientos sobre producto, y una en la ancla siguiente. La escala de referencia de los logaritmos se cancela. Esto es lo que se evalúa en cada iteración del ajuste.


## 9. Fórmula cerrada frente a integral numérica

Una fórmula con logaritmos y valores absolutos merece desconfianza hasta que se contraste. Aquí está contrastada: la línea es la fórmula cerrada y los puntos son la integral de Kramers–Kronig calculada numéricamente, con la parte principal tratada restando el polo. La diferencia máxima es del orden de diez a la menos siete.

Esto se calcula ahora mismo en el navegador. En el código Rust hay una prueba equivalente, que compara el núcleo con la parte principal numérica; está entre las sesenta y cuatro pruebas del crate.


## 10. ε₁ y ε₂ son lineales en las alturas

Una propiedad que simplifica mucho el algoritmo. Con epsilon infinito fijo, epsilon uno y epsilon dos son lineales en las alturas. La no linealidad aparece solo al proyectar a la magnitud medida: la reflectividad, por ejemplo, es una función no lineal de epsilon uno y epsilon dos a través de Fresnel.

Por la regla de la cadena, la derivada de la magnitud respecto a cada altura es la derivada respecto a epsilon uno por el núcleo, más la derivada respecto a epsilon dos por el triángulo. Los núcleos y los triángulos evaluados en cada dato no dependen de las alturas; se calculan una sola vez por malla y se guardan. Esa es la estructura que usa el motor denso.


## 11. De la medida a la magnitud Q

Esta tabla es el puente entre el modelo y el instrumento. Según lo que se midió, la magnitud Q que se compara con los datos es una u otra: epsilon uno o dos directamente, n o k a través de la raíz de epsilon, la reflectividad de Fresnel a incidencia normal, la absorción como cuatro pi, número de onda por k, o la transmitancia de una lámina, que además exige el espesor.

La proyección está en un solo lugar del código, la función quantity del módulo measure. Las derivadas respecto a epsilon uno y dos se estiman por diferencias centrales. Y ninguna de las otras constantes ópticas es un segundo ajuste: n, k, la pérdida, la conductividad, todo sale de epsilon por álgebra.


## 12. El camino completo para R

Este es el camino de una evaluación del modelo cuando la medida es reflectividad. Entran las alturas. Con ellas se construyen epsilon dos, sumando triángulos, y epsilon uno, sumando núcleos más epsilon infinito y las colas. De epsilon sale N, que tiene n y k, y de N sale la reflectividad de Fresnel. Esa reflectividad se compara con los datos en la función Φ.

Levenberg–Marquardt cambia las alturas y todo el camino se repite. Cada vuelta es causal. Epsilon uno no es un parámetro: se recalcula siempre a partir de las alturas.


## 13. El funcional Φ

La función que se minimiza es Φ. Su parte principal es chi cuadrado de los datos: la suma de los residuos al cuadrado, normalizados por el error. Si el archivo no trae error, sigma vale uno.

A eso se suma, si se pide, una penalización de suavidad: la segunda diferencia de las alturas. Una precisión importante: no divide por el espaciamiento, así que su efecto depende de cuántas anclas haya. La pasividad, que epsilon dos sea no negativa, en las medidas acopladas por Kramers–Kronig se impone como una cota en el paso del algoritmo, no como un término de Φ. Y las penalizaciones nunca se suman al chi cuadrado que se reporta como fidelidad a los datos.


## 14. La malla de anclas

Dónde poner las anclas. Con reflectividad se colocan en los puntos medios entre datos, siguiendo la malla de Kuzmenko. Hay cuatro modos. La malla completa pone una ancla entre cada par de datos. La N sobre dos pone una cada dos intervalos: es el óptimo que cita Kuzmenko, porque ajusta hasta el ruido sin copiarlo. La adaptativa parte de una malla gruesa y añade anclas solo donde el residuo supera el ruido. Y la automática elige entre ellas: N sobre dos cuando el espectro está muestreado más fino que el ruido, completa si saltarse un punto pierde estructura, adaptativa si ni siquiera N sobre dos cabe en el presupuesto.

La figura es ilustrativa, sobre un espectro sintético. Noten que todos los datos entran en el chi cuadrado aunque no haya un ancla en cada uno.


## 15. Colas fuera de la ventana

Lo que los datos no fijan. Epsilon dos fuera de la ventana medida no se conoce, y como epsilon uno es una integral sobre todo el eje, esa suposición mueve epsilon uno incluso dentro de la ventana.

El modo por defecto mira la reflectividad. Si el extremo bajo sigue reflejando como un conductor, con R media mayor que cero coma noventa y cinco, o si el extremo alto no es transparente, se usan colas suaves: conductividad constante hacia abajo, y una caída con la frecuencia a la menos tres hacia arriba, ambas con núcleos cerrados. Si no, epsilon dos baja en línea recta a cero en los nodos de borde. La gráfica ilustra las dos opciones sobre el epsilon dos real de R1.DAT, en escala logarítmica. Pueden alternarlas con los botones. Lo importante: cualquiera de las dos es una hipótesis y se declara.


## 16. ε∞ con solo R

Epsilon infinito merece su propia lámina porque con solo reflectividad no se puede ajustar sin intercambiarse con epsilon dos. Entonces se mide, con una hipótesis explícita. Si el extremo de alta frecuencia es transparente, k es casi cero y la reflectividad da directamente el índice n, y epsilon infinito es n cuadrado. En R1.DAT, la media de los últimos veinticuatro puntos de R da n igual a dos coma diecinueve y epsilon infinito de cuatro coma ochenta y uno.

Esto solo vale si el extremo es realmente transparente. Si R media es mayor que cero coma noventa y cinco, o si n cuadrado saldría de veinticinco, el programa no se inventa nada: deja epsilon infinito en uno y el informe lo advierte. Y si el usuario conoce n en una zona transparente, lo escribe y se respeta.


## 17. Levenberg–Marquardt

Pasamos a la minimización. Tenemos un modelo con cientos o miles de alturas y una proyección no lineal. Necesitamos un algoritmo robusto. Levenberg–Marquardt es el estándar para mínimos cuadrados no lineales, y es el que usa Kuzmenko.


## 18. Linealizar el residuo

La idea de Gauss–Newton: cerca de los parámetros actuales, la predicción cambia aproximadamente lineal. Si sustituyo esa aproximación en la suma de cuadrados y minimizo respecto al paso, obtengo las ecuaciones normales. Los dos objetos son el gradiente, beta, y la curvatura de Gauss–Newton, alfa, que es una matriz de tamaño número de parámetros por número de parámetros.

Si hay penalizaciones, aportan sus propios términos a las dos.


## 19. El amortiguamiento λ

El truco de Marquardt es amortiguar la diagonal de alfa multiplicándola por uno más lambda. Con lambda pequeño el paso es de Gauss–Newton, muy rápido cerca del mínimo. Con lambda grande el paso es cauteloso y se parece al descenso por gradiente.

El ciclo es simple. Se resuelve con el lambda actual, se evalúa Φ con los parámetros de prueba, y si baja se acepta el paso y se divide lambda entre diez; si sube, se rechaza y se multiplica lambda por diez. En el código, esos factores son diez y cero coma uno. Ahora lo vemos funcionando.


## 20. Levenberg–Marquardt en vivo

Esta demostración corre en el navegador un Levenberg–Marquardt pequeño que sigue el mismo esquema que el del motor. El espectro es sintético: el mismo de la Prueba F, un dieléctrico con epsilon infinito de dos coma cinco y dos osciladores de Lorentz, a trescientos y seiscientos números de onda. Los puntos blancos son la reflectividad. El algoritmo no sabe que hay dos osciladores: solo ve la reflectividad y ajusta las alturas de los triángulos.

Pulsen paso o reproducir. Arriba a la izquierda, el modelo verde se acerca a los puntos. Arriba a la derecha, los triángulos naranja crecen hacia el epsilon dos verdadero, la línea de rayas. Abajo a la izquierda, epsilon uno aparece sin que nadie lo ajuste. Abajo a la derecha, chi cuadrado sobre N en escala logarítmica: uno significa que el residuo es del tamaño del ruido. Fíjense que algunos pasos se rechazan: lambda sube, y después vuelve a bajar. Cambien el número de anclas y el ruido para ver qué cambia.


## 21. Qué enseña el demo

Qué enseña el demo. Con cuarenta anclas, el chi cuadrado por punto se queda en unos treinta: no hay resolución suficiente para el pico. Con sesenta anclas llega a uno coma seis, es decir, dentro del ruido. Con ciento diecinueve baja a cero coma catorce, por debajo del ruido, lo que significa que está copiando fluctuaciones.

Esto justifica dos decisiones del motor: la malla N sobre dos y el modo automático, porque más anclas que datos útiles no mejoran epsilon dos; y el criterio de parada, que no es el mínimo de chi cuadrado sino que el residuo esté al nivel del ruido. Insisto: estos números son de esta corrida del demo, con semilla fija, no una ley general.


## 22. Cuándo parar

La parada no es «hasta que chi cuadrado sea mínimo». En la malla final, se detiene cuando la mediana del residuo normalizado ya está en el ruido y el residuo máximo no se ha disparado, unas cinco veces el ruido. Es el principio de discrepancia: seguir iterando solo copiaría fluctuaciones. Si el archivo no trae columna de error, ese sigma es el ruido local estimado de la medida, que no es el sigma igual a uno con el que se acumula el chi cuadrado.

Hay otras salidas, y el informe las distingue: Φ plano, lambda que crece sin bajar Φ, que se marca como estancado, y el tope de dos mil pasos. Llegar al máximo de iteraciones no equivale a haber convergido.


## 23. Incertidumbre y correlación

Cuando se suministran errores experimentales y el problema está bien condicionado, la inversa de la curvatura de los datos da barras de una desviación estándar de los parámetros. Pero hay que leerlas bien: excluyen la suavidad y la pasividad, así que son condicionales al modelo, a la malla y a los errores declarados, y no incluyen la incertidumbre de extrapolar fuera de la ventana ni la sistemática.

La figura muestra por qué importa la correlación, con un ejemplo mínimo: un solo dato, y igual a uno, que mide la suma de dos parámetros. El chi cuadrado tiene un valle: todos los pares con p uno más p dos igual a uno ajustan exactamente. El dato fija la suma, no cada parámetro. Con el botón de abajo se añade un segundo dato independiente, que cruza el valle y separa los valores. Esa es la razón de fondo por la que a veces hace falta una restricción física adicional.


## 24. Cómo está hecho

Segunda mitad: cómo está construido el programa. La tesis central de diseño es que la física vive en un solo lugar, escrita en Rust, y todo lo demás solo orquesta o dibuja.


## 25. Arquitectura

La arquitectura. Hay un crate de Rust llamado lightmatter con todo el núcleo numérico: parseo, malla, Kramers–Kronig, Levenberg–Marquardt y las constantes derivadas. Se expone de dos maneras. Como servidor web, con el framework Resuma sobre Axum, que sirve las páginas, mantiene la cola de trabajos y guarda los informes. Y como módulo WASM en una aplicación web progresiva, para que el mismo ajuste corra en el navegador cuando no hay red.

La interfaz tiene JavaScript mínimo: sondea el estado de los trabajos y dibuja las curvas. La física no se reimplementa en JavaScript. Si hay que cambiar la física, se cambia Rust.


## 26. Mapa de módulos

Este es el mapa de módulos, con tres colores. En verde, la física del análisis. measure.rs define las medidas y la función quantity que proyecta de epsilon a lo medido, con sus derivadas, además de la óptica de n, k y R, la semilla de epsilon dos y la estimación de epsilon infinito. dense.rs es el motor denso: las mallas, las colas, Levenberg–Marquardt por niveles y los dos solvers lineales. fit.rs orquesta: lee el espectro, ejecuta run_fit y construye el informe.

En naranja, la orquestación: el worker del servidor y el almacenamiento. En azul, la presentación: gráficas, informe y páginas. La regla es que lo azul y lo naranja no recalculan epsilon.


## 27. Del texto al FitRequest

Cómo entra un espectro. El usuario pega texto de dos o tres columnas: frecuencia, valor medido y, opcional, el error. La función parse_spectrum lo lee, ignora líneas vacías o comentadas, y quita una marca BOM al inicio si viene del Windows. La función split_fields decide si una coma es decimal o separador de columnas.

Quiero ser transparente con algo: los dos últimos detalles, la coma decimal y el BOM, eran errores reales. Los encontré al preparar la comparación con datos de Kuzmenko: un archivo exportado con coma decimal se leía mal. Quedaron corregidos y con pruebas. Después, fit_text_with_progress arma la petición con la medida, unidad, epsilon infinito, suavidad, malla, colas y espesor, y llama a run_fit con los ganchos de progreso y cancelación.


## 28. Los ocho pasos de run_fit

Los ocho pasos de run_fit. Uno, normalizar: convertir nanómetros a electronvoltios, dividir entre cien las reflectividades que vengan en porcentaje, ordenar y colapsar duplicados. Dos, epsilon infinito: el del usuario; con reflectividad, n cuadrado del extremo alto si es transparente; si no, uno y se avisa. Tres, la malla. Cuatro, la siembra de las alturas: para reflectividad, con la fase de Kramers–Kronig del logaritmo de raíz de R, la ruta clásica.

Cinco, el modelo: la suma de triángulos y la suma de núcleos con colas, sin fondo de Drude. Seis, Levenberg–Marquardt sobre Φ en el motor denso. Siete, la parada. Y ocho, el informe, donde están epsilon uno y dos, n, k, R, alfa, las conductividades, la pérdida, chi cuadrado y los avisos.


## 29. Del papel al código: el núcleo

Del papel al código. A la izquierda, la función G y el núcleo. A la derecha, el código real de dense.punto rs. La función kuzmenko_g es literalmente G, con el cuidado de cero por logaritmo de cero igual a cero.

Y en kk_values, que suma el aporte de todos los triángulos, está la observación que simplifica: el coeficiente central, suma de espaciamientos sobre producto, es uno sobre delta menos más uno sobre delta más. Entonces, por cada ancla con altura a, se acumulan tres coeficientes en tres anclas, y al final epsilon uno es una sola suma de coeficientes por G en cada ancla. Es la misma ecuación, sin integrales.


## 30. Del papel al código: la medida

Dos fragmentos más. A la izquierda, la función quantity: un match sobre la medida. Para epsilon dos o uno devuelve la componente. Para las demás, calcula n, k y R con la óptica y devuelve la que corresponde: la reflectividad es r; la absorción es cuatro pi por número de onda por k; la transmitancia de una lámina usa el factor x de Beer y la serie geométrica de reflexiones múltiples incoherentes.

A la derecha, la estimación de epsilon infinito desde R. Si R está fuera de cero a cero coma noventa y cinco, devuelve nada. Si n cuadrado pasa de veinticinco, también nada. Solo si el extremo es una ventana transparente devuelve un valor. Y cuando devuelve nada, run_fit deja epsilon infinito en uno y el informe lo avisa. El código no se inventa un valor.


## 31. Motor denso: de malla gruesa a fina

El motor denso no ajusta de golpe con todas las anclas. Primero resuelve con una malla gruesa, de paso dos a la ele, con pocas iteraciones. Al pasar a una malla más fina que contiene a la anterior, la función epsilon dos se conserva por interpolación lineal por tramos; es la función prolong del código. En los niveles gruesos, epsilon infinito puede congelarse en su valor de partida.

El detalle delicado es el rescate de la semilla: una malla demasiado gruesa aplasta un rasgo estrecho, como un mínimo de la función de pérdida en una banda de reststrahlen. Si la semilla de Kramers–Kronig reproduce mejor los datos que la función prolongada, se restaura antes de seguir. La figura usa el epsilon dos real de R1.DAT alrededor del pico: pasen por los cinco niveles y vean cómo crece la altura del pico a medida que la malla lo resuelve.


## 32. Jobs en el servidor

Para espectros densos, con miles de puntos y cientos de anclas, el ajuste corre en un worker. El cliente crea un identificador y envía el espectro, el almacén lo guarda, el worker toma un cupo de un semáforo: por defecto un ajuste por núcleo, hasta cuatro a la vez. El cálculo, que es de CPU, corre en un hilo de bloqueo para no frenar al servidor. Al terminar se guarda el informe y el job pasa a completado.

Dos detalles de ingeniería. Progreso en vivo: la rutina escribe una malla reducida de datos y modelo y las alturas, y el cliente dibuja la reflectividad y epsilon dos mientras ajusta. Y cancelación: una bandera atómica que Levenberg–Marquardt consulta al inicio de cada iteración, de modo que cancelar es inmediato.


## 33. Lightmatter sobre R1.DAT

Todo lo anterior, sobre un espectro real: R1.DAT del tutorial de RefFIT. Malla completa con colas explícitas: cuatro mil setecientos noventa y una anclas, cinco niveles de malla, quince iteraciones con Cholesky, y unos cinco segundos en una máquina normal en modo release. El chi cuadrado es siete por diez a la menos nueve, y el error cuadrático medio de la reflectividad es uno coma dos por diez a la menos seis.

Un residuo así de pequeño es condición necesaria, no suficiente: con tantas anclas casi cualquier curva se ajusta. Qué función dieléctrica salió, y si es consistente, es lo que se discute en el Seminario III.


## 34. Pruebas automatizadas

El código no solo se corre: se prueba. El crate tiene sesenta y cuatro pruebas que pasan. Entre ellas, la comparación del núcleo con la parte principal numérica; Cholesky frente a Gauss–Jordan; la prolongación de mallas; las colas; el presupuesto de anclas; la estimación de epsilon infinito; el cierre algebraico, y la lectura de archivos con coma decimal, con BOM y la unión de varios detectores.

Y la batería de recuperación sintética: un dieléctrico conocido con dos osciladores de Lorentz y epsilon infinito de dos coma cinco. Se proyecta a cada una de las medidas y se comprueba que el motor recupera epsilon dos bajo los umbrales de la tabla. Esa es la Prueba F, que el seminario tres presenta completa. Estas pruebas no sustituyen un experimento, pero anclan lo que digo a evidencia reproducible.


## 35. Qué no hace el código

Los límites, dichos con claridad. El código no resuelve multicapas coherentes ni elipsometría anisotrópica. La luminiscencia no pasa por Kramers–Kronig: tiene su propia rama y no finge un par epsilon uno, epsilon dos. El tope de anclas y de puntos es un presupuesto numérico, no una ley física. No hay fondo de Drude explícito: la respuesta de portadores libres cae en los triángulos y, si hace falta, en la cola de conductividad. Y la física se cambia en Rust; JavaScript solo dibuja.


## 36. Hacia el Seminario III

Cierro. Hoy quedó el cómo. Al terminar, deberían poder explicar por qué epsilon uno no se ajusta por separado, qué metadatos exige un reporte, y qué módulo del código hace Kramers–Kronig, cuál proyecta la magnitud medida y cuál solo dibuja.

El tercer seminario es la defensa final: las pruebas de la A a la G, el caso R1.DAT, la comparación con los modelos de Kuzmenko y de Speqqle, y, sobre todo, qué se demostró, qué no y qué falta. Gracias. Con gusto escucho preguntas.


## 37. Apéndice: preguntas esperadas

Esta lámina es de apoyo para las preguntas; no hace falta mostrarla salvo que alguien lo pida.


## 38. Referencias

Referencias principales. Todo el desarrollo sigue los capítulos cuatro a siete de la tesis.
