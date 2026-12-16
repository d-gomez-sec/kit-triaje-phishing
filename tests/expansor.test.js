// EJECUTADO: código real de herramientas/expansor-acortados.html, bash real y curl real.
// DEDUCIDO, NO EJECUTADO: PowerShell (prueba por construcción: entre comillas simples
// no se expande nada y la URL ya no contiene '), curl.exe y NUL (Windows).
const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { execFileSync, execFile } = require("node:child_process");
const { cargar } = require("./cargar.js");

const app = cargar("expansor-acortados.html");
const { urlParaComando, comandoCurl, comando405 } = app;
const UA = app.leer("UA");

// Comando que genera la página al escribir una URL en el paso 1
function comandoDeLaPagina(texto) {
  const a = cargar("expansor-acortados.html");
  a.ids.urlCorta.value = texto;
  a.ids.urlCorta._on.input();
  return a.ids.txtComando.textContent;
}
// Argumentos que recibe de verdad curl tras pasar por bash (uno por línea)
const bashArgs = cmd => execFileSync("bash", ["-c", "printf '%s\\n' " + cmd.replace(/^curl /, "")]).toString().trimEnd().split("\n");
const ultimo = cmd => bashArgs(cmd).at(-1);

test("la página genera el comando con comandoCurl y añade https:// si falta", () => {
  assert.equal(comandoDeLaPagina("bit.ly/abc"), comandoCurl("https://bit.ly/abc"));
});
test("bash no expande $HOME, $(...), `...` ni toca %20 y &", () => {
  for (const u of ["https://x/$HOME", "https://x/$(id)", "https://x/`id`", "https://x/a%20b?x=1&y=2"])
    assert.equal(ultimo(comandoCurl(u)), u);
});
test("$ y ' juntos en la misma URL", () => {
  assert.equal(ultimo(comandoCurl("https://x/it's$HOME?q='$(id)'")), "https://x/it%27s$HOME?q=%27$(id)%27");
});
test("guardia no-op: sin ' la URL sale byte a byte igual", () => {
  for (const u of ["https://x/a%20b?x=1&y=2", "https://x/[a]{b}", "https://ü.example/ñ"])
    assert.equal(urlParaComando(u), u);
});
test("el UA no contiene comillas y llega entero como un solo argumento", () => {
  assert.ok(!/['"]/.test(UA));
  const a = bashArgs(comandoCurl("https://x/"));
  assert.equal(a[a.indexOf("-A") + 1], UA);
});
test("snapshot del comando completo", () => {
  assert.equal(comandoCurl("https://x/a"), "curl -g -sIL --max-redirs 10 -A '" + UA + "' 'https://x/a'");
});
test("snapshot del fallback 405 (POSIX y Windows)", () => {
  assert.equal(comando405("https://x/a"),
    "curl -g -sL --max-redirs 10 -A '" + UA + "' -r 0-0 -o /dev/null -D - 'https://x/a'");
  assert.match(comando405("https://x/a", "NUL"), / -o NUL -D - /);
});

// ---- curl real contra servidores locales ----
// Robustez del arnés (ninguna de estas es opcional):
//  - puerto efímero (listen(0)) y se espera al callback antes de lanzar curl;
//  - teardown con after() y close() esperado, falle o no el test;
//  - timeout en cada curl (execFile) y en el test, para que nada cuelgue la CI;
//  - NO_PROXY=* : si la máquina tiene un proxy configurado, curl no debe mandarle 127.0.0.1.
const { before, after } = require("node:test");
const ENV_SIN_PROXY = { ...process.env, NO_PROXY: "*", no_proxy: "*" };
const bash = cmd => new Promise((ok, mal) =>
  execFile("bash", ["-c", cmd], { timeout: 10000, env: ENV_SIN_PROXY },
    (e, out) => (e && e.killed) ? mal(new Error("curl colgado: " + cmd)) : ok(out)));

const rutas = [];
let srv, base;
before(async () => {
  srv = http.createServer((req, res) => {
    rutas.push(req.method + " " + req.url);
    if (req.url === "/solo-get" && req.method === "HEAD") { res.statusCode = 405; return res.end(); }
    res.end("contenido");
  });
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  base = "http://127.0.0.1:" + srv.address().port;
});
after(() => new Promise(r => srv.close(r)));

test("-g: una URL con {a,b} hace una sola petición (sin -g, dos)", { timeout: 15000 }, async () => {
  rutas.length = 0;
  await bash(comandoCurl(base + "/{a,b}"));
  const conG = rutas.splice(0);
  await bash("curl -s -o /dev/null '" + base + "/{a,b}'");
  const sinG = rutas.splice(0);
  assert.equal(conG.length, 1, "con -g: " + conG);
  assert.equal(sinG.length, 2, "sin -g: " + sinG);
});
test("405 a HEAD: la página lo explica y su comando alternativo obtiene las cabeceras", { timeout: 15000 }, async () => {
  const url = base + "/solo-get";
  const salidaHead = await bash(comandoCurl(url));
  const salidaGet = await bash(comando405(url));
  assert.match(salidaHead, /^HTTP\/1\.1 405/);
  assert.match(salidaGet, /^HTTP\/1\.1 20[06]/);

  // La página, con la salida real del 405 pegada en el paso 2
  const a = cargar("expansor-acortados.html");
  a.ids.urlCorta.value = url;
  a.ids.salida = { value: salidaHead };
  a.analizar();
  const banderas = a.ids.banderas.hijos.map(h => h.className + " " + h.innerHTML);
  // Se busca por el texto completo: con «405» a secas, un puerto efímero que lo
  // contenga (40517, 34052…: el 0,56 % de las ejecuciones) hacía coincidir otra bandera.
  const b405 = banderas.find(b => b.includes("405 · Método no admitido"));
  assert.ok(b405 && b405.startsWith("bandera b-ambar"), "banderas: " + banderas.join(" | "));
  assert.ok(b405.includes(comando405(url).replace(/'/g, "&#39;")));
});

// ---- A7, A8, A10, A11 ----
const salidaCurl = (...saltos) => saltos.map(([cod, loc]) =>
  "HTTP/1.1 " + cod + " X\r\n" + (loc ? "Location: " + loc + "\r\n" : "") + "\r\n").join("");
function analizarSalida(paso1, salida) {
  const a = cargar("expansor-acortados.html");
  a.ids.urlCorta.value = paso1;
  a.ids.salida = { value: salida };
  a.analizar();
  return { cadena: a.ids.cadena.hijos.map(h => h.innerHTML).join(" | "),
           banderas: a.ids.banderas.hijos.map(h => h.className + " " + h.innerHTML).join(" | ") };
}
test("A7: sin paso 1, una Location relativa no se inventa un dominio", () => {
  const r = analizarSalida("", salidaCurl([301, "/destino"], [200]));
  assert.doesNotMatch(r.cadena + r.banderas, /desconocido\.invalido/);
  assert.match(r.cadena, /relativa: \/destino/);
});
test("A8: http:// sin cifrar se detecta en la URL resuelta (relativa sobre base http, o ya en el paso 1)", () => {
  assert.match(analizarSalida("http://bit.ly/x", salidaCurl([301, "/y"], [200])).banderas, /http:\/\/<\/code> sin cifrar/);
  assert.match(analizarSalida("https://bit.ly/x", salidaCurl([301, "http://e.example/"], [200])).banderas, /sin cifrar/);
  assert.doesNotMatch(analizarSalida("https://bit.ly/x", salidaCurl([301, "https://e.example/"], [200])).banderas, /sin cifrar/);
});
test("A10: un subdominio de acortador cuenta como acortador (registrable ya no es código muerto)", () => {
  const { esAcortador } = cargar("expansor-acortados.html");
  assert.equal(esAcortador("preview.tinyurl.com"), true);
  assert.equal(esAcortador("bit.ly"), true);
  assert.equal(esAcortador("bitly.evil.com"), false);
});
test("A11: 405 sin paso 1 no ofrece un comando con 'https://' vacío", () => {
  const r = analizarSalida("", salidaCurl([405]));
  assert.doesNotMatch(r.banderas, /'https:\/\/'/);
  assert.match(r.banderas, /Escribe el enlace en el paso 1/);
});
