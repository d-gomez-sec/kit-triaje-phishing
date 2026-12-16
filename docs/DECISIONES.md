# Decisiones

Criterios vigentes. No se re-litigan (regla 1, carril de criterio; regla 9); para cambiarlos se añade una entrada nueva con fecha y motivo.

## 15-12-2026 · Umbrales del detector (estado en el parche 0031)

- **Puntuación de caracteres engañosos:** 40 el primero, +10 por cada uno más, con tope de 80 (`tests/detector.test.js`, «homógrafos: N carácter(es)…»).
- **Niveles:** sin señales → LIMPIO; < 30 → BAJO; < 60 → MEDIO; < 85 → ALTO; el resto → CRÍTICO.
- **Homógrafo:** solo cuando hay confundibles o invisibles. Una letra de otro alfabeto sin parecido latino (`paypalж.com`) es peligro por mezcla de alfabetos, no «homógrafo» (A4).
- **IDN coherente:** con `puraNoLatina` (un solo alfabeto, no latino) y sin marca imitada, el dominio es legítimo por coherencia (`почта.рф`).
- **TLD de riesgo:** la lista `TLD_RIESGO` del detector; además, `zip` y `mov` como TLD que parecen extensión.
- **Esqueleto:** el del dominio se compara con el esqueleto de cada marca, como en TR39 (A3/0025).

## 15-12-2026 · Publicación por lotes

Diego publica en GitHub cuando se han juntado varios parches, no después de cada ronda.

## 16-12-2026 · Publicación de v2.1.0 con BL-6 abierto

La regla 14 pide un backlog sin A ni B para pasar a revisión a demanda. BL-6 (el renombrado de IDs de la fusión solo lo cubre el humo con jsdom, fuera de la CI) es B y sigue abierto. Se publica igualmente y la revisión del kit pasa a demanda. El paso de CI que ejecute el humo se abre como BL-11 y tiene que estar cerrado antes de empezar la siguiente herramienta.

## 16-12-2026 · Publicación de la web: automática, con etiqueta y CI en verde (BL-5)

Diego elige la opción automática de BL-5. La web se publica desde GitHub Actions, en el trabajo `publicar` de `kit.yml`, solo al subir una etiqueta `v*` y solo si los tests de esa misma ejecución están en verde. Un push normal a `main` ejecuta los tests pero ya no publica. Hasta ahora («Deploy from a branch») cada push a `main` se publicaba al momento, con los tests en verde o en rojo.

Se descarta la opción manual (etiqueta firmada y hash en las notas de release): da más garantías sobre quién publica, pero añade pasos que hoy no compensan.
