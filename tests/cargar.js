// Carga el <script> REAL de una herramienta en un entorno aislado (vm)
// con un DOM falso mínimo. Así los tests prueban el código publicado, no una copia.
//
// API QUE IMPLEMENTA EL DOM FALSO (si una herramienta usa otra cosa, el fallo
// es del arnés, no del código; amplíalo aquí):
//   document: getElementById (devuelve siempre el mismo elemento por id),
//             createElement, querySelector, querySelectorAll ([]), addEventListener (no hace nada)
//   elemento: value, textContent, className, style, hijos[] (lo añadido con appendChild),
//             innerHTML (al asignarlo se vacía hijos[], como en un navegador),
//             appendChild, addEventListener (guarda el manejador en _on[tipo]), focus, scrollIntoView,
//             classList (add/remove/toggle/contains sobre className, de verdad),
//             querySelector (NO busca: devuelve un elemento nuevo), querySelectorAll ([]),
//             setAttribute, removeAttribute (no-op)
// NO implementa: el parseo de HTML ni las entidades (innerHTML es una cadena tal cual),
//                el renderizado, click(), FileReader. Lo que dependa de eso no está cubierto.
//   globales: alert (no-op), console, navigator.clipboard ({}), window ({}), URL, setTimeout
// app.leer("NOMBRE") devuelve una const/let de nivel superior del script.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function elemento() {
  let html = "";
  const clases = () => el.className.split(/\s+/).filter(Boolean);
  const el = {
    value: "", textContent: "", className: "", style: {}, hijos: [],
    // Como en un navegador, asignar innerHTML sustituye a los hijos añadidos antes.
    get innerHTML() { return html; },
    set innerHTML(v) { html = v; el.hijos = []; },
    appendChild(h) { el.hijos.push(h); return h; },
    _on: {}, addEventListener(t, f) { el._on[t] = f; }, focus() {}, scrollIntoView() {},
    // classList trabaja de verdad sobre className.
    classList: {
      add: (...c) => { el.className = [...new Set([...clases(), ...c])].join(" "); },
      remove: (...c) => { el.className = clases().filter(x => !c.includes(x)).join(" "); },
      toggle: (c, f) => { const t = f ?? !clases().includes(c); t ? el.classList.add(c) : el.classList.remove(c); return t; },
      contains: c => clases().includes(c),
    },
    querySelector() { return elemento(); }, querySelectorAll() { return []; },
    setAttribute() {}, removeAttribute() {},
  };
  return el;
}

function cargar(archivo) {
  const html = fs.readFileSync(path.join(__dirname, "..", "herramientas", archivo), "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  // Si una herramienta tuviera dos <script>, el segundo sería código vivo en el kit
  // y muerto aquí: mejor pararse.
  if (scripts.length !== 1) throw new Error(archivo + ": se esperaba 1 <script>, hay " + scripts.length);
  const codigo = scripts[0][1];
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
