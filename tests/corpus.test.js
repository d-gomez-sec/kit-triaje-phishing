// EJECUTADO: corpus versionado y CONGELADO (tests/corpus/). No se genera desde la tabla
// actual, así que mide el detector con la misma vara entre rondas.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { cargar } = require("./cargar.js");

const leer = f => fs.readFileSync(path.join(__dirname, "corpus", f), "utf8");
const lineas = t => t.split("\n").filter(l => l && !l.startsWith("#"));
// Valores ESPERADOS, fijados aquí y comparados por igualdad (B1): bajar una cifra o
// subirla exige cambiar este archivo a la vista, con su motivo en el commit.
//   939 / 629 → corpus congelado (60d7bab)
//   939 / 935 → los confundibles cuentan si la etiqueta imita una marca (A3)
//   939 / 939 → esqueleto contra esqueleto de la marca, como en TR39 (ıcloud y 3 más)
const ESPERADO = { detectados: 939, enRojo: 939 };

const app = cargar("detector-homografos-v4.html");
function analizar(u) {
  app.ids.entrada = { value: u };
  app.analizar();
  return { score: Number(app.ids.scoreNum.textContent), rojo: app.ids.veredicto.className.includes("peligro") };
}

test("corpus legítimo: todos LIMPIOS (puntuación 0)", () => {
  const malos = lineas(leer("legitimos.txt")).filter(u => analizar(u).score !== 0);
  assert.deepEqual(malos, []);
});
test("corpus de ataques: detectados y en rojo, exactamente los esperados", () => {
  const L = lineas(leer("ataques.txt"));
  const r = L.map(analizar);
  const detectados = r.filter(x => x.score > 0).length, enRojo = r.filter(x => x.rojo).length;
  console.log("corpus de ataques:", L.length, "| detectados:", detectados, "| en rojo:", enRojo);
  assert.deepEqual({ detectados, enRojo }, ESPERADO);
});
