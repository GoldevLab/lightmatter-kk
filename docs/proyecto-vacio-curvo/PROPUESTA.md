# Proyecto 4: vacío de QED en un fondo curvo y el análisis de Kramers–Kronig

Borrador de trabajo, no es una propuesta cerrada. Teoría y cálculo numérico; no requiere laboratorio.

## 1. Pregunta

El análisis variacional de la tesis supone que la respuesta del medio cumple Kramers–Kronig (KK) en su forma estándar: $\varepsilon_1$ se obtiene de $\varepsilon_2$ con la transformada de valor principal y $n(\omega)$ es analítica en el semiplano superior.

En un fondo curvo, el vacío de QED tiene una respuesta efectiva que depende de la curvatura. Hollowood y Shore (JHEP 2008) muestran que, en ese caso, la forma estándar de KK puede fallar porque aparecen cortes en el plano complejo de $\omega$ ligados a puntos conjugados de las geodésicas nulas. Que eso signifique violar la microcausalidad es discutido en el propio artículo y lo matizan (un cálculo fuera de la capa de masas mueve el corte a la zona causalmente segura); el límite de alta frecuencia de la fase es $c$.

**Pregunta central:** si la respuesta del vacío curvo viola la forma estándar de KK, ¿qué le pasa a un análisis KK-restringido que la asume? ¿Deja una señal detectable en el residuo del ajuste, o la absorbe en la reconstrucción?

Esa pregunta es exactamente la que el método de la tesis no puede responder hoy: asume lo que aquí se quiere testear.

## 2. Punto de partida (verificado)

- **Acción efectiva de Drummond–Hathrell (1980)**, a primer orden en curvatura y en $\alpha$:
  $$\Gamma = \int\sqrt{-g}\Big[-\tfrac14 F^2 + \tfrac{1}{m^2}\big(a\,RF^2 + b\,R_{\mu\nu}F^{\mu\lambda}F^\nu{}_\lambda + c\,R_{\mu\nu\lambda\rho}F^{\mu\nu}F^{\lambda\rho} + d\,D_\mu F^{\mu\lambda}D_\nu F^\nu{}_\lambda\big)\Big]$$
  con $a=-\tfrac{\alpha}{144\pi}$, $b=\tfrac{13\alpha}{360\pi}$, $c=-\tfrac{\alpha}{360\pi}$ (fuentes: arXiv gr-qc/0302116 y gr-qc/0304059, que citan los valores). **Verificar $d$ y las convenciones de signo en el artículo original antes de usarlos.**
- **Cono de luz efectivo** (geometría óptica, baja frecuencia):
  $$k^2 - \tfrac{2b}{m^2}R_{\mu\lambda}k^\mu k^\lambda + \tfrac{8c}{m^2}R_{\mu\nu\lambda\rho}k^\mu k^\lambda a^\nu a^\rho = 0$$
  La polarización $a^\nu$ aparece explícitamente: hay birrefringencia gravitacional.
- **Límite de alta frecuencia:** el frente de onda viaja a $c$ (gr-qc/0302116; Hollowood–Shore).
- **Forma de KK que falla:** la que relaciona solo $\mathrm{Im}\,n$ con $\mathrm{Re}\,n$ (la regla de suma estándar; en Hollowood–Shore, arXiv:0707.2303, sección 6 y ec. 92, la integral de contorno recibe la contribución de las singularidades del eje imaginario, que dan el déficit $-\alpha R/(36\pi m^2)$ en el caso conformemente plano). El mecanismo es la pérdida de analiticidad en el semiplano superior, no la de la analiticidad real.

## 3. Hipótesis

- **H1.** El método de la tesis aplicado a una respuesta con cortes produce un residuo sistemático que crece con la discontinuidad, aunque la muestra sea perfecta.
- **H2.** Ese residuo puede distinguirse del ruido por su forma en $\omega$ (no es blanco).
- **H3.** Si se añade un término de discontinuidad a la base, el ajuste recupera el modelo; si no, lo absorbe en $\varepsilon_\infty$ o en picos espurios.

Cada hipótesis es falsable con un experimento numérico concreto.

## 4. Plan en tres fases

**Fase 1: reproducir la literatura (4–6 semanas).**
- Implementar el cono de Drummond–Hathrell para una métrica de prueba (onda plana conformemente plana o Schwarzschild débil).
- Reproducir la velocidad de fase a baja frecuencia y comparar con los valores publicados.
- Entregable: script en Python y tabla de control contra la literatura.

**Fase 2: respuesta sintética con y sin cortes (6–8 semanas).**
- Generar $n(\omega)$ para dos casos: uno que cumple KK estándar y otro con la discontinuidad de Hollowood–Shore en el modelo de plano de onda (hecho en el repositorio curvo-lab, módulo `hs`, para QED escalar).
- Usar la geometría del caso más simple disponible en el artículo (sección 7 de JHEP 2008/12/091) como fuente.
- Entregable: pares $(\varepsilon_1,\varepsilon_2)$ sintéticos y su forma en $\omega$.

**Fase 3: el método de la tesis contra la respuesta con cortes (6 semanas).**
- Correr el análisis KK-restringido (`spectrum_bench`, malla completa, tails) sobre los datos sintéticos.
- Medir el residuo por frecuencia, la $\chi^2$ y la diferencia en $\varepsilon_\infty$.
- Probar H1–H3: ¿qué firma deja la violación, y bajo qué condiciones desaparece?
- Entregable: un capítulo de resultados y una decisión: ¿el método detecta la violación o no?

## 5. Qué no hacemos

- No afirmamos que la naturaleza viole KK. Solo medimos qué pasa si la respuesta lo viola en un modelo.
- No calculamos QED completa en un fondo arbitrario; trabajamos con los modelos de la literatura.
- No hay medición experimental; el efecto es del orden de $\alpha\lambda_c^2/L^2$.

## 6. Riesgos

- Los coeficientes y convenciones de signo deben verificarse en el artículo original; un error de signo cambia el cono.
- Hollowood–Shore usan modelos de escalar QED en partes de su análisis. Hay que distinguir escalar de espinorial en las conclusiones.
- La discontinuidad puede ser muy pequeña en la práctica; la fase 3 puede dar un resultado nulo, y eso también sería publicable si se documenta bien.

## 7. Referencias

1. I. T. Drummond y S. J. Hathrell, *QED vacuum polarization in a background gravitational field and its effect on the velocity of photons*, Phys. Rev. D 22, 343 (1980). doi:10.1103/PhysRevD.22.343
2. *Causality and Superluminal Light*, arXiv gr-qc/0302116. Verificar autores.
3. *Quantum Gravitational Optics*, arXiv gr-qc/0304059. Verificar autores.
4. T. Hollowood y G. M. Shore, *The causal structure of QED in curved spacetime: analyticity and the refractive index*, JHEP 2008/12/091. doi:10.1088/1126-6708/2008/12/091
5. T. Hollowood y G. M. Shore, *The Refractive Index of Curved Spacetime: the Fate of Causality in QED*, Nucl. Phys. B 795 (2008) 138–171, arXiv:0707.2303.
