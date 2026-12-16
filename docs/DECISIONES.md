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
