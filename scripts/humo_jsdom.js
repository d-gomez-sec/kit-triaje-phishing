// Prueba de humo del kit FUNDIDO (index.html) en un DOM real.
// No forma parte de la suite ni de la CI (el proyecto no tiene dependencias).
// Cubre lo que el arnés de tests no ve: el renombrado de IDs de la fusión (0030),
// el document acotado y el lanzador, ejecutando el JavaScript de verdad.
//
// Uso, desde la raíz del repo:
//   npm install --no-save jsdom@24      (crea node_modules/, que git ignora)
//   node scripts/humo_jsdom.js index.html
// Sale con código 1 si algo no cuadra.
const { JSDOM, VirtualConsole } = require("jsdom");
const fs = require("fs");

const errores = [];
const vc = new VirtualConsole();
vc.on("jsdomError", e => errores.push(e.message));
const dom = new JSDOM(fs.readFileSync(process.argv[2] || "index.html", "utf8"),
  { runScripts: "dangerously", virtualConsole: vc, pretendToBeVisual: true });
const d = dom.window.document;
const clic = el => el && el.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
const enApp = (n, id) => d.getElementById("app" + n + "-" + id);
const fallos = [];
const comprueba = (ok, que) => { console.log((ok ? "ok    " : "FALLO ") + que); if (!ok) fallos.push(que); };

const ids = [...d.querySelectorAll("[id]")].map(e => e.id);
comprueba(ids.every((x, i) => ids.indexOf(x) === i), "sin IDs repetidos");
const cruzadas = [...d.querySelectorAll(".pane label[for]")]
  .filter(l => { const t = d.getElementById(l.htmlFor); return !t || t.closest(".pane") !== l.closest(".pane"); });
comprueba(cruzadas.length === 0, "cada label for apunta a su herramienta");

for (const b of d.querySelectorAll("#menu .menu-tarjeta")) {
  clic(b);
  comprueba(d.getElementById(b.dataset.ir).className === "pane activo", "el menú abre " + b.dataset.ir);
  clic(d.getElementById("volver"));
}

// Orden de APPS: 0 analizador, 1 expansor, 2 detector, 3 verificador.
clic(enApp(0, "btnEjemplo")); clic(enApp(0, "btnAnalizar"));
comprueba(/vg-ok/.test(enApp(0, "veredictoGlobal").className), "analizador: ejemplo real → verde");
clic(enApp(1, "btnEjemplo")); clic(enApp(1, "btnAnalizar"));
comprueba(/Destino real/.test(enApp(1, "banderas").textContent), "expansor: ejemplo → destino real");
enApp(2, "entrada").value = "https://pаypal.com/login";      // а cirílica
clic(enApp(2, "btnAnalizar"));
comprueba(/Ataque homógrafo/.test(enApp(2, "veredicto").textContent), "detector: pаypal → homógrafo");
clic(d.querySelector('#app3 [data-ej="exe-fake"]'));
comprueba(/v-mal/.test(enApp(3, "veredicto").className), "verificador: factura.pdf trucado → rojo");

// jsdom no implementa el desplazamiento: esos errores no son del kit.
const reales = errores.filter(e => !/scrollTo|scrollIntoView/.test(e));
comprueba(reales.length === 0, "sin errores de JavaScript" + (reales.length ? ": " + reales.join(" | ") : ""));
process.exit(fallos.length ? 1 : 0);
