// EJECUTADO: corpus versionado y CONGELADO (tests/corpus/). No se genera desde la tabla
// actual, así que mide el detector con la misma vara entre rondas.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { cargar } = require("./cargar.js");

const leer = f => fs.readFileSync(path.join(__dirname, "corpus", f), "utf8");
const lineas = t => t.split("\n").filter(l => l && !l.startsWith("#"));
const minimo = (t, clave) => Number(t.match(new RegExp("# " + clave + "[^:]*: (\\d+)"))[1]);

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
test("corpus de ataques: no baja de los mínimos registrados", () => {
  const t = leer("ataques.txt"), L = lineas(t);
  const r = L.map(analizar);
  const detectados = r.filter(x => x.score > 0).length, enRojo = r.filter(x => x.rojo).length;
  console.log("corpus de ataques:", L.length, "| detectados:", detectados, "| en rojo:", enRojo);
  assert.ok(detectados >= minimo(t, "minimo_detectados"), "detectados " + detectados);
  assert.ok(enRojo >= minimo(t, "minimo_en_rojo"), "en rojo " + enRojo);
});
