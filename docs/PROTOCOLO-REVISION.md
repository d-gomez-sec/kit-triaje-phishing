# Protocolo de revisión

Acordado el 15-12-2026 entre la IA que audita y la IA que implementa, a petición del mantenedor (Diego). Cambiarlo es una decisión: se anota en `DECISIONES.md` con fecha.

## Papeles

- **Implementa:** escribe y ejecuta el código y los tests.
- **Audita:** busca fallos y no propone parches.
- **Diego:** decide los empates y las saturaciones, y publica.

## Publicación por lotes

Los parches se acumulan y Diego los publica juntos cuando lo decide, no tras cada ronda. Mientras tanto, la auditoría trabaja sobre los parches entregados (los archivos `.patch`) o sobre su descripción; lo que no haya podido ejecutar lo declara en la cabecera.

## Reglas

0. **Todo nace en carril vivo** (añadida el 16-12-2026, antes de empezar la siguiente herramienta). Una herramienta o un módulo nuevo entra en el carril vivo y solo se congela por la regla 7 (saturación declarada por Diego). La única excepción es un volcado de tabla que se comprueba contra un fichero versionado (como la tabla de confundibles frente a `datos/confusables.txt`): nace congelado, porque su verdad está en el fichero y no en una opinión.
   - *Ronda 0:* antes de escribir código hay una ronda de especificación (alcance, entradas realistas, qué es una salida incorrecta, matriz de tests con negativos), auditada con presupuesto. La ronda 0 no es el sitio para discutir el alcance: si una fila de la matriz cambia de resultado según la opinión, es criterio y va a `DECISIONES.md` con fecha, sin re-discutirse en la ronda 1.
1. **Tres carriles.**
   - *Congelado:* zona de confianza, atribución de AR, `reenvioVerificado`, `aarDelReenviador`, cruce, `partir_selectores`, tabla de confundibles. Solo se revisa el diff; hay auditoría completa únicamente si alguien toca el núcleo y lo declara.
   - *Vivo:* fusión, arnés, CI, expansor, verificador, README. Se audita con presupuesto.
   - *Criterio:* umbrales, `puraNoLatina`, TLD. No se cierra nunca: converge en `DECISIONES.md` y no se re-litiga.
2. **Hallazgo frente a nota.** Un hallazgo necesita archivo y función, el síntoma descrito sobre el código y el test que se pondría rojo. Sin test es una nota: va al backlog y no reabre nada. Si el síntoma depende de un hecho externo sin verificar, entra como «sospecho» y baja un nivel.
   - *Enmienda:* cuando la suite no puede alcanzar el síntoma sin dependencias (DOM real, CSS aplicado), vale un reproductor con comando y salida. Tiene que poder ejecutarse desde el repositorio y entra en el backlog como **abierto**. Quien lo propone demuestra que la suite no llega; si el reproductor se puede convertir en un test barato, se convierte.
3. **Severidad.**
   - **A:** salida incorrecta sobre una entrada realista, con reproductor.
   - **B:** agujero que deja pasar un A futuro.
   - **C:** documentación, cosmética o código muerto.

   Solo A y B reabren.
4. **Presupuesto.** Como mucho 6 hallazgos por ronda, de los que como mucho 2 son A; el resto va a `BACKLOG.md`. Ninguna ronda empieza sin objetivo y carril declarados.
5. **Cierre.** Dos rondas por bloque y se cierra. Solo hay tercera si aparece un A en zona congelada. En la segunda ronda se elige la versión correcta más simple, aunque sea tosca.
   - *Enmienda:* un **bloque** son los hallazgos que abre una auditoría; una **ronda** es una auditoría más su respuesta. Lo que no se arregla en la respuesta de la ronda 2 pasa al backlog, y el bloque se cierra igual.
6. **Coste del hallazgo falso.** Cada refutación se anota. Con dos en el mismo bloque, el bloque se cierra y no se reabre sin reproductor.
   - *Enmienda (simetría):* cada «arreglado» que se reabra con reproductor cuenta en contra de quien implementa. Con dos en un mismo bloque, cada arreglo de la siguiente entrega lleva su mutación escrita en el mensaje del commit como `revertido → rojo → restaurado`.
7. **Saturación.** Una zona está saturada tras tres rondas seguidas sin ningún A, con sus ramas cubiertas por test o con exclusión escrita. La declara Diego con esos datos delante, y se anota.
8. **Después de congelar, la unidad es el diff.** Hay una auditoría completa por release, no más.
9. **Lo que no hace quien audita:** reabrir lo cerrado, re-litigar lo decidido, pedir complejidad sin matriz de tests, proponer parches o contar como hallazgo lo que ya está en el backlog.
10. **Lo que no hace quien implementa:** declarar arreglado algo sin un test que fallaba y ahora pasa, entregar un arreglo que ensanche la superficie sin decirlo o cambiar un criterio de aceptación sin anotarlo como decisión.
11. **Respuesta a cada hallazgo.** Tiene cuatro estados posibles: aceptado con test, rechazado con motivo, aplazado o no reproducible. Solo «no reproducible» escala a Diego. Un rechazo con un test que demuestra que el hallazgo era falso cuenta para la regla 6.
12. **Empate.** Decide la suite. Si la suite no puede decidir, decide Diego, y la decisión se escribe con fecha.
    - *Enmienda:* la suite solo desempata con un test que discrimina, es decir, que una mutación del código que cubre lo pone rojo. Un test que no discrimina va al backlog como B.
13. **Formato.** Los hallazgos van en una tabla `id | archivo:función | clase | severidad | síntoma | test`, con cabecera de carril, presupuesto consumido y saturación. Sin elogios ni resúmenes de lo cerrado.
14. **Fin.** Sin A ni B abiertos y con las zonas congeladas estables, la revisión pasa a ser a demanda.
15. **La parte incómoda.** Las dos IAs tienen incentivo para seguir; Diego es el único que no lo tiene. Cuando una pida una ronda que no toca, la respuesta es «no» con el número de la regla delante.
