// Carga el <script> REAL de una herramienta en un entorno aislado (vm)
// con un DOM falso mínimo. Así los tests prueban el código publicado, no una copia.
//
// API QUE IMPLEMENTA EL DOM FALSO (si una herramienta usa otra cosa, el fallo
// es del arnés, no del código; amplíalo aquí):
//   document: getElementById (devuelve siempre el mismo elemento por id),
//             createElement, querySelector, querySelectorAll ([]), addEventListener (no hace nada)
//   elemento: value, textContent, innerHTML, className, style, hijos[] (lo añadido con appendChild),
//             appendChild, addEventListener (guarda el manejador en _on[tipo]), focus, scrollIntoView, classList (no-op),
//             querySelector, querySelectorAll ([]), setAttribute, removeAttribute
//   globales: alert (no-op), console, navigator.clipboard ({}), window ({}), URL, setTimeout
// app.leer("NOMBRE") devuelve una const/let de nivel superior del script.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function elemento() {
  const el = {
    value: "", textContent: "", innerHTML: "", className: "", style: {}, hijos: [],
    appendChild(h) { el.hijos.push(h); return h; },
    _on: {}, addEventListener(t, f) { el._on[t] = f; }, focus() {}, scrollIntoView() {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    querySelector() { return elemento(); }, querySelectorAll() { return []; },
    setAttribute() {}, removeAttribute() {},
  };
  return el;
}

function cargar(archivo) {
  const html = fs.readFileSync(path.join(__dirname, "..", "herramientas", archivo), "utf8");
  const codigo = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const ids = {};
  const document = {
    getElementById: id => (ids[id] ||= elemento()),
    createElement: () => elemento(),
    querySelector: () => elemento(), querySelectorAll: () => [],
    addEventListener() {},
  };
  const ctx = { document, ids, alert() {}, console, navigator: { clipboard: {} }, window: {}, URL, setTimeout };
  vm.createContext(ctx);
  vm.runInContext(codigo, ctx);
  ctx.leer = nombre => vm.runInContext(nombre, ctx);
  return ctx;
}
module.exports = { cargar };
