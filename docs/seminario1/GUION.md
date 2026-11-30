# Guion del Seminario I


## 1. Portada

Buenas. Soy Golfredo Pérez Fernández, mi tutor es Juan Martín. Hoy presento el primero de tres seminarios de mi trabajo de grado.

La idea de toda la tesis cabe en una frase: cuando un espectrómetro mide cuánta luz refleja un cristal, mide un solo número por frecuencia, pero la física del material tiene dos. Hoy vamos a ver, paso a paso, de dónde salen esos dos números y qué los obliga a estar ligados.

Al final les muestro Lightmatter, el programa que escribí en Rust, analizando un espectro real, y lo uso para comprobar numéricamente lo que deduje a mano en esta presentación.


## 2. Medimos un número, necesitamos dos

Este es un espectro real: la reflectividad R en función del número de onda, de 20 a 4000 cm⁻¹. Es el archivo R1.DAT del tutorial público de RefFIT, el programa de Kuzmenko, y es el mismo que uso en el seminario tres como caso de estudio.

La curva es todo lo que midió el instrumento. Pero el material responde con una función compleja: parte real, que es cuánto se polariza en fase con el campo, y parte imaginaria, que es cuánto absorbe. Dos funciones, un solo dato por frecuencia. Ese es el problema.

Pueden pasar el mouse sobre la curva para leer valores. Todo lo que hay en esta presentación que parezca un dato, viene de la corrida real del motor.


## 3. Hoja de ruta

Esta presentación sigue el capítulo dos y tres de la tesis, y como pidieron en el departamento, la deducción va sin saltar eslabones.

Primero, de Maxwell a la función dieléctrica compleja. Segundo, de esa función a lo que sí se puede medir: n, k, absorción, conductividad, reflectividad, transmitancia. Tercero, la restricción que falta: la causalidad, que son las relaciones de Kramers–Kronig. Con eso queda cerrado el problema que resuelve Lightmatter, y lo veremos funcionando.

Los tres seminarios son: hoy los fundamentos, el segundo el método variacional y el código en Rust, y el tercero la validación y la comparación con RefFIT.


## 4. El problema inverso

Planteamiento formal. Tengo N puntos: frecuencia, valor medido y error. El valor medido puede ser reflectividad, que es el caso típico, u otra magnitud óptica.

La incógnita es la función dieléctrica compleja en la ventana. No quiero ponerle polos de Lorentz a mano, porque si el material no se parece a eso, el modelo me inventa estructura.

Lo que busco es el ε₂ causal que, pasado por Kramers–Kronig para obtener ε₁, reproduce lo medido. Φ es la suma de la discrepancia con los datos, más una penalización de suavidad y una de negatividad. Los detalles del minimizador están en el seminario dos. Hoy me concentro en la parte física: de dónde sale cada símbolo.


## 5. Objetivos de la tesis

Antes de entrar a la teoría, el objetivo general: formular e implementar un procedimiento para modelar la función dieléctrica compleja con análisis variacional restringido por Kramers–Kronig, y definir pruebas para evaluar la consistencia de los resultados. Subrayo la palabra consistencia: las pruebas no demuestran de forma universal cómo responde el material.

Los cinco objetivos específicos se reparten en los tres seminarios. Hoy cubro el primero: derivar las constantes ópticas desde Maxwell y ver cómo se conectan con epsilon. El método y las magnitudes medibles son el seminario dos; la evaluación y la comparación con RefFIT son la defensa final.


## 6. Alcance y límites

Delimito el alcance para que nadie espere más de lo que el trabajo promete. Dentro: respuesta lineal, medios no magnéticos, incidencia normal desde el vacío, muestras semi-infinitas o láminas en aire con reflexiones incoherentes, y recuperar el par epsilon uno, epsilon dos a partir de reflectividad con el formalismo de Kuzmenko.

Fuera: elipsometría anisótropa y multicapas sobre sustrato; la luminiscencia, cuya intensidad no es epsilon dos y no define un par de Kramers–Kronig; el fondo de Drude, que esta implementación no resta; y una auditoría completa de RefFIT. La comparación con RefFIT se limita a reflectividad.


## 7. Maxwell en el vacío

Empiezo en el vacío, con las cuatro ecuaciones de Maxwell en unidades gaussianas. Gauss, sin monopolos, Faraday y Ampère con corriente de desplazamiento.

Sin fuentes, tomo el rotacional de Faraday, uso la identidad del rotacional del rotacional, y con la divergencia de E nula más Ampère obtengo la ecuación de onda. Una onda plana la cumple si q vale más o menos ω sobre c. La velocidad de fase es c y el índice de refracción del vacío es uno. Ese número uno va a ser el punto de comparación cuando lleguemos al sólido.

La animación muestra E y B en fase y perpendiculares entre sí.


## 8. Del vacío al sólido: P y J

En un sólido hay átomos. Como son muchísimos y la longitud de onda es mucho mayor que la distancia entre ellos, promedio: trabajo con campos macroscópicos.

Cuando llega E pasan dos cosas. Los electrones ligados se desplazan un poco respecto al núcleo y forman dipolos: eso es la polarización P, y si cambia en el tiempo equivale a una corriente. Y los electrones libres, en metales o semiconductores dopados, se mueven: con aproximación de Ohm la corriente es σ uno por E.

En la animación, primero se ven las nubes de carga ligada oscilando y después los portadores libres derivando. Asumo que el material no es magnético, μ igual a uno.


## 9. Por qué aparece D

¿Por qué definimos D? Porque no quiero escribir por separado el campo en el vacío y el efecto de estirar dipolos. La carga ligada es menos la divergencia de P. Sustituyo en Gauss y me queda divergencia de E más cuatro pi P, igual a cuatro pi rho libre.

Ese paréntesis es D. Con D las ecuaciones de Maxwell en medios tienen la misma forma que en el vacío: el material queda escondido en D y en la corriente libre. La corriente de polarización se agrupa dentro de la derivada temporal de D. De dónde sale eso: las cargas ligadas, al desplazarse, se mueven, y carga en movimiento es corriente; con N cargas q, la corriente es N q v, y como P es N q x, esa corriente es la derivada temporal de P. Ahora en Ampère–Maxwell del vacío, con esa corriente, aparece la derivada de E más cuatro pi veces la derivada de P. Se factoriza la derivada temporal y lo que queda dentro es justo D. No es un término nuevo: es la corriente de desplazamiento del vacío más la de polarización.


## 10. Ampère con ε₁ y σ₁

En un medio lineal D es ε uno por E, con ε uno real. Eso, junto con la corriente de Ohm, me da esta forma de Ampère: cuatro pi sigma uno E, la conducción, más epsilon uno por la derivada temporal de E, la polarización.

Fíjense que los dos términos tienen papeles distintos: uno disipa energía, el otro responde en fase con el campo. Ahora mismo todo es real. En la siguiente diapositiva los voy a juntar en un solo objeto complejo.


## 11. El truco que define ε̂

Como estudio ondas de frecuencia ω, la dependencia es e a la menos i omega t, y derivar respecto al tiempo equivale a multiplicar por menos i omega. Ampère queda con cuatro pi sigma uno E menos i omega epsilon uno E.

Quiero factorizar menos i omega E. El primer término no tiene ese factor, entonces lo multiplico y divido por menos i omega, y uso que uno sobre menos i es i. Sale i por cuatro pi sigma uno sobre omega.

Factorizo, y lo que queda entre paréntesis es epsilon uno más i por cuatro pi sigma uno sobre omega. Ese número complejo es la función dieléctrica. La parte imaginaria, epsilon dos, es cuatro pi sigma uno sobre omega. Esta es la función central de toda la tesis.


## 12. ε₁ en fase, ε₂ en cuadratura

¿Qué significa físicamente la parte real y la imaginaria? Un desfase. Con campo armónico, la polarización es susceptibilidad por campo, y la susceptibilidad compleja se escribe módulo por e a la i delta. En el tiempo, P es módulo por coseno de omega t menos delta: la polarización llega tarde, con retraso delta.

La parte de P que coincide con E es epsilon uno menos uno, proporcional a coseno delta. La parte que va a noventa grados es epsilon dos, proporcional a seno delta: es la que intercambia energía de forma irreversible, la absorción.

Mueve el deslizador: con delta cero no hay absorción; a noventa grados, es máxima. Y para un medio pasivo delta está entre cero y ciento ochenta, así que epsilon dos nunca es negativa.


## 13. Tres lenguajes, una respuesta

La misma respuesta puede escribirse de tres maneras equivalentes. Con la susceptibilidad: epsilon es uno más cuatro pi chi. Con la conductividad compleja: epsilon es uno más cuatro pi i sobre omega por sigma.

Separando partes reales e imaginarias aparecen las relaciones que usaremos para reportar resultados: sigma uno es omega epsilon dos sobre cuatro pi, y sigma dos involucra epsilon infinito menos epsilon uno. No son ajustes independientes. La conductividad que reporta Lightmatter sale del par que ya ajustó.

Un cuidado que anoto en la tesis: si todo se escribe como conductividad total, no hay que sumar de nuevo una corriente inducida.


## 14. Ecuación de onda en el medio

Para ver cómo viaja la luz dentro del sólido elimino H. Tomo el rotacional de Faraday, uso la identidad del doble rotacional, y sustituyo Ampère. En el tiempo queda esta ecuación, con coeficientes epsilon uno y sigma uno. En régimen armónico, la misma física es laplaciano de E más omega cuadrado sobre c cuadrado por epsilon por E, igual a cero. Con epsilon igual a uno, recupero el vacío.

Pruebo una onda plana. Sus derivadas son menos q cuadrado, menos i omega y menos omega cuadrado. Al sustituir, q cuadrado es omega cuadrado sobre c cuadrado por epsilon. Entonces q es omega sobre c por la raíz de epsilon. Como epsilon es complejo, q es complejo: la onda se atenúa.


## 15. N̂ = n + ik

Defino el índice de refracción complejo N como c por q sobre omega. No es un invento: en el vacío q es omega sobre c, así que N vale uno; y en un medio transparente c por q sobre omega es el índice de siempre, c entre la velocidad de fase. Solo que ahora q es complejo. Escribo N como n más i k y la onda se separa sola: n dice con qué velocidad avanza la fase, c entre n, y k dice cuánto se atenúa, la amplitud cae como e a la menos omega k z sobre c. Y de q cuadrado igual a omega cuadrado sobre c cuadrado por epsilon sale la relación fundamental: N cuadrado es epsilon.

n fija la velocidad de fase: v es c sobre n. k fija cuánto se atenúa la amplitud. La animación muestra una onda que llega desde el vacío, a la izquierda, y entra al sólido, a la derecha. Muevan n y k: n acorta la longitud de onda; k hace que la envolvente decaiga. Los presets son un vidrio, un semiconductor, un absorbente y algo parecido a un metal.

La onda que se ve en el vacío es la suma de la incidente y la reflejada. Eso lo retomo cuando llegue a la reflectividad.


## 16. Despejar n y k

Desarrollo el cuadrado de n más i k e igualo partes real e imaginaria: epsilon uno es n cuadrado menos k cuadrado, epsilon dos es dos n k.

Elevo al cuadrado ambas y sumo: me da n cuadrado más k cuadrado al cuadrado, es decir, el módulo de epsilon es n cuadrado más k cuadrado. Sumando y restando con n cuadrado menos k cuadrado igual a epsilon uno, despejo n y k.

A la derecha está la geometría. Elevar al cuadrado en el plano complejo duplica el ángulo y eleva el módulo al cuadrado. Arrastren el punto azul, que es N, y vean cómo se mueve el ámbar, que es epsilon. También pueden arrastrar el ámbar y se recalcula N.


## 17. Absorción y ley de Beer

La onda plana que viaja hacia z positivo lleva el factor e a la menos omega k z sobre c. La intensidad es el cuadrado del módulo del campo, así que decae con el doble en el exponente.

La ley de Beer escribe I igual a I cero por e a la menos alfa z. Igualando, alfa es dos omega k sobre c. Con el número de onda en cm⁻¹ queda alfa igual a cuatro pi nu tilde k. Es una conversión directa desde k.

En la gráfica pueden mover la frecuencia y k. La marca ámbar es la profundidad de penetración, uno sobre alfa.


## 18. Conductividad óptica

En espectroscopía de sólidos conviene separar epsilon infinito, que resume todo lo que absorbe por encima de la ventana, y definir una conductividad efectiva solo para lo que absorbe adentro. Desarrollando el producto con i, sale que epsilon uno es epsilon infinito menos cuatro pi sigma dos sobre omega, y epsilon dos es cuatro pi sigma uno sobre omega.

Con el número de onda en cm⁻¹ y sigma en ohm⁻¹cm⁻¹ queda sigma uno igual a nu tilde por epsilon dos sobre sesenta. La curva que ven es esa fórmula aplicada a mi análisis de R1.DAT, con el programa. Su máximo, unos mil quinientos cuarenta ohm⁻¹cm⁻¹, cae en doscientos treinta y seis, justo donde epsilon dos es máxima.


## 19. Reflexión a incidencia normal

El experimento: la luz viene del vacío y golpea perpendicularmente la superficie. Hay una onda incidente, una reflejada y una transmitida. Las ecuaciones de Maxwell piden continuidad de las componentes tangenciales de E y H en la interfaz.

Con las amplitudes magnéticas asociadas, la continuidad de E da E incidente más E reflejado igual a E transmitido, y la de H da E incidente menos E reflejado igual a N por E transmitido. Despejando, sale el coeficiente de Fresnel: uno menos N sobre uno más N. Es complejo, con módulo y fase.

La reflectancia es el módulo al cuadrado, y con N igual a n más i k queda la fórmula clásica. En la animación el trazo punteado azul es lo incidente, el ámbar es lo reflejado, y en blanco la suma en el vacío: una onda parcialmente estacionaria. A la derecha, lo transmitido, en verde, con envolvente coral. Muevan n y k y lean R.


## 20. El problema de la fase

Aquí está el corazón del problema. El detector mide intensidad, no el campo complejo, así que se pierde la fase del coeficiente de reflexión. Con un solo número por frecuencia no puedo despejar dos incógnitas.

Concretamente: fijado R, la ecuación de Fresnel es una circunferencia en el plano n, k, con centro en uno más R sobre uno menos R y radio dos raíz de R sobre uno menos R. La animación recorre ese círculo y a la derecha vemos a dónde va ε: cada punto es una función dieléctrica distinta que reproduce exactamente el mismo R.

El círculo marca con un anillo blanco el punto sin absorción, k igual a cero. Para R igual a cero coma catorce, el valor del extremo alto de R1.DAT, ese punto da n de dos coma dos.

La causalidad es la condición extra que escoge un punto del círculo en cada frecuencia, y lo hace de forma consistente en todo el espectro.


## 21. La ruta clásica y la ruta variacional

Hay dos formas de cerrar el problema de la fase. La clásica aplica Kramers–Kronig sobre el logaritmo de la raíz de R, obtiene la fase, invierte Fresnel y llega a epsilon. Es correcta a incidencia normal, pero necesita R en todo el eje de frecuencias y no se generaliza fácil.

La que usa esta tesis, siguiendo a Kuzmenko, va al revés: parametriza epsilon dos con triángulos, calcula epsilon uno de forma analítica con Kramers–Kronig, obtiene n y k, proyecta la magnitud medida y ajusta las alturas. La causalidad no se verifica al final: está en cada paso.

Más adelante, en el seminario dos, desarrollo cada flecha.


## 22. ε∞ desde R: el límite transparente

Una aplicación inmediata. Si en el extremo alto no hay absorción, k tiende a cero, y la fórmula de Fresnel se invierte: n es uno más raíz de R sobre uno menos raíz de R. Epsilon infinito es aproximadamente n cuadrado.

Esta gráfica hace la cuenta con datos reales de R1.DAT: la media de los últimos veinticuatro puntos da R igual a cero coma catorce, n igual a dos coma ciento noventa y tres, epsilon infinito cuatro coma ocho cero nueve.

Es una hipótesis, y el programa lo dice: solo se usa cuando R es menor de cero coma noventa y cinco y n cuadrado no pasa de veinticinco. Si no se cumple, no se inventa nada: se deja uno y se avisa.


## 23. Transmitancia de una lámina

Si en vez de reflectividad mido transmitancia de una lámina de espesor d, aparece una serie geométrica. Defino x como e a la menos alfa d, lo que sobrevive a un paso. La primera luz transmitida lleva un factor uno menos R en cada cara y x del recorrido.

Cada rebote interno agrega dos reflexiones y dos recorridos, un factor R cuadrado x cuadrado. Sumo la serie y obtengo el cociente. Las barras muestran cómo aporta cada orden y cuánto converge; la línea ámbar es el total.

Esto supone reflexiones múltiples incoherentes. No describe interferencias Fabry–Pérot ni película sobre sustrato, y no pretendo hacerlo en esta tesis.


## 24. Procesos ópticos y la ventana

Cada rango del espectro domina un mecanismo. En el infrarrojo lejano y medio, fonones y portadores libres, que describe el modelo de Drude. En el visible y el ultravioleta cercano, transiciones entre bandas y excitones. A energías aún mayores, procesos que desde una ventana limitada se ven como un fondo constante, y por eso aparece epsilon infinito.

La banda verde es la ventana de R1.DAT: de veinte a cuatro mil números de onda. Todo lo que hay por encima no lo midió el instrumento y hay que declararlo, no se puede ignorar: el análisis lo resume en epsilon infinito y en colas suaves de epsilon dos.


## 25. El fondo de portadores libres: Drude

Para los portadores libres se usa el modelo de Drude. Un electrón con masa efectiva y amortiguamiento gamma responde al campo con una ecuación de movimiento amortiguada. Busco una solución a la misma frecuencia, la sustituyo y obtengo la amplitud. Con N electrones por unidad de volumen, la polarización y la frecuencia de plasma, sale epsilon de Drude.

Separando partes: epsilon dos crece hacia baja frecuencia, y epsilon uno es negativa por debajo del borde de plasma. En la gráfica se ve cómo epsilon uno cruza el cero.

Una aclaración importante de alcance: Kuzmenko permite restar este fondo antes de ajustar. En esta implementación no lo ofrezco: el término de Drude vale cero y los triángulos describen todo el espectro. Si el material es metálico, el aporte de baja frecuencia entra por la cola de conductividad constante.


## 26. Función de pérdida

Otra magnitud que se obtiene de epsilon sin ajustar nada más es la función de pérdida de energía: menos la parte imaginaria de uno sobre epsilon. Resalta modos longitudinales y el plasmón. Sus máximos caen donde epsilon uno cruza el cero.

La curva es la de R1.DAT con el motor. Y como un epsilon infinito demasiado bajo infla esta magnitud, vuelve a mostrar por qué hay que declarar esa hipótesis.


## 27. Causalidad

Llegamos al tercer bloque. Hasta ahora, ε₁ y ε₂ parecen dos funciones independientes. Pero hay un principio físico que las liga: la causalidad. El material no puede responder antes de que llegue el campo.


## 28. De la respuesta temporal a la frecuencia

En respuesta lineal, la polarización en el tiempo t depende de los campos presentes y pasados, ponderados por la función de respuesta χ. Con el retardo tau, la causalidad se escribe: χ de tau es cero para tau negativo. La gráfica lo muestra: antes del pulso, nada.

Para un campo armónico, la susceptibilidad es la transformada de χ sobre tau positivo. Si extiendo la frecuencia al plano complejo con una parte imaginaria positiva, aparece una exponencial decreciente y la integral converge: epsilon menos uno es analítica en el semiplano superior. Eso es todo lo que hace falta de la causalidad: analiticidad arriba.


## 29. El contorno de Cauchy

Defino F igual a epsilon menos uno. Si F tiende a cero a alta frecuencia y no hay un polo en el origen, aplico el teorema integral de Cauchy sobre un contorno en el semiplano superior: el eje real, un pequeño semicírculo que esquiva el polo en omega prima igual a omega, y un arco enorme que cierra.

La función es analítica adentro, así que la integral cerrada vale cero. El arco grande no aporta porque F decae. El semicírculo pequeño aporta la mitad del residuo, con signo, y de ahí el valor principal. Resultado: F de omega es uno sobre i pi por el valor principal de la integral de F sobre omega prima menos omega.


## 30. Kramers–Kronig paso a paso

La respuesta temporal es real, entonces F de menos omega es el conjugado de F de omega: la parte real es par y la imaginaria impar. Multiplicando la relación de Cauchy por i y separando partes, obtengo dos integrales sobre todo el eje.

Usando la paridad, agrupo las contribuciones de omega prima positivo y negativo; los denominadores se combinan en dos omega prima sobre omega prima cuadrado menos omega cuadrado. Y la integral queda de cero a infinito. Así salen las dos relaciones de Kramers–Kronig de frecuencia positiva.

La segunda trae, si hay conductividad continua, un término de baja frecuencia. En la práctica del análisis variacional uso la primera para construir epsilon uno a partir del modelo de epsilon dos. La segunda es una forma de comprobar.


## 31. KK con triángulos, en vivo

Esta es la pieza central. Dibujé epsilon dos como una suma de triángulos, las líneas punteadas; las alturas son las incógnitas que ajusta Lightmatter. Arrastren los puntos ámbar.

Abajo a la izquierda está epsilon uno. Nadie la dibuja: sale de aplicar la integral de Kramers–Kronig a los triángulos, con una fórmula cerrada para cada tramo lineal. Cada vez que muevo un triángulo, epsilon uno cambia de forma dispersiva en toda la ventana. A la derecha: la reflectividad que mediría el detector, y n y k.

Con el deslizador de epsilon infinito pueden ver que sube epsilon uno completo, rígidamente. Esa es la hipótesis sobre lo que no se mide.

Esto no es un ejemplo de juguete: es el mismo esquema que usa el motor, con el eje en unidades arbitrarias y fuera de la ventana el ε₂ vale cero. Si lo aplico a datos reales, el programa busca las alturas que hacen que R coincida con el espectro medido.


## 32. Lo no medido: ε∞ y las colas

En la práctica la integral no puede ir de cero a infinito: solo tengo datos entre omega mínimo y máximo. Lo que está por encima lo resumo en epsilon infinito, más colas para lo que queda fuera.

Qué hago con epsilon infinito depende de la magnitud. Si mido R y no lo doy, lo estimo del extremo alto cuando es transparente; si no se puede, lo dejo en uno y lo digo. Si mido n o epsilon uno, se ajusta. Si mido k, alfa o transmitancia, esa magnitud no lo fija y queda en uno. Si el usuario lo escribe, se respeta.

Fuera de la ventana, epsilon dos tampoco queda fijada. Uso colas suaves o cero, según el caso, y esa decisión puede cambiar epsilon uno dentro del rango. Por eso en el reporte de cada corrida queda escrita la elección.


## 33. Pasividad

Una última restricción física: pasividad. Un medio pasivo solo absorbe energía, entonces epsilon dos es mayor o igual a cero. Si el ajuste produjera epsilon dos negativa, estaría describiendo ganancia, que no es física en un material en equilibrio.

En el ajuste evito que baje de cero. Es una regularización física, no un dato. Y quiero ser honesto con el alcance: las pruebas que defino en la tesis mostrarán consistencia con las hipótesis del modelo, pero no son una demostración universal de lo que el material hace fuera de la ventana.


## 34. Entra Lightmatter

Todo lo anterior se puede resumir en un procedimiento. Lightmatter es el programa que escribí en Rust. No es un ajustador de osciladores: es el análisis variacional de Kuzmenko, con la restricción de Kramers–Kronig en cada paso. En esta presentación no hay números inventados: los resultados que siguen salen de ejecutarlo sobre un archivo real.


## 35. El flujo de Lightmatter

Este es el flujo completo, que explico en detalle en el seminario dos. Entra un archivo de datos con frecuencia, valor medido y, si hay, el error. Se construye una malla de anclas entre los datos y epsilon dos se escribe como suma de triángulos. Con la fórmula cerrada de Kramers–Kronig se obtiene epsilon uno. De epsilon se obtiene N, y de N la magnitud que se midió. Esa magnitud se compara con los datos en chi cuadrado, más las penalizaciones.

El lazo punteado es Levenberg–Marquardt: cambia las alturas de los triángulos hasta que Φ ya no baja. Lo importante: ninguna iteración sale de la causalidad. La salida es una función dieléctrica completa en la ventana, y de ahí se leen todas las magnitudes que vimos hoy.


## 36. Lightmatter sobre R1.DAT: el ajuste

Corrí Lightmatter sobre R1.DAT con malla completa y colas explícitas. Se resuelve con cuatro mil setecientas noventa y una anclas interiores, quince iteraciones, y llega a un RMS de uno coma dos por diez a la menos seis.

En la gráfica la reflectividad medida es la línea ancha gris y el modelo es la verde encima: no se distinguen. Abajo está el residuo amplificado por cien mil: nunca pasa de cinco por diez a la menos cinco.

Una advertencia: un residuo pequeño es condición necesaria, no suficiente. Un modelo con muchos grados de libertad ajusta bien casi cualquier cosa; por eso lo que sigue importa más: ¿qué función dieléctrica salió, y es consistente?


## 37. Lightmatter sobre R1.DAT: ε̂ y n, k

De esa única curva de reflectividad sale esta función dieléctrica. A la izquierda, epsilon uno y epsilon dos. Epsilon dos tiene su máximo en doscientos treinta y seis coma cinco números de onda, con valor de trescientos noventa y uno. Epsilon uno baja hasta menos ciento cuarenta y cuatro, y eso es lo que hace que la reflectividad sea alta en esa banda. A la derecha, n y k.

Los dos paneles son las mismas funciones vistas de otra forma: n y k salen de epsilon con las fórmulas del principio. Pasen el mouse por las gráficas.


## 38. Auditoría de la tesis con el motor

Quiero cerrar la parte numérica usando el programa contra mi propia tesis. Escribí un script aparte, independiente del código en Rust, que lee el volcado de la corrida sobre R1.DAT y comprueba las fórmulas que deduje hoy.

Primero, que epsilon uno sea n cuadrado menos k cuadrado y epsilon dos sea dos n k, con n y k despejados con mis fórmulas: coincide a diez a la menos catorce. Segundo, que la reflectividad de Fresnel calculada a partir de n y k sea la que reporta el motor: coincide a diez a la menos dieciséis.

Tercero, el más exigente: recalculé epsilon uno desde cero, con la integral de Kramers–Kronig hecha en forma cerrada sobre el epsilon dos lineal a trozos del motor, más sus colas, y la comparé con epsilon uno del motor. La diferencia es casi constante, de unos cinco por diez a la menos cinco, y es el redondeo del epsilon infinito que imprime el programa; la dispersión alrededor de ese desplazamiento es del orden de diez a la menos seis. Cuarto, el RMS del ajuste.

Con honestidad: esto es consistencia interna, no una prueba de que el material sea así fuera de la ventana. Eso se discute en el seminario tres.


## 39. Lo que debe quedar

Si algo deben llevarse, son estas tres respuestas. Qué se gana con la función dieléctrica: una función de la que salen todas las magnitudes, con las mismas hipótesis. Por qué ajustar epsilon uno y epsilon dos por separado puede violar causalidad: porque no son independientes, una fija a la otra. Y qué hipótesis entran al estimar epsilon infinito: que no hay absorción en el extremo alto, con límites explícitos; si no se cumple, se declara.


## 40. Hacia el Seminario II

Hoy quedó planteado el qué. En el seminario dos explico el cómo: la base de triángulos, la forma cerrada de epsilon uno, el algoritmo de Levenberg–Marquardt con mallas de gruesa a fina, cómo entra cada magnitud medida en la función que se minimiza, y cómo está construido el motor en Rust.

El seminario tres es la defensa: recuperar un epsilon conocido sintéticamente, el caso de estudio completo, la comparación con RefFIT y, sobre todo, qué se demostró y qué queda fuera del alcance. Gracias; con gusto escucho preguntas.


## 41. Apéndice: preguntas esperadas

Esta lámina es de apoyo para las preguntas. No hace falta mostrarla salvo que alguien lo pida.


## 42. Referencias

Referencias principales. Todo el desarrollo sigue los capítulos dos y tres de la tesis.
