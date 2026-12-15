// EJECUTADO: las tres herramientas comparten la misma tabla de sufijos de dos niveles.
const test = require("node:test");
const assert = require("node:assert/strict");
const { cargar } = require("./cargar.js");

const HERRAMIENTAS = ["analizador-cabeceras.html", "detector-homografos-v4.html", "expansor-acortados.html"];
const tabla = f => [...cargar(f).leer("SUFIJOS_DOBLES")].sort();

test("la tabla SUFIJOS_DOBLES es idéntica en las tres herramientas", () => {
  const [a, ...resto] = HERRAMIENTAS.map(tabla);
  for (const otra of resto) assert.deepEqual(otra, a);
});
test("registrable() respeta los sufijos de dos niveles", () => {
  for (const f of ["analizador-cabeceras.html", "expansor-acortados.html"]) {
    const { registrable } = cargar(f);
    assert.equal(registrable("avisos.santander.co.uk"), "santander.co.uk");
    assert.equal(registrable("phish.co.uk"), "phish.co.uk");
    assert.equal(registrable("mail.caixabank.com.es"), "caixabank.com.es");
    assert.equal(registrable("mx.google.com"), "google.com");
    assert.equal(registrable("paypal.com."), "paypal.com");
  }
});

test("el detector USA la tabla: partirDominio respeta los sufijos de dos niveles", () => {
  // La identidad de la tabla no basta: partirDominio podría ignorarla.
  const { partirDominio } = cargar("detector-homografos-v4.html");
  for (const [host, efectivo, principal] of [["login.santander.co.uk", "santander.co.uk", "santander"],
                                             ["www.caixabank.com.es", "caixabank.com.es", "caixabank"],
                                             ["paypal.com", "paypal.com", "paypal"]]) {
    const p = partirDominio(host);
    assert.equal(p.efectivo, efectivo, host);
    assert.equal(p.principal, principal, host);
  }
});

test("la lista ACORTADORES es idéntica en el detector y en el expansor (A9)", () => {
  const a = [...cargar("detector-homografos-v4.html").leer("ACORTADORES")].sort();
  const b = [...cargar("expansor-acortados.html").leer("ACORTADORES")].sort();
  assert.deepEqual(b, a);
});
