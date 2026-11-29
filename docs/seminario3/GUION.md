# Guion del Seminario III


## 1. Portada

Buenas. Soy Golfredo Pérez Fernández, mi tutor es Juan Martín, y este es el tercer y último seminario de mi trabajo de grado: la defensa.

En el primero planteé el problema y por qué la causalidad lo hace tratable. En el segundo mostré el método y cómo está hecho en Rust. Hoy toca lo que más importa a un jurado: cuánto se puede creer el resultado. Voy a enseñar qué se probó, contra qué se comparó, qué coincide, qué no coincide y por qué, y dónde terminan mis afirmaciones.


## 2. La pregunta

El problema, en una frase. Se mide una sola magnitud, como la reflectividad, y se quiere la función dieléctrica compleja, con su parte real y su parte imaginaria. Con la reflectividad sola falta la fase. Y fuera de la ventana que se midió hay que decir algo, aunque sea declarar que no se sabe.

La tesis construye una función dieléctrica causal, sin decidir cuántos osciladores tiene el material. La pregunta de hoy es la pregunta de cualquier medida: ¿se puede confiar en lo que sale? A la derecha está el espectro con el que voy a trabajar casi todo el seminario: R1.DAT, el archivo público del tutorial de RefFIT.


## 3. Hoja de ruta

La defensa tiene tres bloques. Primero, las pruebas: qué significa validar y qué comprueba cada una de las pruebas de la A a la F, incluida la sensibilidad al índice de fondo, a la suavidad y al ruido. Segundo, el caso real R1.DAT, con sus controles y números. Y tercero, la comparación con los modelos de Kuzmenko, que es la prueba G. Ahí es donde voy a ser más cuidadoso, porque es donde hay una diferencia que no esconderé: la altura de los picos.

Al final cierro con lo que demuestra el trabajo, lo que no demuestra, y qué falta.


## 4. El método en una lámina

Recordatorio de los dos seminarios anteriores en una sola lámina. Entra una medida, con el índice de fondo y las colas declarados. Se modela la parte imaginaria como suma de triángulos, y la parte real sale por Kramers–Kronig en forma cerrada. Levenberg–Marquardt ajusta las alturas hasta que el residuo es del tamaño del ruido. Y sale la función dieléctrica con todas sus magnitudes derivadas y un informe de los controles usados.

Todo esto es el método. La pregunta de hoy es la de abajo: qué tan fiable es lo que sale. Para eso hay siete pruebas, de la A a la G.


## 5. Validar

Empiezo por la palabra validar.


## 6. Cuatro preguntas

Con tantas anclas casi cualquier curva se ajusta, así que un chi cuadrado pequeño es una condición necesaria, no suficiente. Validar significa hacer seis preguntas distintas. Si es coherente por dentro. Si reproduce lo medido. Si es de verdad causal. Cuánto depende de lo que yo supuse. Si recupera una verdad conocida. Y si coincide con una referencia independiente.

Cada una tiene su prueba, y cada una detecta un tipo de error distinto. Las veo una por una, rápido, y me detengo en las que cambian lo que uno puede afirmar.


## 7. Pruebas A, B y C

Las tres primeras pruebas no necesitan ninguna referencia externa. La A comprueba que lo que el programa reporta cierra algebraicamente: epsilon uno igual a n cuadrado menos k cuadrado, epsilon dos igual a dos n k. El error es del orden de diez a la menos trece: doble precisión. Si fallara, sería un error de código, no de física.

La B compara el modelo con lo medido. En R1.DAT el chi cuadrado es siete por diez a la menos nueve y el residuo típico de la reflectividad es de un millonésimo. La C calcula epsilon uno otra vez desde la epsilon dos reportada, con una integral numérica de valor principal que no usa mi fórmula cerrada. La diferencia máxima es dos por diez a la menos diez sobre un rango de trescientos sesenta, y el epsilon infinito implícito coincide con el del informe. Esto prueba que el código hace lo que dice. No prueba aún que lo que dice sea la respuesta correcta; para eso están las siguientes.


## 8. Prueba D: sensibilidad a ε∞

Prueba D: sensibilidad al índice de fondo, epsilon infinito. Se rehace el ajuste de R1.DAT imponiendo distintos valores. Cada punto es una corrida completa con la reflectividad ajustada. Entre cuatro y cinco, la altura del pico cambia de trescientos sesenta y nueve a trescientos noventa y siete, y la reflectividad sigue ajustada con un error de millonésimas.

Pero a partir de cinco y medio algo se rompe: el pico sube a quinientos veinticinco y quinientos sesenta y nueve, y el error de la reflectividad salta de diez a la menos seis a diez a la menos dos. Es decir, para subir el pico tengo que dejar de ajustar los datos. Guardo esta figura porque vuelve en un minuto, cuando hablemos de las alturas frente a Kuzmenko.

La regla práctica que sale de aquí: con solo reflectividad, epsilon infinito se toma del extremo transparente y no se ajusta, y si no hay extremo transparente se declara que es una hipótesis.


## 9. Prueba E: suavidad

Prueba E: regularización. Se barre la penalización de suavidad desde cero hasta uno. Con valores bajos no pasa nada; con valores altos, la rugosidad de epsilon dos baja, como se espera, pero el pico se aplana de trescientos noventa y uno coma cinco hasta ciento veintidós, y el error de la reflectividad sube cuatro órdenes de magnitud.

La lectura es que en un espectro limpio, como R1.DAT, no hace falta suavizar. La suavidad es un control para espectros ruidosos o submuestreados. Y esta figura enseña algo que se repetirá: la altura de un pico es la cantidad más sensible a cualquier decisión de regularización.


## 10. Prueba F: recuperación sintética

Prueba F. Se parte de una función dieléctrica que yo conozco, un fondo de dos coma cinco y dos osciladores, se calcula la magnitud que se mediría, y se pide al método que la recupere. Se hace con cinco magnitudes distintas: reflectividad, absorción, extinción, transmitancia y índice de refracción. En todas se cumple el criterio que se fijó de antemano: son las pruebas automáticas del crate.

Hay que ser precisos sobre lo que esto demuestra. Demuestra que, cuando el generador es conocido, el método recupera la respuesta. No demuestra que un espectro experimental tenga solución única. Esa diferencia es la que la prueba G intenta acercar a la realidad, con modelos que no son míos.


## 11. R1.DAT

Paso al caso real. R1.DAT es un archivo público del tutorial de RefFIT. Lo elegí por eso: cualquiera puede repetir la corrida.


## 12. R1.DAT: controles y resultado

La corrida de R1.DAT con todos sus controles declarados: malla completa, colas suaves pedidas de forma explícita, sin suavidad, y epsilon infinito estimado desde el extremo transparente de la reflectividad, cuatro coma ochocientos nueve. Cuatro mil setecientos noventa y una anclas, cinco niveles de malla, quince iteraciones, unos cinco segundos.

A la derecha, la función dieléctrica resultante. El pico dominante de epsilon dos está cerca de doscientos treinta y siete números de onda, que es la banda de reststrahlen. Ninguna ancla quedó negativa. Estos números están en la tesis y se repiten con el comando de la última diapositiva.


## 13. Frente a Kuzmenko

Llegamos a la prueba G, la más exigente: compararse con algo que yo no escribí.


## 14. Qué se compara y qué no

Antes de mostrar resultados, quiero decir con precisión qué se compara y qué no, porque es fácil exagerar. Tengo dos referencias de Kuzmenko y su programa. La primera es Model3, un modelo guardado de un Drude más dos Lorentz con el que se describió R1.DAT. La segunda es una sesión de Speqqle con tres fonones, para una muestra de titanato de estroncio medida con tres detectores.

Lo que no tengo es la salida triangular de RefFIT, es decir, correr su macro de Kramers–Kronig sobre R1.DAT. Eso queda como trabajo pendiente y lo digo en las conclusiones.

Por tanto, lo que comparo es mi malla triangular contra un modelo de osciladores. Es una comparación de consistencia. No es la misma representación, y por eso no espero igualdad punto a punto; espero que coincidan las frecuencias y las estructuras.


## 15. R1.DAT frente a Model3

Aquí están las dos curvas sobre el mismo espectro. En verde, mi resultado con triángulos. En ámbar punteado, el modelo de osciladores de Kuzmenko. Se puede cambiar entre epsilon dos, epsilon uno y la función de pérdida.

Las estructuras están en el mismo lugar: la banda principal y el hombro alto. Dos cosas llaman la atención. Una, que coinciden las frecuencias. Otra, que el pico principal de epsilon dos tiene alturas distintas: trescientos noventa y uno frente a quinientos cincuenta y nueve. De esa diferencia hablo enseguida, con experimentos.


## 16. R1.DAT: frecuencias

Las cantidades que no dependen de la altura de los picos coinciden muy bien. Los cuatro cruces por cero de epsilon uno difieren entre cero coma seis y uno coma nueve números de onda. Los dos picos de la función de pérdida difieren en menos de uno. Por encima de setecientos, epsilon uno coincide dentro de un uno por ciento.

Eso es una evidencia fuerte de consistencia de las frecuencias: las dos representaciones distintas, con triángulos y con osciladores, ponen las resonancias en el mismo sitio. En la banda de ciento cincuenta a setecientos, la diferencia relativa es de treinta y siete por ciento, y es toda la altura del pico principal. Voy a ello.


## 17. SrTiO3 frente a Speqqle

El segundo caso es una muestra de titanato de estroncio, medida con tres detectores que cubren distintas bandas. Primero hay que unir los tres espectros: los cortes están en ochenta y dos coma siete y seiscientos cuarenta y dos números de onda, y los factores de escala son cero coma cinco por ciento y tres coma tres por ciento. Es un procedimiento que se documenta en el repositorio.

En escala logarítmica se ven los tres fonones en el mismo lugar. De nuevo, las frecuencias coinciden y las alturas de los picos más estrechos no.


## 18. SrTiO3: números

En números. Las frecuencias TO, que son los máximos de epsilon dos, coinciden con la referencia dentro de un número de onda: cero coma cero seis, menos cero coma doce, y uno coma trece. Las frecuencias LO, que son los picos de la función de pérdida, difieren entre cinco y doce números de onda.

Es una diferencia mayor, y la explicación honesta es que los LO dependen de dónde exactamente epsilon uno cruza cero, que depende de la unión de los tres detectores y del índice de fondo, que en mi ajuste sale cinco coma sesenta y cinco y en la sesión de Speqqle cinco coma treinta y uno. No lo escondo: en LO la coincidencia es peor que en TO.


## 19. La pregunta de las alturas

Esta es la pregunta incómoda, y la voy a tratar como una pregunta científica. Mi pico principal de epsilon dos mide trescientos noventa y uno. El del modelo de Kuzmenko, quinientos cincuenta y nueve. Una diferencia de casi treinta por ciento. ¿Está mal mi análisis? Veamos qué dicen los datos.


## 20. El modelo de Kuzmenko no ajusta R

Primera pista. Hago algo muy simple: pongo la reflectividad medida y calculo qué reflectividad daría el modelo de Kuzmenko. El mío cae sobre los datos con un error de un millonésimo. Model3 tiene un error de ocho milésimas en todo el espectro, y entre doscientos veinticinco y doscientos cincuenta y cinco se separa por encima de los datos con una diferencia cuadrática media de tres centésimas y un máximo de casi cinco. El ruido de los datos es del orden de dos por diez a la menos cinco.

Esto no dice que Model3 sea malo: es un modelo de pocos parámetros que describe el espectro entero, y es natural que no ajuste a la perfección un pico de reststrahlen tan agudo. Pero sí dice que la altura de epsilon dos de Model3 no está determinada por esos datos con la precisión que yo obtengo. Con el botón de epsilon dos se ve cómo esa diferencia se traduce en altura.


## 21. Hipótesis probadas

Pruebo cinco hipótesis. Primera: que me equivoqué con epsilon infinito. Si le impongo el de Kuzmenko, cuatro coma novecientos noventa y tres, el pico sube solo a trescientos noventa y siete. Segunda: forzar un epsilon infinito alto sí sube el pico, a quinientos veinticinco o quinientos sesenta y nueve, pero entonces la reflectividad deja de ajustarse. Tercera: la malla; con una malla de la mitad, el pico es trescientos noventa y dos coma siete. Cuarta: la regularización solo baja el pico. Y quinta: un sesgo del método.

La quinta es la decisiva. Tomo el propio Model3, calculo la reflectividad que predice, se la doy a mi método sin decirle nada más, y veo qué recupera. Esto es lo que sigue.


## 22. Recuperación de Model3

La prueba decisiva. Calculo la reflectividad exacta que daría el modelo de Kuzmenko, sin ruido, se la doy a mi método sin ninguna otra información, y comparo lo que recupera con el modelo. La diferencia relativa es uno coma tres por ciento en epsilon uno y en epsilon dos. El pico principal sale de quinientos cincuenta y cuatro coma cinco, frente a quinientos cincuenta y nueve coma uno. El mínimo de epsilon uno sale menos doscientos sesenta y seis coma ocho, frente a menos doscientos sesenta y ocho coma seis.

Conclusión: mi método no tiene un sesgo que aplane los picos. Con la reflectividad que corresponde al modelo de Kuzmenko, recupero su altura. Por tanto la diferencia de altura en R1.DAT viene de que los datos reales y el modelo de Kuzmenko no coinciden en ese rango, no de un error del método.


## 23. Altura frente a ruido

Ahora el ruido. Repito la recuperación del modelo de Kuzmenko, pero añado ruido gaussiano a la reflectividad, con seis réplicas por cada nivel. Con diez a la menos tres, el pico es quinientos cincuenta y siete más o menos seis. Con tres por diez a la menos tres, quinientos sesenta y nueve más o menos dieciséis. Y con ocho por diez a la menos tres, que es el orden de la discrepancia de Model3 con los datos, seiscientos setenta y cuatro más o menos treinta y cuatro.

Es decir, la altura de un pico de reststrahlen es la cantidad más frágil: un cambio de apenas un por ciento en la reflectividad cerca de un máximo cercano a uno produce cambios de decenas por ciento en epsilon dos. La diferencia de altura de treinta por ciento entre Lightmatter y Model3 es perfectamente compatible con un desajuste de ese orden en la reflectividad.


## 24. Recuperación del modelo de Speqqle

El mismo ejercicio con el titanato de estroncio. Calculo la reflectividad desde el modelo de Speqqle en las frecuencias de los datos unidos y la recupero. La diferencia es cero coma siete por ciento en epsilon uno, y cero coma nueve por ciento en epsilon dos. El fonón principal sale en dos mil novecientos setenta y tres, frente a dos mil novecientos sesenta y ocho.

Por tanto, las alturas de los datos reales, dos mil ciento cincuenta y nueve, ciento setenta y dos y sesenta y ocho, frente a los del modelo, difieren porque los datos reales no son exactamente el modelo, y no porque el método pierda alturas. Se ve también en escala logarítmica que, donde epsilon dos es mucho menor que uno, lejos de los fonones, la recuperación pierde precisión relativa; es un límite que declaro. Debo decir también que esta prueba no arbitra cuál de las dos representaciones es más fiel a la física de la muestra: solo arbitra que mi método no es el culpable.


## 25. Lo que coincide y lo que no

Resumo la prueba G en tres columnas. Lo que coincide: las frecuencias, los cruces por cero, los picos de pérdida, el índice real por encima de setecientos, los modos transversales del titanato de estroncio, y la recuperación de ambos modelos con errores de uno coma tres y cero coma siete por ciento.

Lo que difiere: la altura del pico principal de R1.DAT, las alturas de los fonones del titanato, los modos longitudinales entre cinco y doce números de onda, y el índice de fondo.

Y por qué: el modelo de Kuzmenko no ajusta la reflectividad tan bien como mi representación, la altura es lo más sensible al ruido y al índice de fondo, y el método recupera los dos modelos desde su propia reflectividad. Falta lo que más zanjaría la duda, que es la salida triangular de RefFIT sobre el mismo archivo, y lo dejo como trabajo pendiente.


## 26. Lo que demuestra el trabajo

Qué demuestra el trabajo. Uno: que un análisis variacional de Kramers–Kronig con base triangular se puede implementar completo, con el núcleo en forma cerrada y Levenberg–Marquardt, en Rust. Dos: que el resultado es causal por construcción, cierra algebraicamente y reproduce un espectro real al nivel del ruido. Tres: que recupera una verdad conocida, con errores de uno coma tres y cero coma siete por ciento. Cuatro: que coincide con las referencias de Kuzmenko en las frecuencias, y que las diferencias de altura se explican con experimentos. Cinco: que todo es reproducible.


## 27. Lo que no afirma

Esto es igual de importante. Lo que no afirma esta tesis. No afirma unicidad: con una sola reflectividad el inverso depende de epsilon infinito, de las colas y de la malla, y esas hipótesis se declaran, no se eliminan. No afirma alturas absolutas de picos agudos: afirma frecuencias. No afirma igualdad con RefFIT, porque no comparé su salida triangular. No afirma incertidumbre sistemática: la incertidumbre que calculo es condicional al modelo. Y no resuelve multicapas coherentes, elipsometría anisotrópica ni luminiscencia.


## 28. Aportes

Qué queda en la mano. Un núcleo en Rust con todo el análisis y sesenta y cuatro pruebas automáticas. Una aplicación con servidor y cliente web, que usa el mismo motor en el navegador. Una memoria de ciento quince páginas, una parte por seminario. Y un procedimiento de comparación, un script que repite la comparación con Kuzmenko y Speqqle, con la unión de detectores y la recuperación.


## 29. Trabajo futuro

Lo que sigue. Primero, cerrar el criterio abierto de la prueba G: correr la macro de Kramers–Kronig de RefFIT sobre R1.DAT y comparar con la salida triangular. Segundo, automatizar la prueba F y un exportador hacia RefFIT. Tercero, barras de error que propaguen epsilon infinito y las colas. Y cuarto, combinar medidas, reflectividad con transmitancia o con elipsometría, para acotar el índice de fondo sin tener que suponerlo.


## 30. Reproducir

Todo lo que he mostrado se puede repetir. La corrida de R1.DAT es una línea con el ejemplo spectrum_bench. La comparación completa con Kuzmenko y Speqqle es un script de Python que reconstruye las figuras y los números del capítulo trece. Y las pruebas automáticas son cargo test, con sesenta y cuatro pruebas.


## 31. Cierre

Cierro con la idea central. El producto científico de esta tesis no es el nombre de un programa. Es una función dieléctrica causal dentro del modelo, que se puede reproducir con los mismos datos y los mismos controles, contrastada con la herramienta de referencia de Kuzmenko, y honesta sobre lo que la medida permite conocer y lo que no.

Agradezco al tutor Juan Martín, a la Universidad de los Andes, y al jurado. Quedo atento a sus preguntas.


## 32. Apéndice: preguntas

Preguntas que pueden surgir. Por qué el pico no vale quinientos cincuenta y nueve. Por qué no usar un modelo de osciladores. Qué falta para zanjar con RefFIT. Si se puede confiar en epsilon infinito. Por qué el modo longitudinal difiere más que el transversal. Y qué pasa con otras magnitudes. Las respuestas cortas están en la lámina.


## 33. Referencias

Referencias principales. Los datos de R1.DAT, el modelo Model3 y la sesión de Speqqle están en el repositorio, con la procedencia documentada.
