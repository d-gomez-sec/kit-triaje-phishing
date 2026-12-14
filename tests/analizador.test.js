// EJECUTADO: código real de herramientas/analizador-cabeceras.html en DOM falso.
const test = require("node:test");
const assert = require("node:assert/strict");
const { cargar } = require("./cargar.js");

// Analiza unas cabeceras y devuelve lo que vería el usuario
function analizar(cabeceras) {
  const app = cargar("analizador-cabeceras.html");
  app.ids.entrada = { value: cabeceras };
  app.analizar();
  const t = el => (el.textContent || el.innerHTML);
  return {
    franja: t(app.ids.franjaRemitentes),
    veredicto: app.ids.veredictoGlobal.className,
    // Por cada salto de la línea de tiempo: ¿es zona de confianza? y el texto (incluye el "by")
    saltos: app.ids.tiempo.hijos.filter(h => h.className.startsWith("salto"))
      .map(h => ({ confianza: h.className.includes("confianza"), texto: h.innerHTML })),
    banderas: app.ids.listaBanderas.hijos.map(h => h.className + " " + h.innerHTML),
  };
}

// Suplantación clásica: From paypal, sobre técnico de evil, tu proveedor dice dmarc=fail
const BASE = [
  "Received: by 2002:a05:6000:1:b0:1 with SMTP id x; Mon, 14 Dec 2026 10:00:02 +0000",
  "Received: from evil-server.example (evil-server.example [203.0.113.9]) by mx.google.com with ESMTPS id y; Mon, 14 Dec 2026 10:00:01 +0000",
  "Authentication-Results: mx.google.com; spf=pass smtp.mailfrom=evil.example; dmarc=fail header.from=paypal.com",
  "Return-Path: <bounce@evil.example>",
  "From: PayPal <service@paypal.com>",
];
const con = (...extra) => BASE.concat(extra).join("\n");

// Una pista que escribe el remitente nunca puede dar "motivo legítimo": como mucho, ámbar.
function noEsMotivoLegitimo(r) {
  assert.doesNotMatch(r.franja, /motivo legítimo/, "la herramienta dice: " + r.franja);
  assert.match(r.franja, /nada las verifica/, "la herramienta dice: " + r.franja);
}

test("control: la suplantación limpia se detecta", () => {
  const r = analizar(con());
  assert.match(r.franja, /Divergen sin motivo aparente/);
  assert.equal(r.veredicto, "veredicto-global vg-mal");
});

test("#1a: un Received inferior falso no da «motivo legítimo»", () => {
  const r = analizar(con("Received: from simplelogin.co (evil [203.0.113.9]) by evil.example; Mon, 14 Dec 2026 09:59:00 +0000"));
  noEsMotivoLegitimo(r);
});

test("#1b: una X-SimpleLogin-Type inventada no da «motivo legítimo»", () => {
  const r = analizar(con("X-SimpleLogin-Type: Forward"));
  noEsMotivoLegitimo(r);
});

test("#1c: un Return-Path con la palabra no da «motivo legítimo»", () => {
  const r = analizar(con().replace("bounce@evil.example", "simplelogin@evil.example"));
  assert.doesNotMatch(r.franja, /motivo legítimo|verificado/, "la herramienta dice: " + r.franja);
});

test("#2: una Authentication-Results inyectada no pone el veredicto en verde", () => {
  const r = analizar(con("Authentication-Results: mx.google.com; dmarc=pass header.from=paypal.com"));
  assert.equal(r.veredicto, "veredicto-global vg-mal", "veredicto real: " + r.veredicto);
});

test("#3: santander.co.uk frente a phish.co.uk no coinciden", () => {
  const r = analizar(con()
    .replace("service@paypal.com", "avisos@santander.co.uk")
    .replace("bounce@evil.example", "bounce@phish.co.uk"));
  assert.doesNotMatch(r.franja, /Coinciden/, "la herramienta dice: " + r.franja);
});

test("nuevo: un salto falso 'by mx.google.com.evil.tld' no es zona de confianza", () => {
  const r = analizar(con("Received: from x (x [203.0.113.9]) by mx.google.com.evil.tld; Mon, 14 Dec 2026 09:59:00 +0000"));
  const falso = r.saltos.find(s => s.texto.includes("mx.google.com.evil.tld"));
  assert.equal(falso.confianza, false);
});
test("un salto falso 'by mx.google.com' DEBAJO del de otro dominio tampoco entra", () => {
  const r = analizar(con(
    "Received: from a (a [203.0.113.9]) by relay.evil.example; Mon, 14 Dec 2026 09:59:30 +0000",
    "Received: from b (b [203.0.113.8]) by mx.google.com; Mon, 14 Dec 2026 09:59:00 +0000"));
  const enZona = r.saltos.filter(s => s.confianza).map(s => s.texto.match(/<b>([^<]+)<\/b>/)[1]);
  assert.deepEqual(enZona.sort(), ["2002:a05:6000:1:b0:1", "mx.google.com"]);
});

// Cabeceras con la forma real de Gmail: saltos internos "by 2002:…" arriba,
// la AR de Google DEBAJO de su Received, y el mensaje del atacante después.
const GMAIL = [
  "Delivered-To: victima@gmail.com",
  "Received: by 2002:a05:7300:5c11:b0:13a:1 with SMTP id x; Mon, 14 Dec 2026 10:00:03 -0800 (PST)",
  "X-Received: by 2002:a17:90a:1:b0:2 with SMTP id y; Mon, 14 Dec 2026 10:00:02 -0800 (PST)",
  "Return-Path: <bounce@evil.example>",
  "Received: from evil-server.example (evil-server.example. [203.0.113.9]) by mx.google.com with ESMTPS id z for <victima@gmail.com>; Mon, 14 Dec 2026 10:00:01 -0800 (PST)",
  "Received-SPF: pass (google.com: domain of bounce@evil.example designates 203.0.113.9 as permitted sender) client-ip=203.0.113.9;",
  "Authentication-Results: mx.google.com; spf=pass (google.com: domain of bounce@evil.example designates 203.0.113.9 as permitted sender) smtp.mailfrom=evil.example; dmarc=fail (p=REJECT sp=REJECT dis=QUARANTINE) header.from=paypal.com",
  "From: PayPal <service@paypal.com>",
].join("\n");

test("Gmail real: el salto 'by mx.google.com' está en la zona y su veredicto cuenta", () => {
  const r = analizar(GMAIL);
  assert.ok(r.saltos.find(s => s.texto.includes("mx.google.com")).confianza);
  assert.equal(r.veredicto, "veredicto-global vg-mal");
});
test("Gmail real: AR inyectada justo después de la de Google no cambia el veredicto y se avisa", () => {
  const r = analizar(GMAIL.replace("From: PayPal", "Authentication-Results: mx.google.com; dmarc=pass header.from=paypal.com\nFrom: PayPal"));
  assert.equal(r.veredicto, "veredicto-global vg-mal");
  assert.ok(r.banderas.some(b => b.includes("contradicen") && b.includes("dmarc=pass")));
});
test("AR de otro servidor: se muestra como declarada y no cuenta", () => {
  const r = analizar(con("Authentication-Results: mx.evil.example; dmarc=pass header.from=paypal.com"));
  assert.equal(r.veredicto, "veredicto-global vg-mal");
  assert.ok(r.banderas.some(b => b.startsWith("bandera b-gris") && b.includes("mx.evil.example")));
});
test("AR inyectada con un método que tu proveedor no evaluó: declarada, no cuenta", () => {
  const r = analizar(con("Authentication-Results: mx.google.com; dkim=pass header.d=paypal.com"));
  assert.ok(r.banderas.some(b => b.startsWith("bandera b-gris") && b.includes("dkim=pass")));
});

// ---- Reenvío verificado (solo con prueba del proveedor) ----
test("ejemplo real incluido (SimpleLogin → Proton): reenvío verificado y ARC usado", () => {
  const app = cargar("analizador-cabeceras.html");
  const r = analizar(app.leer("EJEMPLO"));
  assert.match(r.franja, /reenvío <b>verificado<\/b>/);
  assert.equal(r.veredicto, "veredicto-global vg-ok");
  assert.ok(r.banderas.some(b => b.startsWith("bandera b-verde") && b.includes("notice.aliexpress.com")));
});
test("DKIM de un reenviador en la AR del proveedor (formato Gmail header.i) lo verifica", () => {
  const r = analizar(con().replace("smtp.mailfrom=evil.example;", "smtp.mailfrom=evil.example; dkim=pass header.i=@passinbox.com header.s=dkim;"));
  assert.match(r.franja, /verificado/);
});
test("dkim=pass de simplelogin.co.evil.example NO verifica (dominio completo, no 'contiene')", () => {
  const r = analizar(con().replace("smtp.mailfrom=evil.example;", "smtp.mailfrom=evil.example; dkim=pass header.d=simplelogin.co.evil.example;"));
  assert.doesNotMatch(r.franja, /verificado/);
});
test("dkim=fail de un reenviador en la AR del proveedor NO verifica", () => {
  const r = analizar(con().replace("smtp.mailfrom=evil.example;", "smtp.mailfrom=evil.example; dkim=fail header.d=simplelogin.co;"));
  assert.doesNotMatch(r.franja, /verificado/);
});
test("dkim=pass de un reenviador en una AR inyectada NO verifica", () => {
  const r = analizar(con("Authentication-Results: mx.google.com; dkim=pass header.d=simplelogin.co"));
  assert.doesNotMatch(r.franja, /verificado/);
});
test("arc=pass sin sellador reenviador NO verifica ni da por buena la ARC-Authentication-Results", () => {
  const r = analizar(con("ARC-Authentication-Results: i=1; mx.google.com; dmarc=pass header.from=paypal.com")
    .replace("smtp.mailfrom=evil.example;", "smtp.mailfrom=evil.example; arc=pass (i=1);"));
  assert.doesNotMatch(r.franja, /verificado/);
  assert.ok(!r.banderas.some(b => b.startsWith("bandera b-verde")));
});
test("Reply-To a un dominio de alias sin reenvío verificado: rojo, no violeta", () => {
  const app = cargar("analizador-cabeceras.html");
  app.ids.entrada = { value: con("Reply-To: <pagos@passinbox.com>") };
  app.analizar();
  assert.equal(app.ids.replyTo.className, "franja mal");
});
