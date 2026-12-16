# Backlog

Notas y huecos que no reabren nada (regla 2). Estado: **abierto** o **cerrado (parche)**.

| id | zona | estado | qué |
|---|---|---|---|
| BL-1 | tabla de confundibles | abierto | Con Python 3.14 los tests de la tabla se saltan en local (`unicodedata` 16 ≠ 15.1). Opción: `unicodedata2` o regenerar con la versión fijada. |
| BL-2 | analizador | abierto | Gmail no escribe `arc.chain`: leer `ARC-Seal d=` para identificar al reenviador. |
| BL-3 | analizador | abierto | Nombre visible del From que contiene un dominio distinto del real. |
| BL-4 | analizador | abierto | Reply-To de los alias de DuckDuckGo. |
| BL-5 | publicación (C3) | cerrado (parche) | Opción elegida por Diego: **automática**. Trabajo `publicar` en `kit.yml`: solo con etiquetas `v*` y `needs: build` (no publica si los tests fallan); un push a main ya no publica. Ajustes en GitHub: Pages → Source = GitHub Actions; entorno `github-pages` con una regla para las etiquetas `v*`. Comprobado el 16-12-2026: la etiqueta `v2.2.0` (kit #9) publicó la web, y desde el cambio no hay más «pages build and deployment». |
| BL-6 | fusión / arnés | cerrado (BL-11) | `tests/cargar.js` no ejerce el renombrado de IDs de la fusión (ve `entrada`, no `app2-entrada`). Reproductor en el repo: `npm install --no-save jsdom@24 && node scripts/humo_jsdom.js index.html` (sale con 1 si algo falla; con el index anterior a 0030, falla). |
| BL-7 | corpus | abierto | `detectados == enRojo == 939`: una cifra sobra, y una regresión que lleve todo a CRÍTICO pasaría. Contar también cuántos quedan por debajo de ALTO. (R2-5) |
| BL-8 | CI | abierto | El mínimo de 100 testcases no detecta que se borre un archivo con menos de 38 tests. Alternativa: mínimo por archivo. |
| BL-9 | tests | abierto | `LanzadorAcotado`: el regex del JS solo casa selectores entre comillas dobles; uno entre simples no se miraría. (R3-4) |
| BL-10 | humo | abierto | `scripts/humo_jsdom.js` exige `vg-ok` en el ejemplo real, que depende del cruce ARC: si cambia por una razón legítima, falla sin explicar por qué. Alternativa: comprobar que el análisis termina y que el veredicto no está vacío. (R3-5) |
| BL-11 | CI | cerrado (parche) | Paso de CI que ejecuta `scripts/humo_jsdom.js` con `jsdom@24.1.3` (versión exacta). Discrimina: dos mutaciones de `construir_kit.py` que Python y Node dejan en verde ponen el humo en rojo (`getElementById` del document acotado que no comprueba la raíz; lanzador que no activa el panel). Cierra BL-6. |
| BL-12 | tests | abierto | `referencias_cruzadas` compara contra el centinela «falta», así que devuelve también referencias colgantes (id inexistente), no solo cruzadas. Hoy las colgantes las cubre otro test. (R4-1) |
| BL-13 | tests | abierto | `MapaIds.handle_endtag`: un `</section>` sobrante hace `pop()` y desplaza la atribución sin avisar. Fixture con un `</section>` de más. (R4-2) |
| BL-14 | fusión / humo | abierto (sin clasificar) | Mutación que no detecta nadie (Python, Node ni humo): en `CABECERA_JS`, `__sel` deja los selectores `#id` sin traducir (`return t;`). Reproductor: cambiar la línea, `python3 construir_kit.py` y ejecutar las tres suites; todo verde. Encontrado al cerrar BL-11. |
| BL-15 | fusión / humo | abierto (sin clasificar) | Igual que BL-14, con `get body()` devolviendo `window.document.body` en vez de `__raiz`: las herramientas verían el documento entero y nadie lo detecta. Encontrado al cerrar BL-11. |
| BL-16 | tests / expansor | cerrado (parche) | Test inestable «405 a HEAD»: buscaba la bandera con `includes("405")` y el servidor de pruebas usa un puerto efímero (`listen(0)`). Si el puerto contiene «405» (158 de 28 232, el 0,56 %), otra bandera con la dirección `127.0.0.1:…405…` coincidía primero y el test fallaba sin cambiar el código. Ocurrió en la ejecución #2 (etiqueta `v2.0.0`, 15-12-2026), sobre el mismo commit que pasó en la #1. Ahora se busca por el texto completo «405 · Método no admitido». Reproducido forzando los puertos 40517, 34052 y 54050: antes rojo, ahora verde. Afectaba a BL-5: podía bloquear una publicación por azar. |
